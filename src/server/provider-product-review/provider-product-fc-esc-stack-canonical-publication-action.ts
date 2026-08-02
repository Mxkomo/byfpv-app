"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prepareFcEscStackPublication } from "../fc-esc-stack-publication/prepare-fc-esc-stack-publication";
import { FcEscStackPublicationError } from "../fc-esc-stack-publication/fc-esc-stack-publication-errors";
import type { FcEscStackPublicationBlocker } from "../fc-esc-stack-publication/fc-esc-stack-publication-types";
import { getProviderProductReviewProduct } from "./provider-product-review";
import { ProviderProductReviewError } from "./provider-product-review-errors";
import { resolveProviderProductFcEscStackPublicationDraft } from "./provider-product-fc-esc-stack-publication-draft";
import type {
  ProviderProductFcEscStackPublicationActionIssue,
  ProviderProductFcEscStackPublicationActionResult,
} from "./provider-product-fc-esc-stack-publication-action-types";
import { getProviderProductReviewRuntime } from "./provider-product-review-runtime";

const InputSchema = z
  .object({
    intent: z.enum(["preview", "publish"]),
    providerProductId: z.string().trim().min(1),
    extractionId: z.string().trim().min(1),
    structuredSourceRevision: z
      .string()
      .trim()
      .regex(/^\d+$/)
      .transform(Number)
      .pipe(z.number().int().positive()),
    confirmPublication: z.literal("on").optional(),
  })
  .strict();

function issues(
  values: readonly ProviderProductFcEscStackPublicationActionIssue[],
) {
  return Object.freeze(values.map((value) => Object.freeze({ ...value })));
}

function failure(
  code: Extract<ProviderProductFcEscStackPublicationActionResult, { ok: false }>['code'],
  message: string,
  values: readonly ProviderProductFcEscStackPublicationActionIssue[] = [],
): ProviderProductFcEscStackPublicationActionResult {
  return Object.freeze({ ok: false, code, message, issues: issues(values) });
}

function blockerIssues(blockers: readonly FcEscStackPublicationBlocker[]) {
  return issues(
    blockers.flatMap((blocker) =>
      (blocker.fields.length > 0 ? blocker.fields : ["draft"]).map((field) => ({
        field,
        code: blocker.code,
        message: blocker.message,
      })),
    ),
  );
}

function readInput(formData: FormData) {
  const entries = [...formData.entries()].filter(
    ([key]) => !key.startsWith("$ACTION_"),
  );
  const supported = new Set([
    "providerProductId",
    "intent",
    "extractionId",
    "structuredSourceRevision",
    "confirmPublication",
  ]);

  if (
    entries.some(([key, value]) =>
      !supported.has(key) || typeof value !== "string" || formData.getAll(key).length !== 1
    )
  ) {
    return null;
  }

  const parsed = InputSchema.safeParse(Object.fromEntries(entries));
  return parsed.success ? parsed.data : null;
}

function revalidate(providerProductId: string) {
  revalidatePath(`/review/${providerProductId}`);
  revalidatePath(`/review/${providerProductId}/publication`);
}

