import { z } from "zod";
import { parseListFieldText } from "../../features/catalog/list-field-text";
import type { BuilderComponentRouteSlug } from "../../features/builder/builder-component-routes";
import { ProviderProductComponentPublicationFormError } from "../provider-product-component-publication-form/provider-product-component-publication-form-errors";
import {
  describeCatalogField,
  type GenericPublicationCategoryConfig,
} from "./generic-component-publication-config";
import { GENERIC_PUBLICATION_QUALITY_WARNING_CODES } from "./generic-component-publication-quality";

const optionalText = z.preprocess(
  (value) =>
    value === null || (typeof value === "string" && value.trim().length === 0)
      ? undefined
      : value,
  z.string().trim().min(1).optional(),
);

const nullableText = z.preprocess(
  (value) => (value === null || value === "" ? null : value),
  z
    .string()
    .trim()
    .transform((value) => value || null)
    .nullable(),
);

const nullableHttpUrl = z.preprocess(
  (value) =>
    value === null || (typeof value === "string" && value.trim().length === 0)
      ? null
      : value,
  z
    .string()
    .trim()
    .refine((value) => {
      try {
        const url = new URL(value);
        return url.protocol === "http:" || url.protocol === "https:";
      } catch {
        return false;
      }
    })
    .nullable(),
);

const finiteNumericText = z
  .string()
  .trim()
  .regex(/^\+?(?:\d+(?:\.\d+)?|\.\d+)$/)
  .transform(Number)
  .pipe(z.number().finite());

const strictBooleanText = z
  .enum(["true", "false"])
  .transform((value) => value === "true");

function optionalNumericText(schema: z.ZodType<number, number>) {
  return z.preprocess(
    (value) =>
      value === null || (typeof value === "string" && value.trim().length === 0)
        ? undefined
        : value,
    finiteNumericText.pipe(schema).optional(),
  );
}

function optionalNullableNumericText(schema: z.ZodType<number | null, number | null>) {
  return z.preprocess(
    (value) =>
      value === null
        ? undefined
        : typeof value === "string" && value.trim().length === 0
          ? null
          : value,
    z.union([z.null(), finiteNumericText]).pipe(schema).optional(),
  );
}

function optionalSpecificationText(schema: z.ZodType<string, string>) {
  return z.preprocess(
    (value) =>
      value === null || (typeof value === "string" && value.trim().length === 0)
        ? undefined
        : value,
    z.string().pipe(schema).optional(),
  );
}

function optionalNullableSpecificationText(
  schema: z.ZodType<string | null, string | null>,
) {
  return z.preprocess(
    (value) =>
      value === null
        ? undefined
        : typeof value === "string" && value.trim().length === 0
          ? null
          : value,
    z.union([z.null(), z.string()]).pipe(schema).optional(),
  );
}

const optionalBooleanText = z.preprocess(
  (value) =>
    value === null || (typeof value === "string" && value.trim().length === 0)
      ? undefined
      : value,
  strictBooleanText.optional(),
);

function optionalNullableBooleanText(
  schema: z.ZodType<boolean | null, boolean | null>,
) {
  return z.preprocess(
    (value) =>
      value === null
        ? undefined
        : typeof value === "string" && value.trim().length === 0
          ? null
          : value,
    z.union([z.null(), strictBooleanText]).pipe(schema).optional(),
  );
}

function optionalListText(schema: z.ZodTypeAny, nullable: boolean) {
  return z.preprocess(
    (value) =>
      value === null
        ? undefined
        : typeof value === "string"
          ? (parseListFieldText(value) ?? (nullable ? null : undefined))
          : value,
    schema.optional(),
  );
}

function acknowledgementJson<TSchema extends z.ZodType>(schema: TSchema) {
  return z
    .string()
    .transform((value, context): unknown => {
      try {
        return JSON.parse(value) as unknown;
      } catch {
        context.addIssue({ code: "custom", message: "Confirmation qualité invalide." });
        return z.NEVER;
      }
    })
    .pipe(schema);
}

