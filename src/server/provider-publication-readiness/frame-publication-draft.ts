import {
  FrameSpecificationsSchema,
  type FrameSpecifications,
} from "../../features/catalog/frame-specifications";
import type { BuilderComponentRouteSlug } from "../../features/builder/builder-component-routes";
import { FPV_PRODUCT_SPEC_EXTRACTOR_VERSION } from "../product-spec-extraction/product-spec-extractor";
import type {
  ExtractedSpecValue,
  FrameSpecs,
} from "../product-spec-extraction/product-spec-types";
import type {
  FpvProductCategory,
  ProductClassificationConfidence,
} from "../product-classification/fpv-product-classifier";
import type { ProviderProductReviewStatus } from "../product-ingestion/product-ingestion-types";
import { ProviderPublicationDraftError } from "./provider-publication-draft-errors";
import type { DraftField, HumanDraftField } from "./provider-publication-draft-types";

const FRAME_REQUIRED_IDENTITY_FIELDS = ["brand", "model", "slug"] as const;
const FRAME_SPECIFICATION_FIELDS = [
  "wheelbase_mm",
  "max_prop_size_inches",
  "motor_mount_patterns_mm",
  "stack_mount_patterns_mm",
  "camera_widths_mm",
  "frame_weight_grams",
  "frame_format",
  "digital_vtx_mount_patterns_mm",
  "duct_diameter_mm",
  "frame_class",
] as const;

const FrameSpecificationOverridesSchema = FrameSpecificationsSchema.partial();

type FrameSpecificationField = (typeof FRAME_SPECIFICATION_FIELDS)[number];

export type FramePublicationReadinessStatus =
  | "incomplete"
  | "ready-for-publication-validation";

export type FramePublicationSpecificationOverrides = Partial<FrameSpecifications>;

export type FramePublicationDraftOverrides = {
  brand?: string;
  model?: string;
  slug?: string;
  description?: string | null;
  imageUrl?: string | null;
  specifications?: FramePublicationSpecificationOverrides;
};

export type PrepareFramePublicationDraftInput = {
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
    specifications: FrameSpecs;
  } | null;
  overrides?: FramePublicationDraftOverrides;
};

