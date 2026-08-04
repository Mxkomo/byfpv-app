import type { BuilderComponentRouteSlug } from "../../features/builder/builder-component-routes";
import type {
  FpvProductCategory,
  ProductClassificationConfidence,
} from "../product-classification/fpv-product-classifier";
import type { ExtractedSpecValue } from "../product-spec-extraction/product-spec-types";
import type { ProviderProductReviewStatus } from "../product-ingestion/product-ingestion-types";
import { ProviderPublicationDraftError } from "../provider-publication-readiness/provider-publication-draft-errors";
import type {
  DraftField,
  HumanDraftField,
} from "../provider-publication-readiness/provider-publication-draft-types";
import {
  extractionValueFor,
  type GenericPublicationCategoryConfig,
} from "./generic-component-publication-config";

const IDENTITY_FIELDS = ["brand", "model", "slug"] as const;
const OVERRIDE_FIELDS = [
  "brand",
  "model",
  "slug",
  "description",
  "imageUrl",
  "specifications",
] as const;

export type GenericPublicationSpecificationOverrides<
  TSpecs extends Record<string, unknown>,
> = Partial<TSpecs>;

export type GenericPublicationDraftOverrides<
  TSpecs extends Record<string, unknown>,
> = {
  brand?: string;
  model?: string;
  slug?: string;
  description?: string | null;
  imageUrl?: string | null;
  specifications?: GenericPublicationSpecificationOverrides<TSpecs>;
};

export type PrepareGenericPublicationDraftInput<
  TSpecs extends Record<string, unknown>,
> = {
  providerProduct: {
    providerProductId: string;
    reviewStatus: ProviderProductReviewStatus;
    reviewedCategory: BuilderComponentRouteSlug | null;
    title: string | null;
    imageUrl: string | null;
    classification?: {
      category: FpvProductCategory;
      confidence: ProductClassificationConfidence;
    } | null;
  };
  extraction: {
    extractorVersion: string;
    category: BuilderComponentRouteSlug;
    specifications: Record<string, unknown>;
  } | null;
  overrides?: GenericPublicationDraftOverrides<TSpecs>;
};

export type GenericProviderProductPublicationDraft<
  TCategory extends BuilderComponentRouteSlug,
  TSpecs extends Record<string, unknown>,
> = {
  providerProductId: string;
  category: TCategory;
  reviewedCategory: TCategory;
  identity: {
    brand: DraftField<string>;
    model: DraftField<string>;
    slug: DraftField<string>;
    description: DraftField<string | null>;
    imageUrl: DraftField<string | null>;
  };
  specifications: { [K in keyof TSpecs]: DraftField<TSpecs[K]> };
  price: {
    priceCents: null;
    source: "market-offer-not-global-price";
  };
  readiness: {
    status: "incomplete" | "ready-for-publication-validation";
    missingFields: readonly string[];
    fieldsRequiringHumanConfirmation: readonly string[];
    lowConfidenceFields: readonly string[];
    variantSensitiveFields: readonly string[];
    blockingIssues: readonly string[];
    slugUniquenessCheckRequired: boolean;
  };
};

function hasOwn<T extends object, K extends PropertyKey>(
  object: T | undefined,
  key: K,
): object is T & Record<K, unknown> {
  return object !== undefined && Object.prototype.hasOwnProperty.call(object, key);
}

function missingField(): DraftField<never> {
  return { status: "missing", source: "missing" };
}

function humanField<T>(value: T): HumanDraftField<T> {
  return { status: "confirmed", source: "human", value };
}

function extractedField<T>(value: ExtractedSpecValue<T>): DraftField<T> {
  return {
    status: "suggested",
    source: "extracted",
    value: value.value,
    confidence: value.confidence,
    evidence: value.evidence,
    requiresHumanConfirmation: true,
    variantSensitive: true,
  };
}

function normalizeRequiredText(value: unknown, fieldName: string) {
  if (typeof value !== "string") {
    throw new ProviderPublicationDraftError(
      "invalid-input",
      `${fieldName} must be a non-empty string.`,
    );
  }

  const normalized = value.trim();

  if (!normalized) {
    throw new ProviderPublicationDraftError(
      "invalid-input",
      `${fieldName} must be a non-empty string.`,
    );
  }

  return normalized;
}

