"use server";

import { revalidatePath } from "next/cache";
import { FpvCameraSpecificationsSchema } from "../../features/catalog/fpv-camera-specifications";
import {
  ProviderProductStructuredSpecSourceError,
  saveProviderProductStructuredSpecSource,
} from "../provider-product-structured-spec-source";
import { getProviderProductReviewRuntime } from "./provider-product-review-runtime";

export type SaveProviderProductFpvCameraStructuredSpecSourceActionResult =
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
  return value === "" ? Number.NaN : Number(value.replace(",", "."));
}

/** Comme formNumber, mais un champ vide devient explicitement `null`
 * ("non communiqué") plutôt qu'un NaN invalide — pour les champs catalogue
 * devenus nullable faute de donnée source fiable (voir
 * docs/fpv-camera-import-blocked-missing-specs.md). */
function formNullableNumber(formData: FormData, name: string) {
  const value = formText(formData, name);
  return value === "" ? null : Number(value.replace(",", "."));
}

function formNullableText(formData: FormData, name: string) {
  const value = formText(formData, name);
  return value === "" ? null : value;
}

function formNullableBoolean(formData: FormData, name: string) {
  const value = formText(formData, name);
  return value === "" ? null : value === "true";
}

function failure(
  code: Extract<
    SaveProviderProductFpvCameraStructuredSpecSourceActionResult,
    { ok: false }
  >["code"],
  message: string,
  issues: readonly Readonly<{
    field: string;
    code: string;
    message?: string;
  }>[] = [],
): SaveProviderProductFpvCameraStructuredSpecSourceActionResult {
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

export async function saveProviderProductFpvCameraStructuredSpecSourceAction(
  formData: FormData,
): Promise<SaveProviderProductFpvCameraStructuredSpecSourceActionResult> {
  const providerProductId = formText(formData, "providerProductId");
  const parsed = FpvCameraSpecificationsSchema.safeParse({
    camera_type: formNullableText(formData, "camera_type"),
    video_system: formText(formData, "video_system"),
    sensor_type: formNullableText(formData, "sensor_type"),
    aspect_ratio: formText(formData, "aspect_ratio"),
    video_resolution: formText(formData, "video_resolution"),
    frame_rate_fps: formNullableNumber(formData, "frame_rate_fps"),
    field_of_view_degrees: formNullableNumber(
      formData,
      "field_of_view_degrees",
    ),
    min_input_voltage_volts: formNumber(formData, "min_input_voltage_volts"),
    max_input_voltage_volts: formNumber(formData, "max_input_voltage_volts"),
    camera_format: formNullableText(formData, "camera_format"),
    camera_width_mm: formNullableNumber(formData, "camera_width_mm"),
    low_light_supported: formNullableBoolean(
      formData,
      "low_light_supported",
    ),
    camera_weight_grams: formNullableNumber(
      formData,
      "camera_weight_grams",
    ),
  });

  if (!providerProductId || !parsed.success) {
    return failure(
      "invalid-input",
      "La source structurée de la caméra FPV est invalide.",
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
    const result = await saveProviderProductStructuredSpecSource({
      repository: runtime.structuredSpecSourceRepository,
      input: {
        providerProductId,
        category: "fpv-camera",
        draft: parsed.data,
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
      if (error.code === "invalid-input") {
        return failure("invalid-input", error.message, error.issues);
      }

      if (error.code === "provider-product-not-found") {
        return failure("provider-product-not-found", error.message);
      }
    }

    return failure(
      "save-failed",
      "Sauvegarde de la source structurée de la caméra FPV impossible pour le moment.",
    );
  }
}
