import {
  PropellerSpecificationsSchema,
  type PropellerSpecifications,
} from "../../features/catalog/propeller-specifications";
import { FPV_PRODUCT_SPEC_EXTRACTOR_VERSION } from "../product-spec-extraction/product-spec-extractor";
import type { ExtractedSpecValue } from "../product-spec-extraction/product-spec-types";
import { ProviderPublicationDraftError } from "./provider-publication-draft-errors";
import type {
  DraftField,
  HumanDraftField,
  PreparePropellerPublicationDraftInput,
  PropellerProviderProductPublicationDraft,
  PropellerPublicationDraftOverrides,
} from "./provider-publication-draft-types";

const PROPELLER_REQUIRED_IDENTITY_FIELDS = [
  "brand",
  "model",
  "slug",
] as const;

const PROPELLER_SPECIFICATION_FIELDS = [
  "diameter_inches",
  "pitch_inches",
  "blade_count",
  "shaft_hole_mm",
  "hub_thickness_mm",
  "propeller_weight_grams",
  "material",
  "mount_type",
] as const;

const PROPELLER_VALIDATION_BASELINE = {
  diameter_inches: 1,
  pitch_inches: 1,
  blade_count: 1,
  shaft_hole_mm: 1,
  hub_thickness_mm: 1,
  propeller_weight_grams: 1,
  material: "plastic",
  mount_type: "t-mount",
} as const satisfies PropellerSpecifications;

type PropellerSpecificationField = (typeof PROPELLER_SPECIFICATION_FIELDS)[number];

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

