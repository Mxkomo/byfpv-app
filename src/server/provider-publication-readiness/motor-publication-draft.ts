import {
  MotorSpecificationsSchema,
  type MotorSpecifications,
} from "../../features/catalog/motor-specifications";
import type { BuilderComponentRouteSlug } from "../../features/builder/builder-component-routes";
import { FPV_PRODUCT_SPEC_EXTRACTOR_VERSION } from "../product-spec-extraction/product-spec-extractor";
import type {
  ExtractedSpecValue,
  MotorSpecs,
} from "../product-spec-extraction/product-spec-types";
import type {
  FpvProductCategory,
  ProductClassificationConfidence,
} from "../product-classification/fpv-product-classifier";
import type { ProviderProductReviewStatus } from "../product-ingestion/product-ingestion-types";
import { ProviderPublicationDraftError } from "./provider-publication-draft-errors";
import type { DraftField, HumanDraftField } from "./provider-publication-draft-types";

export const MOTOR_REQUIRED_IDENTITY_FIELDS = ["brand", "model", "slug"] as const;
export const MOTOR_SPECIFICATION_FIELDS = [
  "stator_width_mm",
  "stator_height_mm",
  "kv",
  "mount_pattern_mm",
  "propeller_mount_type",
  "shaft_diameter_mm",
  "motor_weight_grams",
  "min_battery_cells",
  "max_battery_cells",
] as const;

export type MotorSpecificationField = (typeof MOTOR_SPECIFICATION_FIELDS)[number];

export type MotorPublicationSpecificationOverrides = Partial<MotorSpecifications>;

export type MotorPublicationDraftOverrides = {
  brand?: string;
  model?: string;
  slug?: string;
  description?: string | null;
  imageUrl?: string | null;
  specifications?: MotorPublicationSpecificationOverrides;
};

export type PrepareMotorPublicationDraftInput = {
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
    specifications: MotorSpecs;
  } | null;
  overrides?: MotorPublicationDraftOverrides;
  confirmations?: {
    identity: boolean;
  };
};

