"use server";

import { revalidatePath } from "next/cache";
import { PropellerSpecificationsSchema } from "../../features/catalog/propeller-specifications";
import {
  ProviderProductStructuredSpecSourceError,
  saveProviderProductStructuredSpecSource,
} from "../provider-product-structured-spec-source";
import { getProviderProductReviewRuntime } from "./provider-product-review-runtime";

export type SaveProviderProductPropellerStructuredSpecSourceActionResult =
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

function formNullableText(formData: FormData, name: string) {
  const value = formText(formData, name);
  return value === "" ? null : value;
}

function formNullableNumber(formData: FormData, name: string) {
  const value = formText(formData, name);
  return value === "" ? null : Number(value.replace(",", "."));
}

function failure(
  code: Extract<
    SaveProviderProductPropellerStructuredSpecSourceActionResult,
    { ok: false }
  >["code"],
  message: string,
  issues: readonly Readonly<{
    field: string;
    code: string;
    message?: string;
  }>[] = [],
): SaveProviderProductPropellerStructuredSpecSourceActionResult {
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

export async function saveProviderProductPropellerStructuredSpecSourceAction(
  formData: FormData,
): Promise<SaveProviderProductPropellerStructuredSpecSourceActionResult> {
  const providerProductId = formText(formData, "providerProductId");
  const parsed = PropellerSpecificationsSchema.safeParse({
    diameter_inches: formNumber(formData, "diameter_inches"),
    pitch_inches: formNullableNumber(formData, "pitch_inches"),
    blade_count: formNumber(formData, "blade_count"),
    shaft_hole_mm: formNullableNumber(formData, "shaft_hole_mm"),
    hub_thickness_mm: formNullableNumber(formData, "hub_thickness_mm"),
    material: formText(formData, "material"),
    mount_type: formNullableText(formData, "mount_type"),
    propeller_weight_grams: formNullableNumber(
      formData,
      "propeller_weight_grams",
    ),
  });

  if (!providerProductId || !parsed.success) {
    return failure(
      "invalid-input",
      "La source structurée de l’hélice est invalide.",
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
        category: "propeller",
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
      "Sauvegarde de la source structurée de l’hélice impossible pour le moment.",
    );
  }
}