function normalizeNullableText(value: unknown, fieldName: string) {
  if (value === null) {
    return null;
  }

  if (typeof value !== "string") {
    throw new ProviderPublicationDraftError(
      "invalid-input",
      `${fieldName} must be a string or null.`,
    );
  }

  return value.trim() || null;
}

function normalizeSlug(value: unknown) {
  const normalized = normalizeRequiredText(value, "slug");

  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(normalized)) {
    throw new ProviderPublicationDraftError(
      "invalid-input",
      "slug must use lowercase letters, numbers, and single dashes.",
    );
  }

  return normalized;
}

function normalizeHttpUrl(value: unknown, fieldName: string) {
  if (value === null) {
    return null;
  }

  if (typeof value !== "string") {
    throw new ProviderPublicationDraftError(
      "invalid-input",
      `${fieldName} must be a string or null.`,
    );
  }

  const normalized = value.trim();

  if (!normalized) {
    return null;
  }

  try {
    const url = new URL(normalized);

    if (url.protocol !== "http:" && url.protocol !== "https:") {
      throw new Error("unsupported protocol");
    }

    return url.toString();
  } catch {
    throw new ProviderPublicationDraftError(
      "invalid-input",
      `${fieldName} must be an http or https URL.`,
    );
  }
}

function safeProviderImageUrl(value: string | null) {
  if (value === null || !value.trim()) {
    return null;
  }

  try {
    return normalizeHttpUrl(value, "imageUrl");
  } catch {
    return null;
  }
}

function validateOverrideKeys<
  TCategory extends BuilderComponentRouteSlug,
  TSpecs extends Record<string, unknown>,
>(
  config: GenericPublicationCategoryConfig<TCategory, TSpecs>,
  overrides: GenericPublicationDraftOverrides<TSpecs> | undefined,
) {
  if (!overrides) {
    return;
  }

  const allowedOverrideFields = new Set<string>(OVERRIDE_FIELDS);

  if (Object.keys(overrides).some((key) => !allowedOverrideFields.has(key))) {
    throw new ProviderPublicationDraftError(
      "invalid-input",
      `${config.category} publication draft overrides contain an unsupported field.`,
    );
  }

  if (!overrides.specifications) {
    return;
  }

  const allowedSpecificationFields = new Set<string>(config.specificationFields);

  if (
    Object.keys(overrides.specifications).some(
      (key) => !allowedSpecificationFields.has(key),
    )
  ) {
    throw new ProviderPublicationDraftError(
      "invalid-input",
      `${config.category} specification overrides contain an unsupported field.`,
    );
  }
}

function validateSpecificationOverride<
  TCategory extends BuilderComponentRouteSlug,
  TSpecs extends Record<string, unknown>,
>(
  config: GenericPublicationCategoryConfig<TCategory, TSpecs>,
  field: keyof TSpecs & string,
  value: unknown,
) {
  const shape = (config.specsSchema as unknown as { shape?: Record<string, { safeParse(v: unknown): { success: boolean; data?: unknown } }> }).shape;
  const fieldSchema = shape?.[field];

  if (!fieldSchema) {
    throw new ProviderPublicationDraftError(
      "invalid-input",
      `${field} is not a known ${config.category} specification field.`,
    );
  }

  const parsed = fieldSchema.safeParse(value);

  if (!parsed.success) {
    throw new ProviderPublicationDraftError(
      "invalid-input",
      `${field} does not satisfy the ${config.category} catalog specification schema.`,
    );
  }

  return parsed.data;
}

function buildIdentity<
  TCategory extends BuilderComponentRouteSlug,
  TSpecs extends Record<string, unknown>,
