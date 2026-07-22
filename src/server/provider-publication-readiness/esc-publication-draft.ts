import type { BuilderComponentRouteSlug } from "../../features/builder/builder-component-routes";
import {
  EscSpecificationsSchema,
  type EscSpecifications,
} from "../../features/catalog/esc-specifications";
import type {
  FpvProductCategory,
  ProductClassificationConfidence,
} from "../product-classification/fpv-product-classifier";
import { FPV_PRODUCT_SPEC_EXTRACTOR_VERSION } from "../product-spec-extraction/product-spec-extractor";
import type {
  EscSpecs,
  ExtractedSpecValue,
} from "../product-spec-extraction/product-spec-types";
import type { ProviderProductReviewStatus } from "../product-ingestion/product-ingestion-types";
import { ProviderPublicationDraftError } from "./provider-publication-draft-errors";
import type { DraftField, HumanDraftField } from "./provider-publication-draft-types";

const ESC_REQUIRED_IDENTITY_FIELDS = ["brand", "model", "slug"] as const;
const ESC_OVERRIDE_FIELDS = [
  "brand",
  "model",
  "slug",
  "description",
  "imageUrl",
  "specifications",
] as const;
const ESC_SPECIFICATION_FIELDS = [
  "esc_type",
  "motor_output_count",
  "continuous_current_amps",
  "burst_current_amps",
  "min_battery_cells",
  "max_battery_cells",
  "mount_pattern_mm",
  "firmware",
  "power_connector_type",
  "esc_weight_grams",
] as const;

type EscSpecificationField = (typeof ESC_SPECIFICATION_FIELDS)[number];

export type EscPublicationSpecificationOverrides = Partial<EscSpecifications>;

export type EscPublicationDraftOverrides = {
  brand?: string;
  model?: string;
  slug?: string;
  description?: string | null;
  imageUrl?: string | null;
  specifications?: EscPublicationSpecificationOverrides;
};

export type PrepareEscPublicationDraftInput = {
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
    specifications: EscSpecs;
  } | null;
  overrides?: EscPublicationDraftOverrides;
};

export type EscProviderProductPublicationDraft = {
  providerProductId: string;
  category: "esc";
  reviewedCategory: "esc";
  identity: {
    brand: DraftField<string>;
    model: DraftField<string>;
    slug: DraftField<string>;
    description: DraftField<string | null>;
    imageUrl: DraftField<string | null>;
  };
  specifications: {
    esc_type: DraftField<string>;
    motor_output_count: DraftField<number>;
    continuous_current_amps: DraftField<number>;
    burst_current_amps: DraftField<number>;
    min_battery_cells: DraftField<number>;
    max_battery_cells: DraftField<number>;
    mount_pattern_mm: DraftField<string>;
    firmware: DraftField<string>;
    power_connector_type: DraftField<string>;
    esc_weight_grams: DraftField<number>;
  };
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
  if (value === null) return null;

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
  if (value === null) return null;

  if (typeof value !== "string") {
    throw new ProviderPublicationDraftError(
      "invalid-input",
      `${fieldName} must be a string or null.`,
    );
  }

  const normalized = value.trim();
  if (!normalized) return null;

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
  if (value === null || !value.trim()) return null;

  try {
    return normalizeHttpUrl(value, "imageUrl");
  } catch {
    return null;
  }
}

function validateOverrideKeys(overrides: EscPublicationDraftOverrides | undefined) {
  if (!overrides) return;

  const allowedOverrideFields = new Set<string>(ESC_OVERRIDE_FIELDS);
  if (Object.keys(overrides).some((key) => !allowedOverrideFields.has(key))) {
    throw new ProviderPublicationDraftError(
      "invalid-input",
      "ESC publication draft overrides contain an unsupported field.",
    );
  }

  if (!overrides.specifications) return;

  const allowedSpecificationFields = new Set<string>(ESC_SPECIFICATION_FIELDS);
  if (
    Object.keys(overrides.specifications).some(
      (key) => !allowedSpecificationFields.has(key),
    )
  ) {
    throw new ProviderPublicationDraftError(
      "invalid-input",
      "ESC specification overrides contain an unsupported field.",
    );
  }
}

