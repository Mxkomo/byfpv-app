"use server";

import { revalidatePath } from "next/cache";
import { FrameSpecificationsSchema } from "../../features/catalog/frame-specifications";
import {
  ProviderProductStructuredSpecSourceError,
  saveProviderProductStructuredSpecSource,
} from "../provider-product-structured-spec-source";
import { getProviderProductReviewProduct } from "./provider-product-review";
import {
  analyzeFrameReviewVariants,
  FRAME_REVIEW_MANUAL_SOURCE_ORIGIN,
  normalizeFrameReviewNumberList,
  normalizeFrameReviewPatternList,
} from "./provider-product-frame-review-preparation";
import { getProviderProductReviewRuntime } from "./provider-product-review-runtime";
import {
  evaluateFrameCommercialConfigurationResolutionFreshness,
  unresolvedFrameVariantAmbiguities,
} from "../frame-commercial-configuration-resolution";

export type SaveProviderProductFrameStructuredSpecSourceActionResult =
  | Readonly<{
      ok: true;
      extractionId: string;
      extractorVersion: string;
      changed: boolean;
    }>
  | Readonly<{
      ok: false;
      code:
        | "invalid-input"
        | "ambiguous-variant"
        | "confirmation-required"
        | "stale-source"
        | "provider-product-not-found"
        | "save-failed";
      message: string;
      issues: readonly Readonly<{
        field: string;
        code: string;
        message: string;
      }>[];
    }>;

function formText(formData: FormData, name: string) {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim() : "";
}

function formNumber(formData: FormData, name: string) {
  const value = formText(formData, name);
  return value === "" ? Number.NaN : Number(value.replace(",", "."));
}

function formNullableText(formData: FormData, name: string) {
  const value = formText(formData, name);
  return value === "" ? null : value;
}

function formNullableNumber(formData: FormData, name: string) {
  const value = formText(formData, name);
  return value === "" ? null : Number(value.replace(",", "."));
}

function formTextList(formData: FormData, name: string) {
  return formText(formData, name)
    .split(/[\n,;]+/)
    .map((value) => value.trim())
    .filter(Boolean);
}

function formNumberList(formData: FormData, name: string) {
  return formTextList(formData, name).map((value) =>
    Number(value.replace(",", ".")),
  );
}

function formOptionalRevision(formData: FormData) {
  const value = formText(formData, "structuredSourceRevision");
  if (!value) return null;

  const revision = Number(value);
  return Number.isInteger(revision) && revision > 0 ? revision : Number.NaN;
}

function failure(
  code: Extract<
    SaveProviderProductFrameStructuredSpecSourceActionResult,
    { ok: false }
  >["code"],
  message: string,
  issues: readonly Readonly<{
    field: string;
    code: string;
    message?: string;
  }>[] = [],
): SaveProviderProductFrameStructuredSpecSourceActionResult {
  return Object.freeze({
    ok: false,
    code,
    message,
    issues: Object.freeze(
      issues.map((issue) =>
        Object.freeze({
          field: issue.field,
          code: issue.code,
          message: issue.message ?? "Valeur invalide.",
        }),
      ),
    ),
  });
}

