import type { BuilderComponentRouteSlug } from "../../features/builder/builder-component-routes";
import {
  FlightControllerSpecificationsSchema,
  type FlightControllerSpecifications,
} from "../../features/catalog/flight-controller-specifications";
import type {
  FpvProductCategory,
  ProductClassificationConfidence,
} from "../product-classification/fpv-product-classifier";
import { FPV_PRODUCT_SPEC_EXTRACTOR_VERSION } from "../product-spec-extraction/product-spec-extractor";
import type {
  ExtractedSpecValue,
  FlightControllerSpecs,
  MountingPatternMm,
} from "../product-spec-extraction/product-spec-types";
import type { ProviderProductReviewStatus } from "../product-ingestion/product-ingestion-types";
import { ProviderPublicationDraftError } from "./provider-publication-draft-errors";
import type { DraftField, HumanDraftField } from "./provider-publication-draft-types";

const FLIGHT_CONTROLLER_REQUIRED_IDENTITY_FIELDS = [
  "brand",
  "model",
  "slug",
] as const;
const FLIGHT_CONTROLLER_OVERRIDE_FIELDS = [
  "brand",
  "model",
  "slug",
  "description",
  "imageUrl",
  "specifications",
] as const;
export const FLIGHT_CONTROLLER_SPECIFICATION_FIELDS = [
  "controller_type",
  "mcu",
  "gyro",
  "uart_count",
  "motor_output_count",
  "min_battery_cells",
  "max_battery_cells",
  "mount_pattern_mm",
  "firmware",
  "has_osd",
  "blackbox_storage_mb",
  "has_barometer",
  "fc_weight_grams",
  "battery_connector",
] as const;

type FlightControllerSpecificationField =
  (typeof FLIGHT_CONTROLLER_SPECIFICATION_FIELDS)[number];

export type FlightControllerPublicationSpecificationOverrides =
  Partial<FlightControllerSpecifications>;

export type FlightControllerPublicationDraftOverrides = {
  brand?: string;
  model?: string;
  slug?: string;
  description?: string | null;
  imageUrl?: string | null;
  specifications?: FlightControllerPublicationSpecificationOverrides;
};

export type PrepareFlightControllerPublicationDraftInput = {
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
    specifications: FlightControllerSpecs;
  } | null;
  overrides?: FlightControllerPublicationDraftOverrides;
};