function validateEscSpecificationOverride<TField extends EscSpecificationField>(
  field: TField,
  value: unknown,
): EscSpecifications[TField] {
  const parsed = EscSpecificationsSchema.shape[field].safeParse(value);

  if (!parsed.success) {
    throw new ProviderPublicationDraftError(
      "invalid-input",
      `${field} does not satisfy the ESC catalog specification schema.`,
    );
  }

  return parsed.data as EscSpecifications[TField];
}

function validateRelatedOverrides(
  overrides: EscPublicationSpecificationOverrides | undefined,
) {
  if (
    hasOwn(overrides, "continuous_current_amps") &&
    hasOwn(overrides, "burst_current_amps")
  ) {
    const continuous = validateEscSpecificationOverride(
      "continuous_current_amps",
      overrides.continuous_current_amps,
    );
    const burst = validateEscSpecificationOverride(
      "burst_current_amps",
      overrides.burst_current_amps,
    );

    if (burst < continuous) {
      throw new ProviderPublicationDraftError(
        "invalid-input",
        "burst_current_amps must be greater than or equal to continuous_current_amps.",
      );
    }
  }

  if (
    hasOwn(overrides, "min_battery_cells") &&
    hasOwn(overrides, "max_battery_cells")
  ) {
    const minimum = validateEscSpecificationOverride(
      "min_battery_cells",
      overrides.min_battery_cells,
    );
    const maximum = validateEscSpecificationOverride(
      "max_battery_cells",
      overrides.max_battery_cells,
    );

    if (maximum < minimum) {
      throw new ProviderPublicationDraftError(
        "invalid-input",
        "max_battery_cells must be greater than or equal to min_battery_cells.",
      );
    }
  }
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

function buildIdentity(
  providerProduct: PrepareEscPublicationDraftInput["providerProduct"],
  overrides: EscPublicationDraftOverrides | undefined,
): EscProviderProductPublicationDraft["identity"] {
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

function buildExtractedField<TField extends EscSpecificationField>(
  field: TField,
  extracted: ExtractedSpecValue<EscSpecifications[TField]> | undefined,
): DraftField<EscSpecifications[TField]> {
  if (!extracted) return missingField();

  const parsed = EscSpecificationsSchema.shape[field].safeParse(extracted.value);
  return parsed.success
    ? extractedField<EscSpecifications[TField]>({
        ...extracted,
        value: parsed.data as EscSpecifications[TField],
      })
    : missingField();
}

function overrideOrExtracted<TField extends EscSpecificationField>(
  field: TField,
  overrides: EscPublicationSpecificationOverrides | undefined,
  extracted: ExtractedSpecValue<EscSpecifications[TField]> | undefined,
): DraftField<EscSpecifications[TField]> {
  return hasOwn(overrides, field)
    ? humanField(validateEscSpecificationOverride(field, overrides[field]))
    : buildExtractedField(field, extracted);
}

function overrideOrMissing<TField extends EscSpecificationField>(
  field: TField,
  overrides: EscPublicationSpecificationOverrides | undefined,
): DraftField<EscSpecifications[TField]> {
  return hasOwn(overrides, field)
    ? humanField(validateEscSpecificationOverride(field, overrides[field]))
    : missingField();
}

function buildSpecifications(
  extraction: PrepareEscPublicationDraftInput["extraction"],
  overrides: EscPublicationDraftOverrides | undefined,
): EscProviderProductPublicationDraft["specifications"] {
  const specificationOverrides = overrides?.specifications;
  const extracted = extraction?.specifications;
  validateRelatedOverrides(specificationOverrides);

  return {
    esc_type: overrideOrExtracted(
      "esc_type",
      specificationOverrides,
      extracted?.architecture,
    ),
    motor_output_count: overrideOrMissing(
      "motor_output_count",
      specificationOverrides,
    ),
    continuous_current_amps: overrideOrExtracted(
      "continuous_current_amps",
      specificationOverrides,
      extracted?.continuousCurrentA,
    ),
    burst_current_amps: overrideOrExtracted(
      "burst_current_amps",
      specificationOverrides,
      extracted?.burstCurrentA,
    ),
    min_battery_cells: overrideOrExtracted(
      "min_battery_cells",
      specificationOverrides,
      extracted?.inputCellMin,
    ),
    max_battery_cells: overrideOrExtracted(
      "max_battery_cells",
      specificationOverrides,
      extracted?.inputCellMax,
    ),
    mount_pattern_mm: overrideOrMissing(
      "mount_pattern_mm",
      specificationOverrides,
    ),
    firmware: overrideOrMissing("firmware", specificationOverrides),
    power_connector_type: overrideOrMissing(
      "power_connector_type",
      specificationOverrides,
    ),
    esc_weight_grams: overrideOrMissing(
      "esc_weight_grams",
      specificationOverrides,
    ),
  };
}

function collectReadiness(
  identity: EscProviderProductPublicationDraft["identity"],
  specifications: EscProviderProductPublicationDraft["specifications"],
) {
  const missingFields: string[] = [];
  const fieldsRequiringHumanConfirmation: string[] = [];
  const lowConfidenceFields: string[] = [];
  const variantSensitiveFields: string[] = [];

  for (const fieldName of ESC_REQUIRED_IDENTITY_FIELDS) {
    const field = identity[fieldName];
    if (field.status === "missing") {
      missingFields.push(`identity.${fieldName}`);
    } else if (field.status === "suggested" && field.requiresHumanConfirmation) {
      fieldsRequiringHumanConfirmation.push(`identity.${fieldName}`);
    }
  }

  for (const fieldName of ESC_SPECIFICATION_FIELDS) {
    const field = specifications[fieldName];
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
        if (field.confidence === "low") lowConfidenceFields.push(fieldPath);
        if (field.variantSensitive) variantSensitiveFields.push(fieldPath);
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
        ? "ready-for-publication-validation"
        : "incomplete",
    missingFields,
    fieldsRequiringHumanConfirmation,
    lowConfidenceFields,
    variantSensitiveFields,
    blockingIssues,
    slugUniquenessCheckRequired: true,
  } as const;
}

export function validateReadyEscDraftSpecifications(
  draft: EscProviderProductPublicationDraft,
): EscSpecifications {
  const candidate: Partial<EscSpecifications> = {};

  for (const fieldName of ESC_SPECIFICATION_FIELDS) {
    const field = draft.specifications[fieldName];
    if (field.status !== "confirmed") {
      throw new ProviderPublicationDraftError(
        "invalid-input",
        "Ready ESC draft specifications require confirmed values.",
      );
    }
    candidate[fieldName] = field.value as never;
  }

  const parsed = EscSpecificationsSchema.safeParse(candidate);
  if (!parsed.success) {
    throw new ProviderPublicationDraftError(
      "invalid-input",
      "Ready ESC draft specifications do not satisfy the catalog schema.",
    );
  }
  return parsed.data;
}

export function prepareEscPublicationDraft(
  input: PrepareEscPublicationDraftInput,
): EscProviderProductPublicationDraft {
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
  if (input.providerProduct.reviewedCategory !== "esc") {
    throw new ProviderPublicationDraftError(
      "unsupported-category",
      "Only ESC publication drafts are supported.",
    );
  }
  if (input.extraction) {
    if (input.extraction.category !== "esc") {
      throw new ProviderPublicationDraftError(
        "unsupported-category",
        "ESC drafts require ESC spec extraction.",
      );
    }
    if (input.extraction.extractorVersion !== FPV_PRODUCT_SPEC_EXTRACTOR_VERSION) {
      throw new ProviderPublicationDraftError(
        "unsupported-version",
        "Unsupported spec extraction version.",
      );
    }
  }

  validateOverrideKeys(input.overrides);
  const identity = buildIdentity(input.providerProduct, input.overrides);
  const specifications = buildSpecifications(input.extraction, input.overrides);
  const readiness = collectReadiness(identity, specifications);
  const draft: EscProviderProductPublicationDraft = {
    providerProductId,
    category: "esc",
    reviewedCategory: "esc",
    identity,
    specifications,
    price: {
      priceCents: null,
      source: "market-offer-not-global-price",
    },
    readiness,
  };

  if (draft.readiness.status === "ready-for-publication-validation") {
    validateReadyEscDraftSpecifications(draft);
  }

  return draft;
}
