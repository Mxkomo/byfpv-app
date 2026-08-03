import type { BuilderComponentRouteSlug } from "../../features/builder/builder-component-routes";
import {
  BatterySpecificationsSchema,
  type BatterySpecifications,
} from "../../features/catalog/battery-specifications";
import type {
  FpvProductCategory,
  ProductClassificationConfidence,
} from "../product-classification/fpv-product-classifier";
import { FPV_PRODUCT_SPEC_EXTRACTOR_VERSION } from "../product-spec-extraction/product-spec-extractor";
import type {
  BatterySpecs,
  ExtractedSpecValue,
} from "../product-spec-extraction/product-spec-types";
import type { ProviderProductReviewStatus } from "../product-ingestion/product-ingestion-types";
import { ProviderPublicationDraftError } from "./provider-publication-draft-errors";
import type { DraftField, HumanDraftField } from "./provider-publication-draft-types";

const BATTERY_REQUIRED_IDENTITY_FIELDS = ["brand", "model", "slug"] as const;
const BATTERY_OVERRIDE_FIELDS = [
  "brand",
  "model",
  "slug",
  "description",
  "imageUrl",
  "specifications",
] as const;
const BATTERY_SPECIFICATION_FIELDS = [
  "chemistry",
  "cell_count",
  "capacity_mah",
  "continuous_discharge_c",
  "burst_discharge_c",
  "connector_type",
  "battery_weight_grams",
] as const;

type BatterySpecificationField = (typeof BATTERY_SPECIFICATION_FIELDS)[number];
type ExtractedBatteryNumericSpecificationField = Exclude<
  BatterySpecificationField,
  | "chemistry"
  | "connector_type"
  | "continuous_discharge_c"
  | "burst_discharge_c"
>;

export type BatteryPublicationSpecificationOverrides =
  Partial<BatterySpecifications>;

export type BatteryPublicationDraftOverrides = {
  brand?: string;
  model?: string;
  slug?: string;
  description?: string | null;
  imageUrl?: string | null;
  specifications?: BatteryPublicationSpecificationOverrides;
};

export type PrepareBatteryPublicationDraftInput = {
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
    specifications: BatterySpecs;
  } | null;
  overrides?: BatteryPublicationDraftOverrides;
};