export type FlightControllerProviderProductPublicationDraft = {
  providerProductId: string;
  category: "flight-controller";
  reviewedCategory: "flight-controller";
  identity: {
    brand: DraftField<string>;
    model: DraftField<string>;
    slug: DraftField<string>;
    description: DraftField<string | null>;
    imageUrl: DraftField<string | null>;
  };
  specifications: {
    controller_type: DraftField<string>;
    mcu: DraftField<string>;
    gyro: DraftField<string>;
    uart_count: DraftField<number | null>;
    motor_output_count: DraftField<number>;
    min_battery_cells: DraftField<number>;
    max_battery_cells: DraftField<number>;
    mount_pattern_mm: DraftField<string>;
    firmware: DraftField<string>;
    has_osd: DraftField<boolean>;
    blackbox_storage_mb: DraftField<number | null>;
    has_barometer: DraftField<boolean>;
    fc_weight_grams: DraftField<number>;
    battery_connector: DraftField<string | null>;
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
  if (typeof value !== "string" || !value.trim()) {
    throw new ProviderPublicationDraftError(
      "invalid-input",
      `${fieldName} must be a non-empty string.`,
    );
  }
  return value.trim();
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

function validateOverrideKeys(
  overrides: FlightControllerPublicationDraftOverrides | undefined,
) {
  if (!overrides) return;

  const allowedOverrideFields = new Set<string>(
    FLIGHT_CONTROLLER_OVERRIDE_FIELDS,
  );
  if (Object.keys(overrides).some((key) => !allowedOverrideFields.has(key))) {
    throw new ProviderPublicationDraftError(
      "invalid-input",
      "Flight controller publication draft overrides contain an unsupported field.",
    );
  }

  if (!overrides.specifications) return;
  const allowedSpecificationFields = new Set<string>(
    FLIGHT_CONTROLLER_SPECIFICATION_FIELDS,
  );
  if (
    Object.keys(overrides.specifications).some(
      (key) => !allowedSpecificationFields.has(key),
    )
  ) {
    throw new ProviderPublicationDraftError(
      "invalid-input",
      "Flight controller specification overrides contain an unsupported field.",
    );
  }
}

function validateSpecificationOverride<
  TField extends FlightControllerSpecificationField,
>(
  field: TField,
  value: unknown,
): FlightControllerSpecifications[TField] {
  const parsed = FlightControllerSpecificationsSchema.shape[field].safeParse(value);
  if (!parsed.success) {
    throw new ProviderPublicationDraftError(
      "invalid-input",
      `${field} does not satisfy the flight controller catalog specification schema.`,
    );
  }
  return parsed.data as FlightControllerSpecifications[TField];
}

function validateRelatedOverrides(
  overrides: FlightControllerPublicationSpecificationOverrides | undefined,
) {
  if (
    hasOwn(overrides, "min_battery_cells") &&
    hasOwn(overrides, "max_battery_cells")
  ) {
    const minimum = validateSpecificationOverride(
      "min_battery_cells",
      overrides.min_battery_cells,
    );
    const maximum = validateSpecificationOverride(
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
  providerProduct: PrepareFlightControllerPublicationDraftInput["providerProduct"],
  overrides: FlightControllerPublicationDraftOverrides | undefined,
): FlightControllerProviderProductPublicationDraft["identity"] {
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

function extractedCanonicalField<
  TField extends FlightControllerSpecificationField,
>(
  field: TField,
  extracted: ExtractedSpecValue<FlightControllerSpecifications[TField]> | undefined,
): DraftField<FlightControllerSpecifications[TField]> {
  if (!extracted) return missingField();
  const parsed = FlightControllerSpecificationsSchema.shape[field].safeParse(
    extracted.value,
  );
  return parsed.success
    ? extractedField({
        ...extracted,
        value: parsed.data as FlightControllerSpecifications[TField],
      })
    : missingField();
}

function mountingPatternValue(value: MountingPatternMm) {
  return `${value.widthMm}x${value.heightMm}`;
}

function extractedMountingPattern(
  extracted: ExtractedSpecValue<MountingPatternMm> | undefined,
): ExtractedSpecValue<string> | undefined {
  if (!extracted) return undefined;
  return { ...extracted, value: mountingPatternValue(extracted.value) };
}

function overrideOrExtracted<
  TField extends FlightControllerSpecificationField,
>(
  field: TField,
  overrides: FlightControllerPublicationSpecificationOverrides | undefined,
  extracted: ExtractedSpecValue<FlightControllerSpecifications[TField]> | undefined,
): DraftField<FlightControllerSpecifications[TField]> {
  return hasOwn(overrides, field)
    ? humanField(validateSpecificationOverride(field, overrides[field]))
    : extractedCanonicalField(field, extracted);
}

function buildSpecifications(
  extraction: PrepareFlightControllerPublicationDraftInput["extraction"],
  overrides: FlightControllerPublicationDraftOverrides | undefined,
): FlightControllerProviderProductPublicationDraft["specifications"] {
  const specificationOverrides = overrides?.specifications;
  const extracted = extraction?.specifications;
  validateRelatedOverrides(specificationOverrides);

  return {
    controller_type: overrideOrExtracted(
      "controller_type",
      specificationOverrides,
      extracted?.controllerType,
    ),
    mcu: overrideOrExtracted(
      "mcu",
      specificationOverrides,
      extracted?.mcuText ?? extracted?.mcu,
    ),
    gyro: overrideOrExtracted(
      "gyro",
      specificationOverrides,
      extracted?.gyroText ?? extracted?.gyro,
    ),
    uart_count: overrideOrExtracted(
      "uart_count",
      specificationOverrides,
      extracted?.uartCount,
    ),
    motor_output_count: overrideOrExtracted(
      "motor_output_count",
      specificationOverrides,
      extracted?.motorOutputCount,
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
    mount_pattern_mm: overrideOrExtracted(
      "mount_pattern_mm",
      specificationOverrides,
      extracted?.mountPatternMmText ??
        extractedMountingPattern(extracted?.mountingPatternMm),
    ),
    firmware: overrideOrExtracted(
      "firmware",
      specificationOverrides,
      extracted?.firmware,
    ),
    has_osd: overrideOrExtracted(
      "has_osd",
      specificationOverrides,
      extracted?.hasOsd,
    ),
    blackbox_storage_mb: overrideOrExtracted(
      "blackbox_storage_mb",
      specificationOverrides,
      extracted?.blackboxStorageMb,
    ),
    has_barometer: overrideOrExtracted(
      "has_barometer",
      specificationOverrides,
      extracted?.hasBarometer,
    ),
    fc_weight_grams: overrideOrExtracted(
      "fc_weight_grams",
      specificationOverrides,
      extracted?.fcWeightGrams,
    ),
    // Human-only (no extraction produces it): null — a FC powered by its ESC
    // — unless the reviewer sets the plug of a whoop AIO. Never blocking.
    battery_connector: humanField(
      hasOwn(specificationOverrides, "battery_connector")
        ? (specificationOverrides.battery_connector ?? null)
        : null,
    ),
  };
}

function collectReadiness(
  identity: FlightControllerProviderProductPublicationDraft["identity"],
  specifications: FlightControllerProviderProductPublicationDraft["specifications"],
) {
  const missingFields: string[] = [];
  const fieldsRequiringHumanConfirmation: string[] = [];
  const lowConfidenceFields: string[] = [];
  const variantSensitiveFields: string[] = [];

  for (const fieldName of FLIGHT_CONTROLLER_REQUIRED_IDENTITY_FIELDS) {
    const field = identity[fieldName];
    if (field.status === "missing") {
      missingFields.push(`identity.${fieldName}`);
    } else if (field.status === "suggested" && field.requiresHumanConfirmation) {
      fieldsRequiringHumanConfirmation.push(`identity.${fieldName}`);
    }
  }

  for (const fieldName of FLIGHT_CONTROLLER_SPECIFICATION_FIELDS) {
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

export function validateReadyFlightControllerDraftSpecifications(
  draft: FlightControllerProviderProductPublicationDraft,
): FlightControllerSpecifications {
  const candidate: Partial<FlightControllerSpecifications> = {};
  for (const fieldName of FLIGHT_CONTROLLER_SPECIFICATION_FIELDS) {
    const field = draft.specifications[fieldName];
    if (field.status !== "confirmed") {
      throw new ProviderPublicationDraftError(
        "invalid-input",
        "Ready flight controller draft specifications require confirmed values.",
      );
    }
    candidate[fieldName] = field.value as never;
  }

  const parsed = FlightControllerSpecificationsSchema.safeParse(candidate);
  if (!parsed.success) {
    throw new ProviderPublicationDraftError(
      "invalid-input",
      "Ready flight controller draft specifications do not satisfy the catalog schema.",
    );
  }
  return parsed.data;
}

export function prepareFlightControllerPublicationDraft(
  input: PrepareFlightControllerPublicationDraftInput,
): FlightControllerProviderProductPublicationDraft {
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
  if (input.providerProduct.reviewedCategory !== "flight-controller") {
    throw new ProviderPublicationDraftError(
      "unsupported-category",
      "Only flight controller publication drafts are supported.",
    );
  }
  if (input.extraction) {
    if (input.extraction.category !== "flight-controller") {
      throw new ProviderPublicationDraftError(
        "unsupported-category",
        "Flight controller drafts require flight controller spec extraction.",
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
  const draft: FlightControllerProviderProductPublicationDraft = {
    providerProductId,
    category: "flight-controller",
    reviewedCategory: "flight-controller",
    identity,
    specifications,
    price: {
      priceCents: null,
      source: "market-offer-not-global-price",
    },
    readiness: collectReadiness(identity, specifications),
  };

  if (draft.readiness.status === "ready-for-publication-validation") {
    validateReadyFlightControllerDraftSpecifications(draft);
  }
  return draft;
}