export async function saveProviderProductFrameStructuredSpecSourceAction(
  formData: FormData,
): Promise<SaveProviderProductFrameStructuredSpecSourceActionResult> {
  const providerProductId = formText(formData, "providerProductId");
  const sourceSnapshotId = formText(formData, "sourceSnapshotId");
  const automaticExtractionId = formText(formData, "automaticExtractionId");
  const structuredSourceRevision = formOptionalRevision(formData);
  const manualConfirmation = formData.get("confirmSpecifications") === "true";
  const motorMountPatterns = normalizeFrameReviewPatternList(
    formTextList(formData, "motor_mount_patterns_mm"),
  );
  const stackMountPatterns = normalizeFrameReviewPatternList(
    formTextList(formData, "stack_mount_patterns_mm"),
  );
  const rawCameraWidths = formNumberList(formData, "camera_widths_mm");
  const cameraWidths =
    rawCameraWidths.length === 0
      ? null
      : normalizeFrameReviewNumberList(rawCameraWidths);
  const parsed = FrameSpecificationsSchema.safeParse({
    wheelbase_mm: formNumber(formData, "wheelbase_mm"),
    max_prop_size_inches: formNumber(formData, "max_prop_size_inches"),
    motor_mount_patterns_mm: motorMountPatterns,
    stack_mount_patterns_mm: stackMountPatterns,
    camera_widths_mm: cameraWidths,
    frame_weight_grams: formNullableNumber(formData, "frame_weight_grams"),
    frame_format: formNullableText(formData, "frame_format"),
    // No review form input yet (see digital-vtx-system-specifications.ts) —
    // always null until that UI exists.
    digital_vtx_mount_patterns_mm: null,
  });

  if (
    !providerProductId ||
    !sourceSnapshotId ||
    !automaticExtractionId ||
    Number.isNaN(structuredSourceRevision) ||
    !parsed.success
  ) {
    return failure(
      "invalid-input",
      "La source structurée de la frame est invalide.",
      parsed.success
        ? []
        : parsed.error.issues.map((issue) => ({
            field: issue.path.length > 0 ? issue.path.join(".") : "draft",
            code: issue.code,
            message: issue.message,
          })),
    );
  }

  if (!manualConfirmation) {
    return failure(
      "confirmation-required",
      "Confirmez explicitement les spécifications Frame avant de créer la source structurée.",
    );
  }

  try {
    const runtime = getProviderProductReviewRuntime();
    const product = await getProviderProductReviewProduct({
      repository: runtime.repository,
      providerProductId,
    });
    const currentStructuredSource =
      await runtime.structuredSpecSourceRepository.getSource(
        providerProductId,
        "frame",
      );
    const variantAnalysis = analyzeFrameReviewVariants({
      title: product.title,
      classification: product.classification,
    });
    const commercialResolution =
      await runtime.frameCommercialConfigurationResolutionRepository.getCurrentResolution(
        providerProductId,
      );
    const commercialResolutionFreshness =
      evaluateFrameCommercialConfigurationResolutionFreshness({
        providerProductId,
        sourceSnapshotId: product.sourceSnapshotId ?? null,
        analysis: variantAnalysis,
        resolution: commercialResolution,
      });
    const unresolvedAmbiguities = unresolvedFrameVariantAmbiguities({
      analysis: variantAnalysis,
      resolutionFresh: commercialResolutionFreshness.fresh,
    });

    if (
      product.classification.category !== "frame" ||
      product.automaticSpecExtraction?.category !== "frame"
    ) {
      return failure(
        "invalid-input",
        "Le produit ou son extraction automatique ne correspond pas à la catégorie Frame.",
      );
    }

    if (unresolvedAmbiguities.length > 0) {
      return failure(
        "ambiguous-variant",
        "Une variante technique fournisseur reste ambiguë. Résolvez-la avant de confirmer la source Frame.",
      );
    }

    if (
      product.sourceSnapshotId !== sourceSnapshotId ||
      product.automaticSpecExtraction.id !== automaticExtractionId ||
      (currentStructuredSource?.revision ?? null) !== structuredSourceRevision
    ) {
      return failure(
        "stale-source",
        "La source fournisseur ou l’extraction a changé. Rechargez la fiche Review avant de confirmer les spécifications.",
      );
    }

    const result = await saveProviderProductStructuredSpecSource({
      repository: runtime.structuredSpecSourceRepository,
      input: {
        providerProductId,
        category: "frame",
        draft: parsed.data,
        createdBy: FRAME_REVIEW_MANUAL_SOURCE_ORIGIN,
        sourceSnapshotId,
        expectedSourceContext: {
          sourceSnapshotId,
          automaticExtractionId,
          structuredSourceRevision,
        },
        frameConfigurationResolutionEventId:
          variantAnalysis.detectedCommercialConfigurations.length > 1
            ? commercialResolution?.currentEvent.id ?? null
            : null,
      },
    });

    revalidatePath(`/review/${providerProductId}`);
    revalidatePath(`/review/${providerProductId}/publication`);

    return Object.freeze({
      ok: true,
      extractionId: result.extractionId,
      extractorVersion: result.extractorVersion,
      changed: result.changed,
    });
  } catch (error) {
    if (error instanceof ProviderProductStructuredSpecSourceError) {
      if (error.code === "stale-source") {
        return failure("stale-source", error.message, error.issues);
      }

      if (error.code === "invalid-input") {
        return failure("invalid-input", error.message, error.issues);
      }

      if (error.code === "provider-product-not-found") {
        return failure("provider-product-not-found", error.message);
      }
    }

    return failure(
      "save-failed",
      "Sauvegarde de la source structurée de la frame impossible pour le moment.",
    );
  }
}
