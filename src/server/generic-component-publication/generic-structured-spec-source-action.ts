import type { z } from "zod";
import { revalidatePath } from "next/cache";
import type { BuilderComponentRouteSlug } from "../../features/builder/builder-component-routes";
import { parseListFieldText } from "../../features/catalog/list-field-text";
import { saveProviderProductStructuredSpecSource } from "../provider-product-structured-spec-source/provider-product-structured-spec-source";
import { ProviderProductStructuredSpecSourceError } from "../provider-product-structured-spec-source/provider-product-structured-spec-source-errors";
import type { ProviderProductStructuredSpecSourceCategory } from "../provider-product-structured-spec-source/provider-product-structured-spec-source-types";
import { getProviderProductReviewRuntime } from "../provider-product-review/provider-product-review-runtime";
import {
  describeCatalogField,
  type GenericPublicationCategoryConfig,
} from "./generic-component-publication-config";

export type SaveGenericStructuredSpecSourceActionResult =
  | Readonly<{
      ok: true;
      extractionId: string;
      extractorVersion: string;
      changed: boolean;
    }>
  | Readonly<{
      ok: false;
      code: "invalid-input" | "provider-product-not-found" | "save-failed";
      message: string;
      issues: readonly Readonly<{
        field: string;
        code: string;
        message: string;
      }>[];
    }>;

function formText(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim() : "";
}

function formNumber(formData: FormData, name: string): number {
  const value = formText(formData, name);
  return value === "" ? Number.NaN : Number(value.replace(",", "."));
}

function formNullableNumber(formData: FormData, name: string): number | null {
  const value = formText(formData, name);
  return value === "" ? null : Number(value.replace(",", "."));
}

function formNullableText(formData: FormData, name: string): string | null {
  const value = formText(formData, name);
  return value === "" ? null : value;
}

function formBoolean(formData: FormData, name: string): boolean {
  return formText(formData, name) === "true";
}

function formNullableBoolean(formData: FormData, name: string): boolean | null {
  const value = formText(formData, name);
  return value === "" ? null : value === "true";
}

function fieldValueFromFormData(
  formData: FormData,
  name: string,
  inputType: "text" | "number" | "boolean" | "list",
  nullable: boolean,
): unknown {
  if (inputType === "list") {
    return parseListFieldText(formText(formData, name)) ?? (nullable ? null : []);
  }

  if (inputType === "number") {
    return nullable
      ? formNullableNumber(formData, name)
      : formNumber(formData, name);
  }

  if (inputType === "boolean") {
    return nullable
      ? formNullableBoolean(formData, name)
      : formBoolean(formData, name);
  }

  return nullable ? formNullableText(formData, name) : formText(formData, name);
}

function failure(
  code: Extract<
    SaveGenericStructuredSpecSourceActionResult,
    { ok: false }
  >["code"],
  message: string,
  issues: readonly Readonly<{
    field: string;
    code: string;
    message?: string;
  }>[] = [],
): SaveGenericStructuredSpecSourceActionResult {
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

export async function saveGenericStructuredSpecSourceAction<
  TCategory extends BuilderComponentRouteSlug & ProviderProductStructuredSpecSourceCategory,
  TSpecs extends Record<string, unknown>,
>(
  config: GenericPublicationCategoryConfig<TCategory, TSpecs>,
  formData: FormData,
): Promise<SaveGenericStructuredSpecSourceActionResult> {
  const shape = (
    config.specsSchema as unknown as { shape?: Record<string, z.ZodTypeAny> }
  ).shape;

  if (!shape) {
    throw new Error(
      `Catalog schema for ${config.category} does not expose a Zod object shape.`,
    );
  }

  const providerProductId = formText(formData, "providerProductId");
  const draftInput: Record<string, unknown> = {};

  for (const field of config.specificationFields) {
    const { inputType, nullable } = describeCatalogField(shape[field]);
    draftInput[field] = fieldValueFromFormData(
      formData,
      field,
      inputType,
      nullable,
    );
  }

  const parsed = config.specsSchema.safeParse(draftInput);

  if (!providerProductId || !parsed.success) {
    return failure(
      "invalid-input",
      `La source structurée ${config.categoryDisplayName} est invalide.`,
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
        category: config.category,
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
      `Sauvegarde de la source structurée ${config.categoryDisplayName} impossible pour le moment.`,
    );
  }
}