export type FrameProviderProductPublicationDraft = {
  providerProductId: string;
  category: "frame";
  reviewedCategory: "frame";
  identity: {
    brand: DraftField<string>;
    model: DraftField<string>;
    slug: DraftField<string>;
    description: DraftField<string | null>;
    imageUrl: DraftField<string | null>;
  };
  specifications: {
    wheelbase_mm: DraftField<number>;
    max_prop_size_inches: DraftField<number>;
    motor_mount_patterns_mm: DraftField<string[]>;
    stack_mount_patterns_mm: DraftField<string[]>;
    camera_widths_mm: DraftField<number[] | null>;
    frame_weight_grams: DraftField<number | null>;
    frame_format: DraftField<string | null>;
    digital_vtx_mount_patterns_mm: DraftField<string[] | null>;
    duct_diameter_mm: DraftField<number | null>;
    frame_class: DraftField<NonNullable<FrameSpecifications["frame_class"]> | null>;
  };
  price: {
    priceCents: null;
    source: "market-offer-not-global-price";
  };
  readiness: {
    status: FramePublicationReadinessStatus;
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

function validateFrameSpecificationOverride<
  TField extends FrameSpecificationField,
>(
  field: TField,
  value: unknown,
): FrameSpecifications[TField] {
  const parsed = FrameSpecificationsSchema.shape[field].safeParse(value);

  if (!parsed.success) {
    throw new ProviderPublicationDraftError(
      "invalid-input",
      `${field} does not satisfy the frame catalog specification schema.`,
    );
  }

  return parsed.data as FrameSpecifications[TField];
}

function validateFrameSpecificationOverrides(
  value: unknown,
): FramePublicationSpecificationOverrides {
  const parsed = FrameSpecificationOverridesSchema.safeParse(value);

  if (!parsed.success) {
    throw new ProviderPublicationDraftError(
      "invalid-input",
      "Frame specification overrides must satisfy the catalog schema.",
    );
  }

  return parsed.data;
}

function hasExactFrameSpecificationDraftKeys(value: unknown) {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }

  const actualKeys = Object.keys(value).sort();
  const expectedKeys = [...FRAME_SPECIFICATION_FIELDS].sort();

  return (
    actualKeys.length === expectedKeys.length &&
    actualKeys.every((key, index) => key === expectedKeys[index])
  );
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
  providerProduct: PrepareFramePublicationDraftInput["providerProduct"],
  overrides: FramePublicationDraftOverrides | undefined,
): FrameProviderProductPublicationDraft["identity"] {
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

function buildExtractedSpecificationField(
  field: Extract<FrameSpecificationField, "wheelbase_mm" | "max_prop_size_inches">,
  extracted: ExtractedSpecValue<number> | undefined,
) {
  if (!extracted) {
    return missingField();
  }

  const parsed = FrameSpecificationsSchema.shape[field].safeParse(extracted.value);

  return parsed.success
    ? extractedField({
        ...extracted,
        value: parsed.data,
      })
    : missingField();
}

function buildSpecifications(
  extraction: PrepareFramePublicationDraftInput["extraction"],
  overrides: FramePublicationDraftOverrides | undefined,
): FrameProviderProductPublicationDraft["specifications"] {
  const specificationOverrides =
    overrides?.specifications === undefined
      ? undefined
      : validateFrameSpecificationOverrides(overrides.specifications);

  return {
    wheelbase_mm: hasOwn(specificationOverrides, "wheelbase_mm")
      ? humanField(
          validateFrameSpecificationOverride(
            "wheelbase_mm",
            specificationOverrides.wheelbase_mm,
          ),
        )
      : buildExtractedSpecificationField(
          "wheelbase_mm",
          extraction?.specifications.wheelbaseMm,
        ),
    // The extractor exposes the supported propeller size; the public frame
    // catalog stores the same concept as max_prop_size_inches.
    max_prop_size_inches: hasOwn(specificationOverrides, "max_prop_size_inches")
      ? humanField(
          validateFrameSpecificationOverride(
            "max_prop_size_inches",
            specificationOverrides.max_prop_size_inches,
          ),
        )
      : buildExtractedSpecificationField(
          "max_prop_size_inches",
          extraction?.specifications.supportedPropSizeIn,
        ),
    motor_mount_patterns_mm: hasOwn(
      specificationOverrides,
      "motor_mount_patterns_mm",
    )
      ? humanField(
          validateFrameSpecificationOverride(
            "motor_mount_patterns_mm",
            specificationOverrides.motor_mount_patterns_mm,
          ),
        )
      : extraction?.specifications.motorMountPatternsMm
        ? extractedField(extraction.specifications.motorMountPatternsMm)
        : missingField(),
    stack_mount_patterns_mm: hasOwn(
      specificationOverrides,
      "stack_mount_patterns_mm",
    )
      ? humanField(
          validateFrameSpecificationOverride(
            "stack_mount_patterns_mm",
            specificationOverrides.stack_mount_patterns_mm,
          ),
        )
      : extraction?.specifications.stackMountPatternsMm
        ? extractedField(extraction.specifications.stackMountPatternsMm)
        : missingField(),
    camera_widths_mm: hasOwn(specificationOverrides, "camera_widths_mm")
      ? humanField(
          validateFrameSpecificationOverride(
            "camera_widths_mm",
            specificationOverrides.camera_widths_mm,
          ),
        )
      : extraction?.specifications.cameraWidthsMm
        ? extractedField(extraction.specifications.cameraWidthsMm)
        : missingField(),
    frame_weight_grams: hasOwn(specificationOverrides, "frame_weight_grams")
      ? humanField(
          validateFrameSpecificationOverride(
            "frame_weight_grams",
            specificationOverrides.frame_weight_grams,
          ),
        )
      : extraction?.specifications.frameWeightGrams
        ? extractedField(extraction.specifications.frameWeightGrams)
        : missingField(),
    frame_format: hasOwn(specificationOverrides, "frame_format")
      ? humanField(
          validateFrameSpecificationOverride(
            "frame_format",
            specificationOverrides.frame_format,
          ),
        )
      : extraction?.specifications.frameFormat
        ? extractedField(extraction.specifications.frameFormat)
        : missingField(),
    // No automatic extraction produces this field (human-only, no
    // AliExpress listing states a digital-vtx-system mount standard) and
    // no review UI sets it yet — always "confirmed" defaulting to null
    // rather than "missing", so it never blocks frame publication
    // readiness. Flows through once a human override does exist.
    digital_vtx_mount_patterns_mm: humanField(
      hasOwn(specificationOverrides, "digital_vtx_mount_patterns_mm")
        ? (specificationOverrides.digital_vtx_mount_patterns_mm ?? null)
        : null,
    ),
    // Tinywhoop fields, human-only like the one above: no extraction
    // produces them, null (a frame without ducts, no segment) unless the
    // reviewer sets them — never blocking readiness.
    duct_diameter_mm: humanField(
      hasOwn(specificationOverrides, "duct_diameter_mm")
        ? (specificationOverrides.duct_diameter_mm ?? null)
        : null,
    ),
    frame_class: humanField(
      hasOwn(specificationOverrides, "frame_class")
        ? (specificationOverrides.frame_class ?? null)
        : null,
    ),
  };
}

function collectReadiness(
  identity: FrameProviderProductPublicationDraft["identity"],
  specifications: FrameProviderProductPublicationDraft["specifications"],
) {
  const missingFields: string[] = [];
  const fieldsRequiringHumanConfirmation: string[] = [];
  const lowConfidenceFields: string[] = [];
  const variantSensitiveFields: string[] = [];

  for (const fieldName of FRAME_REQUIRED_IDENTITY_FIELDS) {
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

  for (const fieldName of FRAME_SPECIFICATION_FIELDS) {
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

export function validateReadyFrameDraftSpecifications(
  draft: FrameProviderProductPublicationDraft,
): FrameSpecifications {
  if (!hasExactFrameSpecificationDraftKeys(draft.specifications)) {
    throw new ProviderPublicationDraftError(
      "invalid-input",
      "Ready frame draft specifications must contain exactly the catalog fields.",
    );
  }

  const candidate: Partial<FrameSpecifications> = {};

  for (const fieldName of FRAME_SPECIFICATION_FIELDS) {
    const field = draft.specifications[fieldName];

    if (field.status !== "confirmed") {
      throw new ProviderPublicationDraftError(
        "invalid-input",
        "Ready frame draft specifications require confirmed values.",
      );
    }

    candidate[fieldName] = field.value as never;
  }

  const parsed = FrameSpecificationsSchema.safeParse(candidate);

  if (!parsed.success) {
    throw new ProviderPublicationDraftError(
      "invalid-input",
      "Ready frame draft specifications do not satisfy the catalog schema.",
    );
  }

  return parsed.data;
}

export function prepareFramePublicationDraft(
  input: PrepareFramePublicationDraftInput,
): FrameProviderProductPublicationDraft {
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

  if (input.providerProduct.reviewedCategory !== "frame") {
    throw new ProviderPublicationDraftError(
      "unsupported-category",
      "Only frame publication drafts are supported.",
    );
  }

  if (input.extraction) {
    if (input.extraction.category !== "frame") {
      throw new ProviderPublicationDraftError(
        "unsupported-category",
        "Frame drafts require frame spec extraction.",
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
  const draft: FrameProviderProductPublicationDraft = {
    providerProductId,
    category: "frame",
    reviewedCategory: "frame",
    identity,
    specifications,
    price: {
      priceCents: null,
      source: "market-offer-not-global-price",
    },
    readiness,
  };

  if (draft.readiness.status === "ready-for-publication-validation") {
    validateReadyFrameDraftSpecifications(draft);
  }

  return draft;
}
