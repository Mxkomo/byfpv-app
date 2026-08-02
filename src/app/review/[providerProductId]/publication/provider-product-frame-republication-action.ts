"use server";

import { revalidatePath } from "next/cache";
import {
  assertFrameRepublicationUiEnabled,
  createPostgresFrameRepublicationRepository,
  FrameRepublicationError,
  FRAME_REPUBLICATION_CREATED_BY,
  republishProviderProductFramePublication,
} from "@/server/frame-republication/index";
import { getProviderProductReviewRuntime } from "../../../../server/provider-product-review/provider-product-review-runtime";
import { ProviderProductReviewUiAccessError } from "../../../../server/provider-product-review/provider-product-review-ui-access";

export type ProviderProductFrameRepublicationActionState =
  | Readonly<{ status: "idle" }>
  | Readonly<{ status: "error"; message: string }>
  | Readonly<{
      status: "published";
      message: string;
      canonicalPath: string;
    }>;

export const PROVIDER_PRODUCT_FRAME_REPUBLICATION_INITIAL_STATE = {
  status: "idle",
} as const satisfies ProviderProductFrameRepublicationActionState;

function text(formData: FormData, name: string) {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim() : "";
}

function positiveRevision(formData: FormData, name: string) {
  const value = Number(text(formData, name));
  return Number.isSafeInteger(value) && value > 0 ? value : Number.NaN;
}

function messageFor(error: unknown) {
  if (error instanceof ProviderProductReviewUiAccessError) {
    return "Republication fournisseur désactivée.";
  }
  if (error instanceof FrameRepublicationError) {
    switch (error.code) {
      case "confirmation-required":
        return "Confirmez les spécifications, l’identité et la republication immédiate.";
      case "not-withdrawn":
        return "Cette publication n’est plus dans l’état retiré attendu.";
      case "stale-publication":
      case "stale-component":
      case "stale-source":
      case "stale-resolution":
      case "stale-snapshot":
        return "Les données ont changé. Rechargez la page et vérifiez de nouveau la republication.";
      case "ambiguous-frame":
        return "Une ambiguïté Frame reste non résolue.";
      case "identity-conflict":
        return "Le slug public est déjà utilisé.";
      case "invalid-input":
        return error.message;
      case "unavailable":
        return "Republication impossible pour le moment.";
    }
  }
  return "Republication impossible pour le moment.";
}

export async function republishProviderProductFrameAction(
  providerProductId: string,
  _previousState: ProviderProductFrameRepublicationActionState,
  formData: FormData,
): Promise<ProviderProductFrameRepublicationActionState> {
  try {
    assertFrameRepublicationUiEnabled();
    const runtime = getProviderProductReviewRuntime();
    const result = await republishProviderProductFramePublication({
      repository: createPostgresFrameRepublicationRepository({
        config: { databaseUrl: runtime.databaseUrl },
        sql: runtime.sql,
      }),
      input: {
        providerProductId,
        expectedPublicationId: text(formData, "expectedPublicationId"),
        expectedPublicComponentId: text(formData, "expectedPublicComponentId"),
        expectedStructuredSourceRevision: positiveRevision(
          formData,
          "expectedStructuredSourceRevision",
        ),
        expectedSourceSnapshotId: text(formData, "expectedSourceSnapshotId"),
        expectedFrameConfigurationResolutionRevision: positiveRevision(
          formData,
          "expectedFrameConfigurationResolutionRevision",
        ),
        publicName: text(formData, "publicName"),
        publicSlug: text(formData, "publicSlug"),
        confirmSpecifications: formData.get("confirmSpecifications") === "on",
        confirmIdentity: formData.get("confirmIdentity") === "on",
        confirmRepublication: formData.get("confirmRepublication") === "on",
        republishedAt: new Date(),
        createdBy: FRAME_REPUBLICATION_CREATED_BY,
      },
    });

    if (result.changed) {
      revalidatePath(`/review/${providerProductId}`);
      revalidatePath(`/review/${providerProductId}/publication`);
      revalidatePath("/components");
      revalidatePath("/builder/catalog");
      revalidatePath("/builder/select/frame");
      revalidatePath(result.canonicalPath);
      const oldSlug = text(formData, "expectedOldSlug");
      if (oldSlug && oldSlug !== result.slug) {
        revalidatePath(`/builder/components/frame/${oldSlug}`);
      }
    }

    return {
      status: "published",
      message: result.changed
        ? "Le composant Frame corrigé a été republié."
        : "La republication était déjà appliquée.",
      canonicalPath: result.canonicalPath,
    };
  } catch (error) {
    return { status: "error", message: messageFor(error) };
  }
}