export type MotorProviderProductPublicationDraft = {
  providerProductId: string;
  category: "motor";
  reviewedCategory: "motor";
  identity: {
    brand: DraftField<string>;
    model: DraftField<string>;
    slug: DraftField<string>;
    description: DraftField<string | null>;
    imageUrl: DraftField<string | null>;
  };
  specifications: {
    stator_width_mm: DraftField<number>;
    stator_height_mm: DraftField<number>;
    kv: DraftField<number>;
    mount_pattern_mm: DraftField<string>;
    propeller_mount_type: DraftField<string | null>;
    shaft_diameter_mm: DraftField<number>;
    motor_weight_grams: DraftField<number>;
    min_battery_cells: DraftField<number>;
    max_battery_cells: DraftField<number>;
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
  return {
    status: "missing",
    source: "missing",
  };
}

function humanField<T>(value: T): HumanDraftField<T> {
  return {
    status: "confirmed",
    source: "human",
    value,
  };
}

function proposedField<T>(value: T): DraftField<T> {
  return {
    status: "suggested",
    source: "proposed",
    value,
    requiresHumanConfirmation: true,
  };
}

function identityOverrideField<T>(value: T, confirmed: boolean) {
  return confirmed ? humanField(value) : proposedField(value);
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

  const normalized = value.trim();

  return normalized || null;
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

function validateMotorSpecificationOverride<TField extends MotorSpecificationField>(
  field: TField,
  value: unknown,
): MotorSpecifications[TField] {
  const parsed = MotorSpecificationsSchema.shape[field].safeParse(value);

  if (!parsed.success) {
    throw new ProviderPublicationDraftError(
      "invalid-input",
      `${field} does not satisfy the motor catalog specification schema.`,
    );
  }

  return parsed.data as MotorSpecifications[TField];
}

function validateMotorBatteryCellRangeOverrides(
  overrides: MotorPublicationSpecificationOverrides | undefined,
) {
  if (
    !hasOwn(overrides, "min_battery_cells") ||
    !hasOwn(overrides, "max_battery_cells")
  ) {
    return;
  }

  const minBatteryCells = validateMotorSpecificationOverride(
    "min_battery_cells",
    overrides.min_battery_cells,
  );
  const maxBatteryCells = validateMotorSpecificationOverride(
    "max_battery_cells",
    overrides.max_battery_cells,
  );

  if (maxBatteryCells < minBatteryCells) {
    throw new ProviderPublicationDraftError(
      "invalid-input",
      "max_battery_cells must be greater than or equal to min_battery_cells.",
    );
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
  providerProduct: PrepareMotorPublicationDraftInput["providerProduct"],
  overrides: MotorPublicationDraftOverrides | undefined,
  confirmed: boolean,
): MotorProviderProductPublicationDraft["identity"] {
  const title = providerProduct.title?.trim() ?? "";
  const providerImageUrl = safeProviderImageUrl(providerProduct.imageUrl);

  return {
    brand: hasOwn(overrides, "brand")
      ? identityOverrideField(normalizeRequiredText(overrides.brand, "brand"), confirmed)
      : missingField(),
    model: hasOwn(overrides, "model")
      ? identityOverrideField(normalizeRequiredText(overrides.model, "model"), confirmed)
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
      ? identityOverrideField(normalizeSlug(overrides.slug), confirmed)
      : missingField(),
    description: hasOwn(overrides, "description")
      ? identityOverrideField(normalizeNullableText(overrides.description, "description"), confirmed)
      : missingField(),
    imageUrl: hasOwn(overrides, "imageUrl")
      ? identityOverrideField(normalizeHttpUrl(overrides.imageUrl, "imageUrl"), confirmed)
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

function buildExtractedSpecificationField<T>(
  extracted: ExtractedSpecValue<T> | undefined,
): DraftField<T> {
  return extracted ? extractedField(extracted) : missingField();
}

function buildSpecifications(
  extraction: PrepareMotorPublicationDraftInput["extraction"],
  overrides: MotorPublicationDraftOverrides | undefined,
): MotorProviderProductPublicationDraft["specifications"] {
  const specificationOverrides = overrides?.specifications;

  const specifications: MotorProviderProductPublicationDraft["specifications"] = {
    // The extractor names this 4-digit motor size component as diameter; the
    // existing public catalog schema stores it as stator_width_mm.
    stator_width_mm: hasOwn(specificationOverrides, "stator_width_mm")
      ? humanField(
          validateMotorSpecificationOverride(
            "stator_width_mm",
            specificationOverrides.stator_width_mm,
          ),
        )
      : buildExtractedSpecificationField(extraction?.specifications.statorDiameterMm),
    stator_height_mm: hasOwn(specificationOverrides, "stator_height_mm")
      ? humanField(
          validateMotorSpecificationOverride(
            "stator_height_mm",
            specificationOverrides.stator_height_mm,
          ),
        )
      : buildExtractedSpecificationField(extraction?.specifications.statorHeightMm),
    kv: hasOwn(specificationOverrides, "kv")
      ? humanField(
          validateMotorSpecificationOverride(
            "kv",
            specificationOverrides.kv,
          ),
        )
      : buildExtractedSpecificationField(extraction?.specifications.kv),
    mount_pattern_mm: hasOwn(specificationOverrides, "mount_pattern_mm")
      ? humanField(
          validateMotorSpecificationOverride(
            "mount_pattern_mm",
            specificationOverrides.mount_pattern_mm,
          ),
        )
      : buildExtractedSpecificationField(extraction?.specifications.mountPatternMm),
    propeller_mount_type: hasOwn(specificationOverrides, "propeller_mount_type")
      ? humanField(
          validateMotorSpecificationOverride(
            "propeller_mount_type",
            specificationOverrides.propeller_mount_type,
          ),
        )
      : buildExtractedSpecificationField(extraction?.specifications.propellerMountType),
    shaft_diameter_mm: hasOwn(specificationOverrides, "shaft_diameter_mm")
      ? humanField(
          validateMotorSpecificationOverride(
            "shaft_diameter_mm",
            specificationOverrides.shaft_diameter_mm,
          ),
        )
      : buildExtractedSpecificationField(extraction?.specifications.shaftDiameterMm),
    motor_weight_grams: hasOwn(specificationOverrides, "motor_weight_grams")
      ? humanField(
          validateMotorSpecificationOverride(
            "motor_weight_grams",
            specificationOverrides.motor_weight_grams,
          ),
        )
      : buildExtractedSpecificationField(extraction?.specifications.motorWeightGrams),
    min_battery_cells: hasOwn(specificationOverrides, "min_battery_cells")
      ? humanField(
          validateMotorSpecificationOverride(
            "min_battery_cells",
            specificationOverrides.min_battery_cells,
          ),
        )
      : buildExtractedSpecificationField(extraction?.specifications.inputCellMin),
    max_battery_cells: hasOwn(specificationOverrides, "max_battery_cells")
      ? humanField(
          validateMotorSpecificationOverride(
            "max_battery_cells",
            specificationOverrides.max_battery_cells,
          ),
        )
      : buildExtractedSpecificationField(extraction?.specifications.inputCellMax),
  };

  validateMotorBatteryCellRangeOverrides(specificationOverrides);

  return specifications;
}

function collectReadiness(
  identity: MotorProviderProductPublicationDraft["identity"],
  specifications: MotorProviderProductPublicationDraft["specifications"],
) {
  const missingFields: string[] = [];
  const fieldsRequiringHumanConfirmation: string[] = [];
  const lowConfidenceFields: string[] = [];
  const variantSensitiveFields: string[] = [];

  for (const fieldName of MOTOR_REQUIRED_IDENTITY_FIELDS) {
    const field = identity[fieldName];

    if (field.status === "missing") {
      missingFields.push(`identity.${fieldName}`);
    } else if (
      field.status === "suggested" &&
      field.requiresHumanConfirmation
    ) {
      fieldsRequiringHumanConfirmation.push(`identity.${fieldName}`);
    }
  }

  for (const fieldName of MOTOR_SPECIFICATION_FIELDS) {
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

export function validateReadyMotorDraftSpecifications(
  draft: MotorProviderProductPublicationDraft,
): MotorSpecifications {
  const candidate: Partial<MotorSpecifications> = {};

  for (const fieldName of MOTOR_SPECIFICATION_FIELDS) {
    const field = draft.specifications[fieldName];

    if (field.status !== "confirmed") {
      throw new ProviderPublicationDraftError(
        "invalid-input",
        "Ready motor draft specifications require confirmed values.",
      );
    }

    candidate[fieldName] = field.value as never;
  }

  const parsed = MotorSpecificationsSchema.safeParse(candidate);

  if (!parsed.success) {
    throw new ProviderPublicationDraftError(
      "invalid-input",
      "Ready motor draft specifications do not satisfy the catalog schema.",
    );
  }

  return parsed.data;
}

export function prepareMotorPublicationDraft(
  input: PrepareMotorPublicationDraftInput,
): MotorProviderProductPublicationDraft {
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

  if (input.providerProduct.reviewedCategory !== "motor") {
    throw new ProviderPublicationDraftError(
      "unsupported-category",
      "Only motor publication drafts are supported.",
    );
  }

  if (input.extraction) {
    if (input.extraction.category !== "motor") {
      throw new ProviderPublicationDraftError(
        "unsupported-category",
        "Motor drafts require motor spec extraction.",
      );
    }

    if (input.extraction.extractorVersion !== FPV_PRODUCT_SPEC_EXTRACTOR_VERSION) {
      throw new ProviderPublicationDraftError(
        "unsupported-version",
        "Unsupported spec extraction version.",
      );
    }
  }

  const identity = buildIdentity(
    input.providerProduct,
    input.overrides,
    input.confirmations?.identity ?? false,
  );
  const specifications = buildSpecifications(input.extraction, input.overrides);
  const readiness = collectReadiness(identity, specifications);
  const draft: MotorProviderProductPublicationDraft = {
    providerProductId,
    category: "motor",
    reviewedCategory: "motor",
    identity,
    specifications,
    price: {
      priceCents: null,
      source: "market-offer-not-global-price",
    },
    readiness,
  };

  if (draft.readiness.status === "ready-for-publication-validation") {
    validateReadyMotorDraftSpecifications(draft);
  }

  return draft;
}