export async function publishProviderProductFcEscStackCanonicalAction(
  previousStateOrFormData:
    | ProviderProductFcEscStackPublicationActionResult
    | null
    | FormData,
  submittedFormData?: FormData,
): Promise<ProviderProductFcEscStackPublicationActionResult> {
  const previousState =
    previousStateOrFormData instanceof FormData
      ? null
      : previousStateOrFormData;
  const formData =
    previousStateOrFormData instanceof FormData
      ? previousStateOrFormData
      : submittedFormData;

  if (!formData) {
    return failure("invalid-input", "La demande de publication est invalide.");
  }

  const input = readInput(formData);

  if (
    !input ||
    (input.intent === "publish" && input.confirmPublication !== "on")
  ) {
    return failure("invalid-input", "La demande de publication est invalide.");
  }

  try {
    const runtime = getProviderProductReviewRuntime();
    const structuredSource =
      await runtime.structuredSpecSourceRepository.getFcEscStackSource(
        input.providerProductId,
      );

    if (
      !structuredSource ||
      structuredSource.revision !== input.structuredSourceRevision ||
      structuredSource.currentExtractionId !== input.extractionId
    ) {
      return failure(
        "publication-not-ready",
        "Les données techniques ont changé. Rechargez la page avant de publier.",
        [
          {
            field: "structuredSourceRevision",
            code: "stale-structured-source",
            message:
              "La révision technique affichée n’est plus la version courante.",
          },
        ],
      );
    }

    const product = await getProviderProductReviewProduct({
      repository: runtime.repository,
      providerProductId: input.providerProductId,
    });

    if (
      product.reviewStatus !== "approved" ||
      product.reviewedCategory !== "fc-esc-stack"
    ) {
      return failure(
        "publication-not-ready",
        "La catégorie FC + ESC doit être validée avant la publication.",
        [{
          field: "reviewedCategory",
          code: "reviewed-category-mismatch",
          message:
            "Validez la catégorie « Stack FC + ESC » dans la review.",
        }],
      );
    }

    const source = resolveProviderProductFcEscStackPublicationDraft(product);

    if (source.kind === "unavailable") {
      return failure(
        "publication-not-ready",
        "Le brouillon canonique FC/ESC n'est pas disponible.",
        source.issues.map((issue) => ({
          field: issue.field,
          code: issue.code,
          message: "La source structurée est invalide.",
        })),
      );
    }

    if (source.extractionId !== input.extractionId) {
      return failure(
        "publication-not-ready",
        "Le brouillon a changé. Rechargez la page avant de publier.",
        [{
          field: "extractionId",
          code: "stale-extraction",
          message: "L'extraction affichée n'est plus la version courante.",
        }],
      );
    }

    const preparation = prepareFcEscStackPublication(source.draft);

    if (!preparation.readiness.ready) {
      return failure(
        "publication-not-ready",
        "La stack FC/ESC n'est pas prête pour publication.",
        blockerIssues(preparation.readiness.blockers),
      );
    }

    if (input.intent === "preview") {
      return Object.freeze({
        ok: true,
        kind: "validated-preview",
        providerProductId: input.providerProductId,
        extractionId: input.extractionId,
        structuredSourceRevision: input.structuredSourceRevision,
        slug: source.draft.slug,
      });
    }

    if (
      !previousState?.ok ||
      previousState.kind !== "validated-preview" ||
      previousState.providerProductId !== input.providerProductId ||
      previousState.extractionId !== input.extractionId ||
      previousState.structuredSourceRevision !==
        input.structuredSourceRevision ||
      previousState.slug !== source.draft.slug
    ) {
      return failure(
        "preview-required",
        "Calculez un aperçu à jour avant de publier la stack.",
      );
    }

    const result = await runtime.fcEscStackLifecycle.executePublication({
      input: {
        providerProductId: source.draft.providerProductId,
        structuredSourceRevision: input.structuredSourceRevision,
        draft: source.draft,
      },
    });

    if (result.changed) revalidate(result.providerProductId);

    return Object.freeze({
      ok: true,
      kind: "published",
      providerProductId: result.providerProductId,
      publicationId: result.publicationId,
      publicBundleId: result.publicBundleId,
      slug: result.slug,
      publicationStatus: result.publicationStatus,
      changed: result.changed,
    });
  } catch (error) {
    if (error instanceof ProviderProductReviewError && error.code === "not-found") {
      return failure("provider-product-not-found", "Le produit fournisseur est introuvable.");
    }

    if (error instanceof FcEscStackPublicationError) {
      switch (error.code) {
        case "provider-product-not-found":
          return failure("provider-product-not-found", "Le produit fournisseur est introuvable.");
        case "publication-target-conflict":
          return failure("publication-target-conflict", "La publication fournisseur cible déjà un autre article.");
        case "bundle-slug-conflict":
          return failure("bundle-slug-conflict", "Une stack publique utilise déjà ce slug.");
        case "publication-withdrawn":
          return failure("publication-already-withdrawn", "Une publication retirée ne peut pas être republiée.");
        case "stale-structured-source-revision":
          return failure(
            "publication-not-ready",
            "Les données techniques ont changé. Recalculez l’aperçu avant de publier.",
          );
        case "draft-not-ready":
          return failure("publication-not-ready", "La stack FC/ESC n'est pas prête pour publication.", blockerIssues(error.blockers));
        default:
          return failure("publication-failed", "Publication de la stack FC/ESC impossible pour le moment.");
      }
    }

    return failure("publication-failed", "Publication de la stack FC/ESC impossible pour le moment.");
  }
}
