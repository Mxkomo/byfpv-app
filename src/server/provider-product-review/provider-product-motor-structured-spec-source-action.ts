"use server";

import { revalidatePath } from "next/cache";
import {
  ProviderProductStructuredSpecSourceError,
} from "../provider-product-structured-spec-source";
import { MotorStructuredSpecSourceDraftSchema } from "../provider-product-structured-spec-source/provider-product-structured-spec-source-schema";
import {
  ProviderProductVariantReviewResolutionError,
  saveProviderProductMotorManualStructuredSpecSource,
} from "../provider-product-variants/provider-product-variant-review-resolution";
import { getProviderProductReviewRuntime } from "./provider-product-review-runtime";

export type SaveProviderProductMotorStructuredSpecSourceActionResult =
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
  return value === "" ? undefined : Number(value.replace(",", "."));
}

function formNullableText(formData: FormData, name: string) {
  const raw = formData.get(name);
  return raw === null ? undefined : formText(formData, name) || null;
}

function compactDraft(formData: FormData) {
  const values = {
    stator_width_mm: formNumber(formData, "stator_width_mm"),
    stator_height_mm: formNumber(formData, "stator_height_mm"),
    kv: formNumber(formData, "kv"),
    mount_pattern_mm: formText(formData, "mount_pattern_mm") || undefined,
    // Nullable côté catalogue : un champ soumis vide doit être enregistré
    // comme null explicite (confirmé absent), pas omis (toujours manquant).
    propeller_mount_type: formNullableText(formData, "propeller_mount_type"),
    shaft_diameter_mm: formNumber(formData, "shaft_diameter_mm"),
    motor_weight_grams: formNumber(formData, "motor_weight_grams"),
    min_battery_cells: formNumber(formData, "min_battery_cells"),
    max_battery_cells: formNumber(formData, "max_battery_cells"),
  };

  return Object.fromEntries(
    Object.entries(values).filter(([, value]) => value !== undefined),
  );
}

function failure(
  code: Extract<
    SaveProviderProductMotorStructuredSpecSourceActionResult,
    { ok: false }
  >["code"],
  message: string,
  issues: readonly Readonly<{
    field: string;
    code: string;
    message?: string;
  }>[] = [],
): SaveProviderProductMotorStructuredSpecSourceActionResult {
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

export async function saveProviderProductMotorStructuredSpecSourceAction(
  formData: FormData,
): Promise<SaveProviderProductMotorStructuredSpecSourceActionResult> {
  const providerProductId = formText(formData, "providerProductId");
  const parsed = MotorStructuredSpecSourceDraftSchema.safeParse(
    compactDraft(formData),
  );

  if (!providerProductId || !parsed.success) {
    return failure(
      "invalid-input",
      "La source structurée du moteur est invalide.",
      parsed.success
        ? []
        : parsed.error.issues.map((issue) => ({
            field: issue.path.length > 0 ? issue.path.join(".") : "draft",
            code: issue.code,
            message: issue.message,
          })),
    );
  }

  try {
    const runtime = getProviderProductReviewRuntime();
    const result = await saveProviderProductMotorManualStructuredSpecSource({
      repository: runtime.variantReviewResolutionRepository,
      providerProductId,
      draft: parsed.data,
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
    if (error instanceof ProviderProductVariantReviewResolutionError) {
      if (
        error.code === "invalid-input" ||
        error.code === "structured-source-conflict" ||
        error.code === "unsupported-category"
      ) {
        return failure("invalid-input", error.message);
      }

      if (error.code === "provider-product-not-found") {
        return failure("provider-product-not-found", error.message);
      }
    }

    if (error instanceof ProviderProductStructuredSpecSourceError) {
      if (error.code === "invalid-input") {
        return failure("invalid-input", error.message, error.issues);
      }

      if (error.code === "provider-product-not-found") {
        return failure("provider-product-not-found", error.message);
      }
    }

    return failure(
      "save-failed",
      "Sauvegarde de la source structurée du moteur impossible pour le moment.",
    );
  }
}