export type BatteryProviderProductPublicationDraft = {
  providerProductId: string;
  category: "battery";
  reviewedCategory: "battery";
  identity: {
    brand: DraftField<string>;
    model: DraftField<string>;
    slug: DraftField<string>;
    description: DraftField<string | null>;
    imageUrl: DraftField<string | null>;
  };
  specifications: {
    chemistry: DraftField<string>;
    cell_count: DraftField<number>;
    capacity_mah: DraftField<number>;
    // Nullable : aucun vendeur observé ne distingue de façon fiable le
    // régime continu du régime de pointe. "confirmed" + value: null
    // représente un choix humain explicite ("non communiqué"), distinct de
    // "missing" qui bloque encore la publication. Voir
    // docs/battery-import-blocked-missing-specs.md.
    continuous_discharge_c: DraftField<number | null>;
    burst_discharge_c: DraftField<number | null>;
    connector_type: DraftField<string>;
    battery_weight_grams: DraftField<number>;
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

function validateOverrideKeys(
  overrides: BatteryPublicationDraftOverrides | undefined,
) {
  if (!overrides) {
    return;
  }

  const allowedOverrideFields = new Set<string>(BATTERY_OVERRIDE_FIELDS);

  if (Object.keys(overrides).some((key) => !allowedOverrideFields.has(key))) {
    throw new ProviderPublicationDraftError(
      "invalid-input",
      "Battery publication draft overrides contain an unsupported field.",
    );
  }

  if (!overrides.specifications) {
    return;
  }

  const allowedSpecificationFields = new Set<string>(
    BATTERY_SPECIFICATION_FIELDS,
  );

  if (
    Object.keys(overrides.specifications).some(
      (key) => !allowedSpecificationFields.has(key),
    )
  ) {
    throw new ProviderPublicationDraftError(
      "invalid-input",
      "Battery specification overrides contain an unsupported field.",
    );
  }
}

function validateBatterySpecificationOverride<
  TField extends BatterySpecificationField,
>(
  field: TField,
  value: unknown,
): BatterySpecifications[TField] {
  const parsed = BatterySpecificationsSchema.shape[field].safeParse(value);

  if (!parsed.success) {
    throw new ProviderPublicationDraftError(
      "invalid-input",
      `${field} does not satisfy the battery catalog specification schema.`,
    );
  }

  return parsed.data as BatterySpecifications[TField];
}

function validateBatteryDischargeRateOverrides(
  overrides: BatteryPublicationSpecificationOverrides | undefined,
) {
  if (
    !hasOwn(overrides, "continuous_discharge_c") ||
    !hasOwn(overrides, "burst_discharge_c")
  ) {
    return;
  }

  const continuousDischargeRate = validateBatterySpecificationOverride(
    "continuous_discharge_c",
    overrides.continuous_discharge_c,
  );
  const burstDischargeRate = validateBatterySpecificationOverride(
    "burst_discharge_c",
    overrides.burst_discharge_c,
  );

  if (
    continuousDischargeRate !== null &&
    burstDischargeRate !== null &&
    burstDischargeRate < continuousDischargeRate
  ) {
    throw new ProviderPublicationDraftError(
      "invalid-input",
      "burst_discharge_c must be greater than or equal to continuous_discharge_c.",
    );
  }
}

function normalizeExtractedChemistry(value: "lipo" | "lihv") {
  return value === "lipo" ? "LiPo" : "LiHV";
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
  providerProduct: PrepareBatteryPublicationDraftInput["providerProduct"],
  overrides: BatteryPublicationDraftOverrides | undefined,
): BatteryProviderProductPublicationDraft["identity"] {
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

function buildExtractedNumberField(
  field: ExtractedBatteryNumericSpecificationField,
  extracted: ExtractedSpecValue<number> | undefined,
): DraftField<number> {
  if (!extracted) {
    return missingField();
  }

  const parsed = BatterySpecificationsSchema.shape[field].safeParse(extracted.value);

  return parsed.success
    ? extractedField({ ...extracted, value: parsed.data })
    : missingField();
}

function buildExtractedChemistryField(
  extracted: ExtractedSpecValue<"lipo" | "lihv"> | undefined,
) {
  if (!extracted) {
    return missingField();
  }

  const normalized = normalizeExtractedChemistry(extracted.value);
  const parsed = BatterySpecificationsSchema.shape.chemistry.safeParse(normalized);

  return parsed.success
    ? extractedField({ ...extracted, value: parsed.data })
    : missingField();
}

function buildSpecifications(
  extraction: PrepareBatteryPublicationDraftInput["extraction"],
  overrides: BatteryPublicationDraftOverrides | undefined,
): BatteryProviderProductPublicationDraft["specifications"] {
  const specificationOverrides = overrides?.specifications;
  validateBatteryDischargeRateOverrides(specificationOverrides);

  return {
    chemistry: hasOwn(specificationOverrides, "chemistry")
      ? humanField(
          validateBatterySpecificationOverride(
            "chemistry",
            specificationOverrides.chemistry,
          ),
        )
      : extraction?.specifications.chemistryText
        ? extractedField(extraction.specifications.chemistryText)
        : buildExtractedChemistryField(extraction?.specifications.chemistry),
    cell_count: hasOwn(specificationOverrides, "cell_count")
      ? humanField(
          validateBatterySpecificationOverride(
            "cell_count",
            specificationOverrides.cell_count,
          ),
        )
      : buildExtractedNumberField(
          "cell_count",
          extraction?.specifications.cellCount,
        ),
    capacity_mah: hasOwn(specificationOverrides, "capacity_mah")
      ? humanField(
          validateBatterySpecificationOverride(
            "capacity_mah",
            specificationOverrides.capacity_mah,
          ),
        )
      : buildExtractedNumberField(
          "capacity_mah",
          extraction?.specifications.capacityMah,
        ),
    // Jamais peuplés par l'extraction automatique (aucun vendeur ne
    // distingue régime continu et régime de pointe) : soit le reviewer
    // confirme explicitement une valeur (ou null, "non communiqué"), soit
    // le champ reste "missing".
    continuous_discharge_c: hasOwn(
      specificationOverrides,
      "continuous_discharge_c",
    )
      ? humanField(
          validateBatterySpecificationOverride(
            "continuous_discharge_c",
            specificationOverrides.continuous_discharge_c,
          ),
        )
      : missingField(),
    burst_discharge_c: hasOwn(specificationOverrides, "burst_discharge_c")
      ? humanField(
          validateBatterySpecificationOverride(
            "burst_discharge_c",
            specificationOverrides.burst_discharge_c,
          ),
        )
      : missingField(),
    connector_type: hasOwn(specificationOverrides, "connector_type")
      ? humanField(
          validateBatterySpecificationOverride(
            "connector_type",
            specificationOverrides.connector_type,
          ),
        )
      : extraction?.specifications.connectorType
        ? extractedField(extraction.specifications.connectorType)
        : missingField(),
    battery_weight_grams: hasOwn(
      specificationOverrides,
      "battery_weight_grams",
    )
      ? humanField(
          validateBatterySpecificationOverride(
            "battery_weight_grams",
            specificationOverrides.battery_weight_grams,
          ),
        )
      : buildExtractedNumberField(
          "battery_weight_grams",
          extraction?.specifications.batteryWeightGrams,
        ),
  };
}

function collectReadiness(
  identity: BatteryProviderProductPublicationDraft["identity"],
  specifications: BatteryProviderProductPublicationDraft["specifications"],
) {
  const missingFields: string[] = [];
  const fieldsRequiringHumanConfirmation: string[] = [];
  const lowConfidenceFields: string[] = [];
  const variantSensitiveFields: string[] = [];

  for (const fieldName of BATTERY_REQUIRED_IDENTITY_FIELDS) {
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

  for (const fieldName of BATTERY_SPECIFICATION_FIELDS) {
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

export function validateReadyBatteryDraftSpecifications(
  draft: BatteryProviderProductPublicationDraft,
): BatterySpecifications {
  const candidate: Partial<BatterySpecifications> = {};

  for (const fieldName of BATTERY_SPECIFICATION_FIELDS) {
    const field = draft.specifications[fieldName];

    if (field.status !== "confirmed") {
      throw new ProviderPublicationDraftError(
        "invalid-input",
        "Ready battery draft specifications require confirmed values.",
      );
    }

    candidate[fieldName] = field.value as never;
  }

  const parsed = BatterySpecificationsSchema.safeParse(candidate);

  if (!parsed.success) {
    throw new ProviderPublicationDraftError(
      "invalid-input",
      "Ready battery draft specifications do not satisfy the catalog schema.",
    );
  }

  return parsed.data;
}

export function prepareBatteryPublicationDraft(
  input: PrepareBatteryPublicationDraftInput,
): BatteryProviderProductPublicationDraft {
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

  if (input.providerProduct.reviewedCategory !== "battery") {
    throw new ProviderPublicationDraftError(
      "unsupported-category",
      "Only battery publication drafts are supported.",
    );
  }

  if (input.extraction) {
    if (input.extraction.category !== "battery") {
      throw new ProviderPublicationDraftError(
        "unsupported-category",
        "Battery drafts require battery spec extraction.",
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
  const draft: BatteryProviderProductPublicationDraft = {
    providerProductId,
    category: "battery",
    reviewedCategory: "battery",
    identity,
    specifications,
    price: {
      priceCents: null,
      source: "market-offer-not-global-price",
    },
    readiness,
  };

  if (draft.readiness.status === "ready-for-publication-validation") {
    validateReadyBatteryDraftSpecifications(draft);
  }

  return draft;
}