>(
  providerProduct: PrepareGenericPublicationDraftInput<TSpecs>["providerProduct"],
  overrides: GenericPublicationDraftOverrides<TSpecs> | undefined,
): GenericProviderProductPublicationDraft<TCategory, TSpecs>["identity"] {
  const title = providerProduct.title?.trim() ?? "";
  const providerImageUrl = safeProviderImageUrl(providerProduct.imageUrl);

  return {
    brand: hasOwn(overrides, "brand")
      ? humanField(normalizeRequiredText(overrides.brand, "brand"))
      : missingField(),
    model: hasOwn(overrides, "model")
      ? humanField(normalizeRequiredText(overrides.model, "model"))
      : title
        ? {
            status: "suggested",
            source: "derived",
            value: title,
            derivedFrom: ["providerProduct.title"],
            requiresHumanConfirmation: true,
          }
        : missingField(),
    slug: hasOwn(overrides, "slug")
      ? humanField(normalizeSlug(overrides.slug))
      : missingField(),
    description: hasOwn(overrides, "description")
      ? humanField(normalizeNullableText(overrides.description, "description"))
      : missingField(),
    imageUrl: hasOwn(overrides, "imageUrl")
      ? humanField(normalizeHttpUrl(overrides.imageUrl, "imageUrl"))
      : providerImageUrl
        ? {
            status: "suggested",
            source: "derived",
            value: providerImageUrl,
            derivedFrom: ["providerProduct.imageUrl"],
            requiresHumanConfirmation: true,
          }
        : missingField(),
  };
}

function buildCriticalFieldDraftField<
  TCategory extends BuilderComponentRouteSlug,
  TSpecs extends Record<string, unknown>,
>(
  config: GenericPublicationCategoryConfig<TCategory, TSpecs>,
  extraction: PrepareGenericPublicationDraftInput<TSpecs>["extraction"],
): DraftField<unknown> {
  const critical = config.criticalField;

  if (!critical || !extraction) {
    return missingField();
  }

  const preferred = extractionValueFor(
    extraction.specifications,
    critical.preferredExtractionKey,
  );

  if (preferred) {
    return extractedField(preferred);
  }

  const raw = extractionValueFor(extraction.specifications, critical.rawExtractionKey);

  if (!raw || typeof raw.value !== "string") {
    return missingField();
  }

  const normalized = critical.normalizeRawValue(raw.value);
  const shape = (config.specsSchema as unknown as { shape?: Record<string, { safeParse(v: unknown): { success: boolean; data?: unknown } }> }).shape;
  const parsed = shape?.[critical.catalogField]?.safeParse(normalized);

  return parsed?.success
    ? extractedField({ ...raw, value: parsed.data })
    : missingField();
}

function buildSpecifications<
  TCategory extends BuilderComponentRouteSlug,
  TSpecs extends Record<string, unknown>,
>(
  config: GenericPublicationCategoryConfig<TCategory, TSpecs>,
  extraction: PrepareGenericPublicationDraftInput<TSpecs>["extraction"],
  overrides: GenericPublicationDraftOverrides<TSpecs> | undefined,
): GenericProviderProductPublicationDraft<TCategory, TSpecs>["specifications"] {
  const specificationOverrides = overrides?.specifications;
  const result: Record<string, DraftField<unknown>> = {};

  for (const field of config.specificationFields) {
    if (hasOwn(specificationOverrides, field)) {
      result[field] = humanField(
        validateSpecificationOverride(config, field, specificationOverrides[field]),
      );
      continue;
    }

    result[field] =
      config.criticalField?.catalogField === field
        ? buildCriticalFieldDraftField(config, extraction)
        : missingField();
  }

  return result as GenericProviderProductPublicationDraft<
    TCategory,
    TSpecs
  >["specifications"];
}

function collectReadiness<
  TCategory extends BuilderComponentRouteSlug,
  TSpecs extends Record<string, unknown>,
>(
  config: GenericPublicationCategoryConfig<TCategory, TSpecs>,
  identity: GenericProviderProductPublicationDraft<TCategory, TSpecs>["identity"],
  specifications: GenericProviderProductPublicationDraft<
    TCategory,
    TSpecs
  >["specifications"],
) {
  const missingFields: string[] = [];
  const fieldsRequiringHumanConfirmation: string[] = [];
  const lowConfidenceFields: string[] = [];
  const variantSensitiveFields: string[] = [];

  for (const fieldName of IDENTITY_FIELDS) {
    const field = identity[fieldName];

    if (field.status === "missing") {
      missingFields.push(`identity.${fieldName}`);
    } else if (field.status === "suggested" && field.requiresHumanConfirmation) {
      fieldsRequiringHumanConfirmation.push(`identity.${fieldName}`);
    }
  }

  for (const fieldName of config.specificationFields) {
    const field = (specifications as Record<string, DraftField<unknown>>)[
      fieldName
    ];
    const fieldPath = `specifications.${fieldName}`;

    if (field.status === "missing") {
      missingFields.push(fieldPath);
      continue;
    }

    if (field.status === "suggested") {
      if (field.requiresHumanConfirmation) {
        fieldsRequiringHumanConfirmation.push(fieldPath);
      }

      if (field.source === "extracted") {
        if (field.confidence === "low") {
          lowConfidenceFields.push(fieldPath);
        }

        if (field.variantSensitive) {
          variantSensitiveFields.push(fieldPath);
        }
      }
    }
  }

  const blockingIssues = [
    ...missingFields.map((field) => `${field} is missing.`),
    ...fieldsRequiringHumanConfirmation.map(
      (field) => `${field} requires human confirmation.`,
    ),
    ...lowConfidenceFields.map((field) => `${field} has low confidence.`),
  ];

  return {
    status:
      blockingIssues.length === 0
        ? ("ready-for-publication-validation" as const)
        : ("incomplete" as const),
    missingFields,
    fieldsRequiringHumanConfirmation,
    lowConfidenceFields,
    variantSensitiveFields,
    blockingIssues,
    slugUniquenessCheckRequired: true,
  };
}