function fieldFormSchema(fieldSchema: z.ZodTypeAny) {
  const { inputType, nullable } = describeCatalogField(fieldSchema);

  if (inputType === "number") {
    return nullable
      ? optionalNullableNumericText(
          fieldSchema as z.ZodType<number | null, number | null>,
        )
      : optionalNumericText(fieldSchema as z.ZodType<number, number>);
  }

  if (inputType === "list") {
    return optionalListText(fieldSchema, nullable);
  }

  if (inputType === "boolean") {
    return nullable
      ? optionalNullableBooleanText(
          fieldSchema as z.ZodType<boolean | null, boolean | null>,
        )
      : optionalBooleanText;
  }

  return nullable
    ? optionalNullableSpecificationText(
        fieldSchema as z.ZodType<string | null, string | null>,
      )
    : optionalSpecificationText(fieldSchema as z.ZodType<string, string>);
}

export function buildGenericPublicationFormSchemas<
  TCategory extends BuilderComponentRouteSlug,
  TSpecs extends Record<string, unknown>,
>(config: GenericPublicationCategoryConfig<TCategory, TSpecs>) {
  const shape = (
    config.specsSchema as unknown as { shape?: Record<string, z.ZodTypeAny> }
  ).shape;

  if (!shape) {
    throw new Error(
      `Catalog schema for ${config.category} does not expose a Zod object shape.`,
    );
  }

  const acknowledgementSchema = acknowledgementJson(
    z
      .object({
        code: z.enum(GENERIC_PUBLICATION_QUALITY_WARNING_CODES),
        fingerprint: z
          .string()
          .regex(new RegExp(`^${config.category}-quality-v1:[a-f0-9]{64}$`)),
      })
      .strict(),
  );

  const specificationShape: Record<string, z.ZodTypeAny> = {};

  for (const field of config.specificationFields) {
    specificationShape[field] = fieldFormSchema(shape[field]);
  }

  const fullShape = {
    brand: optionalText,
    model: optionalText,
    slug: optionalText,
    description: nullableText,
    imageUrl: nullableHttpUrl,
    ...specificationShape,
    qualityWarningAcknowledgement: z.array(acknowledgementSchema),
  };

  const FormSchema = z.object(fullShape).strict();
  const FormPublishSchema = FormSchema.required({
    brand: true,
    model: true,
    slug: true,
    ...(Object.fromEntries(
      config.specificationFields.map((field) => [field, true]),
    ) as Record<string, true>),
  });

  return { FormSchema, FormPublishSchema };
}

export type GenericPublicationFormSchemas<
  TCategory extends BuilderComponentRouteSlug,
  TSpecs extends Record<string, unknown>,
> = ReturnType<typeof buildGenericPublicationFormSchemas<TCategory, TSpecs>>;

export type ParsedGenericPublicationFormFields<
  TCategory extends BuilderComponentRouteSlug,
  TSpecs extends Record<string, unknown>,
> = z.infer<GenericPublicationFormSchemas<TCategory, TSpecs>["FormSchema"]>;

function safeIssues(issues: readonly z.core.$ZodIssue[]) {
  return issues.map((issue) => ({
    field: issue.path.length > 0 ? issue.path.join(".") : "form",
    code: issue.code,
    message: "Valeur de formulaire invalide.",
  }));
}

function formErrorFromZod(error: z.ZodError) {
  const issues = safeIssues(error.issues);
  const code = error.issues.some(
    (issue) => issue.path[0] === "qualityWarningAcknowledgement",
  )
    ? "invalid-acknowledgement"
    : "invalid-form-data";

  return new ProviderProductComponentPublicationFormError(
    code,
    code === "invalid-acknowledgement"
      ? "Confirmation qualité invalide."
      : "Les valeurs du formulaire de publication sont invalides.",
    issues,
  );
}

