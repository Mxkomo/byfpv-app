"use server";

import { revalidatePath } from "next/cache";
import { FrameSpecificationsSchema } from "../../features/catalog/frame-specifications";
import {
  ProviderProductStructuredSpecSourceError,
  saveProviderProductStructuredSpecSource,
} from "../provider-product-structured-spec-source";
import { getProviderProductReviewRuntime } from "./provider-product-review-runtime";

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
  const parsed = FrameSpecificationsSchema.safeParse({
    wheelbase_mm: formNumber(formData, "wheelbase_mm"),
    max_prop_size_inches: formNumber(formData, "max_prop_size_inches"),
    motor_mount_patterns_mm: formTextList(
      formData,
      "motor_mount_patterns_mm",
    ),
    stack_mount_patterns_mm: formTextList(
      formData,
      "stack_mount_patterns_mm",
    ),
    camera_widths_mm: formNumberList(formData, "camera_widths_mm"),
    frame_weight_grams: formNumber(formData, "frame_weight_grams"),
    frame_format: formText(formData, "frame_format"),
  });

  if (!providerProductId || !parsed.success) {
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

  try {
    const runtime = getProviderProductReviewRuntime();
    const result = await saveProviderProductStructuredSpecSource({
      repository: runtime.structuredSpecSourceRepository,
      input: {
        providerProductId,
        category: "frame",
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
      "Sauvegarde de la source structurée de la frame impossible pour le moment.",
    );
  }
}