export function validateReadyGenericDraftSpecifications<
  TCategory extends BuilderComponentRouteSlug,
  TSpecs extends Record<string, unknown>,
>(
  config: GenericPublicationCategoryConfig<TCategory, TSpecs>,
  draft: GenericProviderProductPublicationDraft<TCategory, TSpecs>,
): TSpecs {
  const candidate: Record<string, unknown> = {};

  for (const fieldName of config.specificationFields) {
    const field = (
      draft.specifications as Record<string, DraftField<unknown>>
    )[fieldName];

    if (field.status !== "confirmed") {
      throw new ProviderPublicationDraftError(
        "invalid-input",
        `Ready ${config.category} draft specifications require confirmed values.`,
      );
    }

    candidate[fieldName] = field.value;
  }

  const parsed = config.specsSchema.safeParse(candidate);

  if (!parsed.success) {
    throw new ProviderPublicationDraftError(
      "invalid-input",
      `Ready ${config.category} draft specifications do not satisfy the catalog schema.`,
    );
  }

  return parsed.data;
}

export function prepareGenericPublicationDraft<
  TCategory extends BuilderComponentRouteSlug,
  TSpecs extends Record<string, unknown>,
>(
  config: GenericPublicationCategoryConfig<TCategory, TSpecs>,
  input: PrepareGenericPublicationDraftInput<TSpecs>,
): GenericProviderProductPublicationDraft<TCategory, TSpecs> {
  const providerProductId = input.providerProduct.providerProductId.trim();

  if (!providerProductId) {
    throw new ProviderPublicationDraftError(
      "invalid-input",
      "providerProductId is required.",
    );
  }

  if (input.providerProduct.reviewStatus !== "approved") {
    throw new ProviderPublicationDraftError(
      "invalid-input",
      "Only approved provider products can be prepared for publication.",
    );
  }

  if (input.providerProduct.reviewedCategory !== config.category) {
    throw new ProviderPublicationDraftError(
      "unsupported-category",
      `Only ${config.category} publication drafts are supported.`,
    );
  }

  if (input.extraction) {
    if (input.extraction.category !== config.category) {
      throw new ProviderPublicationDraftError(
        "unsupported-category",
        `${config.category} drafts require ${config.category} spec extraction.`,
      );
    }

    if (input.extraction.extractorVersion !== config.extractorVersion) {
      throw new ProviderPublicationDraftError(
        "unsupported-version",
        "Unsupported spec extraction version.",
      );
    }
  }

  validateOverrideKeys(config, input.overrides);
  const identity = buildIdentity<TCategory, TSpecs>(
    input.providerProduct,
    input.overrides,
  );
  const specifications = buildSpecifications(config, input.extraction, input.overrides);
  const readiness = collectReadiness(config, identity, specifications);
  const draft: GenericProviderProductPublicationDraft<TCategory, TSpecs> = {
    providerProductId,
    category: config.category,
    reviewedCategory: config.category,
    identity,
    specifications,
    price: {
      priceCents: null,
      source: "market-offer-not-global-price",
    },
    readiness,
  };

  if (draft.readiness.status === "ready-for-publication-validation") {
    validateReadyGenericDraftSpecifications(config, draft);
  }

  return draft;
}
