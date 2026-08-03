"use server";

import { revalidatePath } from "next/cache";
import { BatterySpecificationsSchema } from "../../features/catalog/battery-specifications";
import {
  ProviderProductStructuredSpecSourceError,
  saveProviderProductStructuredSpecSource,
} from "../provider-product-structured-spec-source";
import { getProviderProductReviewRuntime } from "./provider-product-review-runtime";

export type SaveProviderProductBatteryStructuredSpecSourceActionResult =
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
 * docs/battery-import-blocked-missing-specs.md). */
function formNullableNumber(formData: FormData, name: string) {
  const value = formText(formData, name);
  return value === "" ? null : Number(value.replace(",", "."));
}

function failure(
  code: Extract<
    SaveProviderProductBatteryStructuredSpecSourceActionResult,
    { ok: false }
  >["code"],
  message: string,
  issues: readonly Readonly<{
    field: string;
    code: string;
    message?: string;
  }>[] = [],
): SaveProviderProductBatteryStructuredSpecSourceActionResult {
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

export async function saveProviderProductBatteryStructuredSpecSourceAction(
  formData: FormData,
): Promise<SaveProviderProductBatteryStructuredSpecSourceActionResult> {
  const providerProductId = formText(formData, "providerProductId");
  const parsed = BatterySpecificationsSchema.safeParse({
    chemistry: formText(formData, "chemistry"),
    cell_count: formNumber(formData, "cell_count"),
    capacity_mah: formNumber(formData, "capacity_mah"),
    continuous_discharge_c: formNullableNumber(
      formData,
      "continuous_discharge_c",
    ),
    burst_discharge_c: formNullableNumber(formData, "burst_discharge_c"),
    connector_type: formText(formData, "connector_type"),
    battery_weight_grams: formNumber(formData, "battery_weight_grams"),
  });

  if (!providerProductId || !parsed.success) {
    return failure(
      "invalid-input",
      "La source structurée de la batterie est invalide.",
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
        category: "battery",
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
      "Sauvegarde de la source structurée de la batterie impossible pour le moment.",
    );
  }
}
