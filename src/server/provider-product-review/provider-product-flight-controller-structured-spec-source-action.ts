"use server";

import { revalidatePath } from "next/cache";
import { FlightControllerSpecificationsSchema } from "../../features/catalog/flight-controller-specifications";
import {
  ProviderProductStructuredSpecSourceError,
  saveProviderProductStructuredSpecSource,
} from "../provider-product-structured-spec-source";
import { getProviderProductReviewRuntime } from "./provider-product-review-runtime";

export type SaveProviderProductFlightControllerStructuredSpecSourceActionResult =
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

function formNullableNumber(formData: FormData, name: string) {
  const raw = formData.get(name);
  if (raw === null) return undefined;
  const value = formText(formData, name);
  return value === "" ? null : Number(value.replace(",", "."));
}

function formBoolean(formData: FormData, name: string) {
  const value = formText(formData, name);

  if (value === "true") return true;
  if (value === "false") return false;

  return undefined;
}

function failure(
  code: Extract<
    SaveProviderProductFlightControllerStructuredSpecSourceActionResult,
    { ok: false }
  >["code"],
  message: string,
  issues: readonly Readonly<{
    field: string;
    code: string;
    message?: string;
  }>[] = [],
): SaveProviderProductFlightControllerStructuredSpecSourceActionResult {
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

export async function saveProviderProductFlightControllerStructuredSpecSourceAction(
  formData: FormData,
): Promise<SaveProviderProductFlightControllerStructuredSpecSourceActionResult> {
  const providerProductId = formText(formData, "providerProductId");
  const parsed = FlightControllerSpecificationsSchema.safeParse({
    controller_type: formText(formData, "controller_type"),
    mcu: formText(formData, "mcu"),
    gyro: formText(formData, "gyro"),
    uart_count: formNullableNumber(formData, "uart_count"),
    motor_output_count: formNumber(formData, "motor_output_count"),
    min_battery_cells: formNumber(formData, "min_battery_cells"),
    max_battery_cells: formNumber(formData, "max_battery_cells"),
    mount_pattern_mm: formText(formData, "mount_pattern_mm"),
    firmware: formText(formData, "firmware"),
    has_osd: formBoolean(formData, "has_osd"),
    blackbox_storage_mb: formNullableNumber(formData, "blackbox_storage_mb"),
    has_barometer: formBoolean(formData, "has_barometer"),
    fc_weight_grams: formNumber(formData, "fc_weight_grams"),
  });

  if (!providerProductId || !parsed.success) {
    return failure(
      "invalid-input",
      "La source structurée du contrôleur de vol est invalide.",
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
        category: "flight-controller",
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
      "Sauvegarde de la source structurée du contrôleur de vol impossible pour le moment.",
    );
  }
}
