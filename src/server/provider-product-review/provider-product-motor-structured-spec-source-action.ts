"use server";

import { revalidatePath } from "next/cache";
import { MotorSpecificationsSchema } from "../../features/catalog/motor-specifications";
import {
  ProviderProductStructuredSpecSourceError,
  saveProviderProductStructuredSpecSource,
} from "../provider-product-structured-spec-source";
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
  return value === "" ? Number.NaN : Number(value.replace(",", "."));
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
  const parsed = MotorSpecificationsSchema.safeParse({
    stator_width_mm: formNumber(formData, "stator_width_mm"),
    stator_height_mm: formNumber(formData, "stator_height_mm"),
    kv: formNumber(formData, "kv"),
    mount_pattern_mm: formText(formData, "mount_pattern_mm"),
    propeller_mount_type: formText(formData, "propeller_mount_type"),
    shaft_diameter_mm: formNumber(formData, "shaft_diameter_mm"),
    motor_weight_grams: formNumber(formData, "motor_weight_grams"),
    min_battery_cells: formNumber(formData, "min_battery_cells"),
    max_battery_cells: formNumber(formData, "max_battery_cells"),
  });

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
    const result = await saveProviderProductStructuredSpecSource({
      repository: runtime.structuredSpecSourceRepository,
      input: {
        providerProductId,
        category: "motor",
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
      "Sauvegarde de la source structurée du moteur impossible pour le moment.",
    );
  }
}