function normalizeNullableText(value: string | null) {
  if (value === null) {
    return null;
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

function normalizeHttpUrl(value: string | null, fieldName: string) {
  if (value === null) {
    return null;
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

function validatePropellerSpecificationOverride<
  TField extends PropellerSpecificationField,
>(
  field: TField,
  value: unknown,
): PropellerSpecifications[TField] {
  const parsed = PropellerSpecificationsSchema.safeParse({
    ...PROPELLER_VALIDATION_BASELINE,
    [field]: value,
  });

  if (!parsed.success) {
    throw new ProviderPublicationDraftError(
      "invalid-input",
      `${field} does not satisfy the propeller catalog specification schema.`,
    );
  }

  return parsed.data[field];
}

function extractedField<T>(
  value: ExtractedSpecValue<T>,
): DraftField<T> {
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
  providerProduct: PreparePropellerPublicationDraftInput["providerProduct"],
  overrides: PropellerPublicationDraftOverrides | undefined,
): PropellerProviderProductPublicationDraft["identity"] {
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
      ? humanField(normalizeNullableText(overrides.description as string | null))
      : missingField(),
    imageUrl: hasOwn(overrides, "imageUrl")
      ? humanField(normalizeHttpUrl(overrides.imageUrl as string | null, "imageUrl"))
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
  extraction: PreparePropellerPublicationDraftInput["extraction"],
  overrides: PropellerPublicationDraftOverrides | undefined,
): PropellerProviderProductPublicationDraft["specifications"] {
  const specificationOverrides = overrides?.specifications;

  return {
    diameter_inches: hasOwn(specificationOverrides, "diameter_inches")
      ? humanField(
          validatePropellerSpecificationOverride(
            "diameter_inches",
            specificationOverrides.diameter_inches,
          ),
        )
      : buildExtractedSpecificationField(extraction?.specifications.diameterIn),
    pitch_inches: hasOwn(specificationOverrides, "pitch_inches")
      ? humanField(
          validatePropellerSpecificationOverride(
            "pitch_inches",
            specificationOverrides.pitch_inches,
          ),
        )
      : buildExtractedSpecificationField(extraction?.specifications.pitchIn),
    blade_count: hasOwn(specificationOverrides, "blade_count")
      ? humanField(
          validatePropellerSpecificationOverride(
            "blade_count",
            specificationOverrides.blade_count,
          ),
        )
      : buildExtractedSpecificationField(extraction?.specifications.bladeCount),
    shaft_hole_mm: hasOwn(specificationOverrides, "shaft_hole_mm")
      ? humanField(
          validatePropellerSpecificationOverride(
            "shaft_hole_mm",
            specificationOverrides.shaft_hole_mm,
          ),
        )
      : buildExtractedSpecificationField(extraction?.specifications.shaftHoleMm),
    hub_thickness_mm: hasOwn(specificationOverrides, "hub_thickness_mm")
      ? humanField(
          validatePropellerSpecificationOverride(
            "hub_thickness_mm",
            specificationOverrides.hub_thickness_mm,
          ),
        )
      : buildExtractedSpecificationField(extraction?.specifications.hubThicknessMm),
    propeller_weight_grams: hasOwn(specificationOverrides, "propeller_weight_grams")
      ? humanField(
          validatePropellerSpecificationOverride(
            "propeller_weight_grams",
            specificationOverrides.propeller_weight_grams,
          ),
        )
      : buildExtractedSpecificationField(
          extraction?.specifications.propellerWeightGrams,
        ),
    material: hasOwn(specificationOverrides, "material")
      ? humanField(
          validatePropellerSpecificationOverride(
            "material",
            specificationOverrides.material,
          ),
        )
      : extraction?.specifications.material
        ? extractedField(extraction.specifications.material)
        : missingField(),
    mount_type: hasOwn(specificationOverrides, "mount_type")
      ? humanField(
          validatePropellerSpecificationOverride(
            "mount_type",
            specificationOverrides.mount_type,
          ),
        )
      : extraction?.specifications.mountType
        ? extractedField(extraction.specifications.mountType)
        : missingField(),
  };
}

function collectReadiness(
  identity: PropellerProviderProductPublicationDraft["identity"],
  specifications: PropellerProviderProductPublicationDraft["specifications"],
) {
  const missingFields: string[] = [];
  const fieldsRequiringHumanConfirmation: string[] = [];
  const lowConfidenceFields: string[] = [];
  const variantSensitiveFields: string[] = [];

  for (const fieldName of PROPELLER_REQUIRED_IDENTITY_FIELDS) {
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

  for (const fieldName of PROPELLER_SPECIFICATION_FIELDS) {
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

export function validateReadyPropellerDraftSpecifications(
  draft: PropellerProviderProductPublicationDraft,
): PropellerSpecifications {
  const candidate: Partial<PropellerSpecifications> = {};

  for (const fieldName of PROPELLER_SPECIFICATION_FIELDS) {
    const field = draft.specifications[fieldName];

    if (field.status !== "confirmed") {
      throw new ProviderPublicationDraftError(
        "invalid-input",
        "Ready propeller draft specifications require confirmed values.",
      );
    }

    candidate[fieldName] = field.value as never;
  }

  const parsed = PropellerSpecificationsSchema.safeParse(candidate);

  if (!parsed.success) {
    throw new ProviderPublicationDraftError(
      "invalid-input",
      "Ready propeller draft specifications do not satisfy the catalog schema.",
    );
  }

  return parsed.data;
}

export function preparePropellerPublicationDraft(
  input: PreparePropellerPublicationDraftInput,
): PropellerProviderProductPublicationDraft {
  const providerProductId = input.providerProduct.id.trim();

  if (!providerProductId) {
    throw new ProviderPublicationDraftError(
      "invalid-input",
      "providerProduct.id is required.",
    );
  }

  if (input.providerProduct.reviewStatus !== "approved") {
    throw new ProviderPublicationDraftError(
      "invalid-input",
      "Only approved provider products can be prepared for publication.",
    );
  }

  if (input.providerProduct.reviewedCategory !== "propeller") {
    throw new ProviderPublicationDraftError(
      "unsupported-category",
      "Only propeller publication drafts are supported.",
    );
  }

  if (input.extraction) {
    if (input.extraction.category !== "propeller") {
      throw new ProviderPublicationDraftError(
        "unsupported-category",
        "Propeller drafts require propeller spec extraction.",
      );
    }

    if (input.extraction.extractorVersion !== FPV_PRODUCT_SPEC_EXTRACTOR_VERSION) {
      throw new ProviderPublicationDraftError(
        "unsupported-version",
        "Unsupported spec extraction version.",
      );
    }
  }

  const identity = buildIdentity(input.providerProduct, input.overrides);
  const specifications = buildSpecifications(input.extraction, input.overrides);
  const readiness = collectReadiness(identity, specifications);
  const draft: PropellerProviderProductPublicationDraft = {
    providerProductId,
    reviewedCategory: "propeller",
    identity,
    specifications,
    price: {
      priceCents: null,
      source: "market-offer-not-global-price",
    },
    readiness,
  };

  if (draft.readiness.status === "ready-for-publication-validation") {
    validateReadyPropellerDraftSpecifications(draft);
  }

  return draft;
}