function assertGenericPublicationFormFields<
  TCategory extends BuilderComponentRouteSlug,
  TSpecs extends Record<string, unknown>,
>(
  config: GenericPublicationCategoryConfig<TCategory, TSpecs>,
  formData: FormData,
) {
  const allowedFields = new Set<string>([
    "intent",
    "confirmPublication",
    "structuredSourceRevision",
    "brand",
    "model",
    "slug",
    "description",
    "imageUrl",
    ...config.specificationFields,
    "qualityWarningAcknowledgement",
  ]);
  const unsupportedField = [...formData.keys()].find(
    (field) => !allowedFields.has(field),
  );

  if (unsupportedField) {
    throw new ProviderProductComponentPublicationFormError(
      "invalid-form-data",
      "Les valeurs du formulaire de publication sont invalides.",
      [
        {
          field: unsupportedField,
          code: "unsupported-field",
          message: "Valeur de formulaire invalide.",
        },
      ],
    );
  }
}

export function extractGenericPublicationRawFields<
  TCategory extends BuilderComponentRouteSlug,
  TSpecs extends Record<string, unknown>,
>(
  config: GenericPublicationCategoryConfig<TCategory, TSpecs>,
  formData: FormData,
): Record<string, unknown> {
  assertGenericPublicationFormFields(config, formData);

  const raw: Record<string, unknown> = {
    brand: formData.get("brand"),
    model: formData.get("model"),
    slug: formData.get("slug"),
    description: formData.get("description"),
    imageUrl: formData.get("imageUrl"),
    qualityWarningAcknowledgement: formData.getAll(
      "qualityWarningAcknowledgement",
    ),
  };

  for (const field of config.specificationFields) {
    raw[field] = formData.get(field);
  }

  return raw;
}

export function parseGenericPublicationFormFields<
  TCategory extends BuilderComponentRouteSlug,
  TSpecs extends Record<string, unknown>,
>(
  config: GenericPublicationCategoryConfig<TCategory, TSpecs>,
  schemas: GenericPublicationFormSchemas<TCategory, TSpecs>,
  formData: FormData,
  intent: "preview" | "publish",
): ParsedGenericPublicationFormFields<TCategory, TSpecs> {
  const raw = extractGenericPublicationRawFields(config, formData);
  const schema = intent === "publish" ? schemas.FormPublishSchema : schemas.FormSchema;
  const parsed = schema.safeParse(raw);

  if (!parsed.success) {
    throw formErrorFromZod(parsed.error);
  }

  return parsed.data as ParsedGenericPublicationFormFields<TCategory, TSpecs>;
}

export function buildGenericPublicationOverrides<
  TCategory extends BuilderComponentRouteSlug,
  TSpecs extends Record<string, unknown>,
>(
  config: GenericPublicationCategoryConfig<TCategory, TSpecs>,
  fields: ParsedGenericPublicationFormFields<TCategory, TSpecs>,
) {
  const rawFields = fields as unknown as Record<string, unknown>;
  const specifications: Record<string, unknown> = {};
  const overrides: Record<string, unknown> = {
    description: rawFields.description,
    imageUrl: rawFields.imageUrl,
  };

  if (rawFields.brand !== undefined) overrides.brand = rawFields.brand;
  if (rawFields.model !== undefined) overrides.model = rawFields.model;
  if (rawFields.slug !== undefined) overrides.slug = rawFields.slug;

  for (const field of config.specificationFields) {
    if (rawFields[field] !== undefined) {
      specifications[field] = rawFields[field];
    }
  }

  if (Object.keys(specifications).length > 0) {
    overrides.specifications = specifications;
  }

  return overrides as {
    brand?: string;
    model?: string;
    slug?: string;
    description: string | null;
    imageUrl: string | null;
    specifications?: Partial<TSpecs>;
  };
}
