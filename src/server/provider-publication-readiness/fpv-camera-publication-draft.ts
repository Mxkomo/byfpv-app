import type { BuilderComponentRouteSlug } from "../../features/builder/builder-component-routes";
import {
  FpvCameraSpecificationsSchema,
  type FpvCameraSpecifications,
} from "../../features/catalog/fpv-camera-specifications";
import {
  VIDEO_ECOSYSTEM_CONSISTENCY_MESSAGE,
  videoEcosystemMatchesVideoSystem,
  type VideoEcosystem,
} from "../../features/catalog/video-ecosystem";
import type {
  FpvProductCategory,
  ProductClassificationConfidence,
} from "../product-classification/fpv-product-classifier";
import { FPV_PRODUCT_SPEC_EXTRACTOR_VERSION } from "../product-spec-extraction/product-spec-extractor";
import type {
  FpvCameraSpecs,
  ExtractedSpecValue,
} from "../product-spec-extraction/product-spec-types";
import type { ProviderProductReviewStatus } from "../product-ingestion/product-ingestion-types";
import { ProviderPublicationDraftError } from "./provider-publication-draft-errors";
import type { DraftField, HumanDraftField } from "./provider-publication-draft-types";

const FPV_CAMERA_REQUIRED_IDENTITY_FIELDS = ["brand", "model", "slug"] as const;
const FPV_CAMERA_OVERRIDE_FIELDS = [
  "brand",
  "model",
  "slug",
  "description",
  "imageUrl",
  "specifications",
] as const;
const FPV_CAMERA_SPECIFICATION_FIELDS = [
  "camera_type",
  "video_system",
  "sensor_type",
  "aspect_ratio",
  "video_resolution",
  "frame_rate_fps",
  "field_of_view_degrees",
  "min_input_voltage_volts",
  "max_input_voltage_volts",
  "camera_format",
  "camera_width_mm",
  "low_light_supported",
  "camera_weight_grams",
] as const;

// Optional fields: a reviewer may set them (or leave them empty), but an
// empty one never blocks the publication — video_ecosystem was added after
// cameras were published (see video-ecosystem.ts).
const FPV_CAMERA_OPTIONAL_SPECIFICATION_FIELDS = ["video_ecosystem"] as const;

type FpvCameraSpecificationField =
  | (typeof FPV_CAMERA_SPECIFICATION_FIELDS)[number]
  | (typeof FPV_CAMERA_OPTIONAL_SPECIFICATION_FIELDS)[number];

export type FpvCameraPublicationSpecificationOverrides =
  Partial<FpvCameraSpecifications>;

export type FpvCameraPublicationDraftOverrides = {
  brand?: string;
  model?: string;
  slug?: string;
  description?: string | null;
  imageUrl?: string | null;
  specifications?: FpvCameraPublicationSpecificationOverrides;
};

export type PrepareFpvCameraPublicationDraftInput = {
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
    specifications: FpvCameraSpecs;
  } | null;
  overrides?: FpvCameraPublicationDraftOverrides;
};

export type FpvCameraProviderProductPublicationDraft = {
  providerProductId: string;
  category: "fpv-camera";
  reviewedCategory: "fpv-camera";
  identity: {
    brand: DraftField<string>;
    model: DraftField<string>;
    slug: DraftField<string>;
    description: DraftField<string | null>;
    imageUrl: DraftField<string | null>;
  };
  specifications: {
    // Nullable : aucun libellé de "type" explicite n'est publié par les
    // vendeurs observés (voir docs/fpv-camera-import-blocked-missing-specs.md).
    camera_type: DraftField<string | null>;
    video_system: DraftField<string>;
    // Nullable : idem — libellé de capteur non publié de façon fiable.
    sensor_type: DraftField<string | null>;
    aspect_ratio: DraftField<string>;
    video_resolution: DraftField<string>;
    // Nullable : non publié de façon fiable par les vendeurs observés.
    frame_rate_fps: DraftField<number | null>;
    field_of_view_degrees: DraftField<number | null>;
    min_input_voltage_volts: DraftField<number>;
    max_input_voltage_volts: DraftField<number>;
    // Nullable : idem — dimensions de boîtier non publiées de façon fiable.
    camera_format: DraftField<string | null>;
    camera_width_mm: DraftField<number | null>;
    low_light_supported: DraftField<boolean | null>;
    camera_weight_grams: DraftField<number | null>;
    // Optional: "missing" when the reviewer left it empty, never blocking.
    video_ecosystem: DraftField<VideoEcosystem | null>;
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
  overrides: FpvCameraPublicationDraftOverrides | undefined,
) {
  if (!overrides) {
    return;
  }

  const allowedOverrideFields = new Set<string>(FPV_CAMERA_OVERRIDE_FIELDS);

  if (Object.keys(overrides).some((key) => !allowedOverrideFields.has(key))) {
    throw new ProviderPublicationDraftError(
      "invalid-input",
      "FPV camera publication draft overrides contain an unsupported field.",
    );
  }

  if (!overrides.specifications) {
    return;
  }

  const allowedSpecificationFields = new Set<string>([
    ...FPV_CAMERA_SPECIFICATION_FIELDS,
    ...FPV_CAMERA_OPTIONAL_SPECIFICATION_FIELDS,
  ]);

  if (
    Object.keys(overrides.specifications).some(
      (key) => !allowedSpecificationFields.has(key),
    )
  ) {
    throw new ProviderPublicationDraftError(
      "invalid-input",
      "FPV camera specification overrides contain an unsupported field.",
    );
  }
}

function validateFpvCameraSpecificationOverride<
  TField extends FpvCameraSpecificationField,
>(
  field: TField,
  value: unknown,
): FpvCameraSpecifications[TField] {
  const parsed = FpvCameraSpecificationsSchema.shape[field].safeParse(value);

  if (!parsed.success) {
    throw new ProviderPublicationDraftError(
      "invalid-input",
      `${field} does not satisfy the fpv-camera catalog specification schema.`,
    );
  }

  return parsed.data as FpvCameraSpecifications[TField];
}

/** Same consistency rule as the catalog schema: analog ⇔ an analog
 * video_system, dji / walksnail / hdzero ⇔ a digital one. Checked against
 * whatever video_system the draft holds (confirmed or extracted). */
function validateFpvCameraVideoEcosystem(
  specifications: Pick<FpvCameraProviderProductPublicationDraft["specifications"], "video_system" | "video_ecosystem">,
) {
  const ecosystem = specifications.video_ecosystem;
  const videoSystem = specifications.video_system;

  if (
    ecosystem.status !== "missing" &&
    videoSystem.status !== "missing" &&
    !videoEcosystemMatchesVideoSystem(ecosystem.value, videoSystem.value)
  ) {
    throw new ProviderPublicationDraftError("invalid-input", VIDEO_ECOSYSTEM_CONSISTENCY_MESSAGE);
  }
}

function validateFpvCameraVoltageRangeOverrides(
  overrides: FpvCameraPublicationSpecificationOverrides | undefined,
) {
  if (
    !hasOwn(overrides, "min_input_voltage_volts") ||
    !hasOwn(overrides, "max_input_voltage_volts")
  ) {
    return;
  }

  const minVoltage = validateFpvCameraSpecificationOverride(
    "min_input_voltage_volts",
    overrides.min_input_voltage_volts,
  );
  const maxVoltage = validateFpvCameraSpecificationOverride(
    "max_input_voltage_volts",
    overrides.max_input_voltage_volts,
  );

  if (maxVoltage < minVoltage) {
    throw new ProviderPublicationDraftError(
      "invalid-input",
      "max_input_voltage_volts must be greater than or equal to min_input_voltage_volts.",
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
  providerProduct: PrepareFpvCameraPublicationDraftInput["providerProduct"],
  overrides: FpvCameraPublicationDraftOverrides | undefined,
): FpvCameraProviderProductPublicationDraft["identity"] {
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

function normalizeExtractedVideoSystem(value: string) {
  switch (value) {
    case "analog":
      return "Analog";
    case "dji":
      return "DJI";
    case "walksnail":
      return "Walksnail";
    case "hdzero":
      return "HDZero";
    default:
      return value;
  }
}

function buildExtractedVideoSystemField(
  extracted: ExtractedSpecValue<"analog" | "dji" | "walksnail" | "hdzero"> | undefined,
) {
  if (!extracted) {
    return missingField();
  }

  const normalized = normalizeExtractedVideoSystem(extracted.value);
  const parsed = FpvCameraSpecificationsSchema.shape.video_system.safeParse(normalized);

  return parsed.success
    ? extractedField({ ...extracted, value: parsed.data })
    : missingField();
}

function buildSpecifications(
  extraction: PrepareFpvCameraPublicationDraftInput["extraction"],
  overrides: FpvCameraPublicationDraftOverrides | undefined,
): FpvCameraProviderProductPublicationDraft["specifications"] {
  const specificationOverrides = overrides?.specifications;
  validateFpvCameraVoltageRangeOverrides(specificationOverrides);

  const specifications: FpvCameraProviderProductPublicationDraft["specifications"] = {
    // Jamais peuplés par l'extraction automatique — soit le reviewer
    // confirme explicitement une valeur (ou null, "non communiqué"), soit
    // le champ reste "missing".
    camera_type: hasOwn(specificationOverrides, "camera_type")
      ? humanField(
          validateFpvCameraSpecificationOverride(
            "camera_type",
            specificationOverrides.camera_type,
          ),
        )
      : missingField(),
    video_system: hasOwn(specificationOverrides, "video_system")
      ? humanField(
          validateFpvCameraSpecificationOverride(
            "video_system",
            specificationOverrides.video_system,
          ),
        )
      : extraction?.specifications.videoSystemText
        ? extractedField(extraction.specifications.videoSystemText)
        : buildExtractedVideoSystemField(extraction?.specifications.videoSystem),
    sensor_type: hasOwn(specificationOverrides, "sensor_type")
      ? humanField(
          validateFpvCameraSpecificationOverride(
            "sensor_type",
            specificationOverrides.sensor_type,
          ),
        )
      : missingField(),
    aspect_ratio: hasOwn(specificationOverrides, "aspect_ratio")
      ? humanField(
          validateFpvCameraSpecificationOverride(
            "aspect_ratio",
            specificationOverrides.aspect_ratio,
          ),
        )
      : missingField(),
    video_resolution: hasOwn(specificationOverrides, "video_resolution")
      ? humanField(
          validateFpvCameraSpecificationOverride(
            "video_resolution",
            specificationOverrides.video_resolution,
          ),
        )
      : missingField(),
    frame_rate_fps: hasOwn(specificationOverrides, "frame_rate_fps")
      ? humanField(
          validateFpvCameraSpecificationOverride(
            "frame_rate_fps",
            specificationOverrides.frame_rate_fps,
          ),
        )
      : missingField(),
    field_of_view_degrees: hasOwn(specificationOverrides, "field_of_view_degrees")
      ? humanField(
          validateFpvCameraSpecificationOverride(
            "field_of_view_degrees",
            specificationOverrides.field_of_view_degrees,
          ),
        )
      : missingField(),
    min_input_voltage_volts: hasOwn(specificationOverrides, "min_input_voltage_volts")
      ? humanField(
          validateFpvCameraSpecificationOverride(
            "min_input_voltage_volts",
            specificationOverrides.min_input_voltage_volts,
          ),
        )
      : missingField(),
    max_input_voltage_volts: hasOwn(specificationOverrides, "max_input_voltage_volts")
      ? humanField(
          validateFpvCameraSpecificationOverride(
            "max_input_voltage_volts",
            specificationOverrides.max_input_voltage_volts,
          ),
        )
      : missingField(),
    camera_format: hasOwn(specificationOverrides, "camera_format")
      ? humanField(
          validateFpvCameraSpecificationOverride(
            "camera_format",
            specificationOverrides.camera_format,
          ),
        )
      : missingField(),
    camera_width_mm: hasOwn(specificationOverrides, "camera_width_mm")
      ? humanField(
          validateFpvCameraSpecificationOverride(
            "camera_width_mm",
            specificationOverrides.camera_width_mm,
          ),
        )
      : missingField(),
    low_light_supported: hasOwn(specificationOverrides, "low_light_supported")
      ? humanField(
          validateFpvCameraSpecificationOverride(
            "low_light_supported",
            specificationOverrides.low_light_supported,
          ),
        )
      : missingField(),
    camera_weight_grams: hasOwn(specificationOverrides, "camera_weight_grams")
      ? humanField(
          validateFpvCameraSpecificationOverride(
            "camera_weight_grams",
            specificationOverrides.camera_weight_grams,
          ),
        )
      : missingField(),
    // Never extracted: only a reviewer's value, null meaning "unknown".
    video_ecosystem:
      hasOwn(specificationOverrides, "video_ecosystem") && specificationOverrides.video_ecosystem != null
        ? humanField(
            validateFpvCameraSpecificationOverride(
              "video_ecosystem",
              specificationOverrides.video_ecosystem,
            ) ?? null,
          )
        : missingField(),
  };
  validateFpvCameraVideoEcosystem(specifications);

  return specifications;
}

function collectReadiness(
  identity: FpvCameraProviderProductPublicationDraft["identity"],
  specifications: FpvCameraProviderProductPublicationDraft["specifications"],
) {
  const missingFields: string[] = [];
  const fieldsRequiringHumanConfirmation: string[] = [];
  const lowConfidenceFields: string[] = [];
  const variantSensitiveFields: string[] = [];

  for (const fieldName of FPV_CAMERA_REQUIRED_IDENTITY_FIELDS) {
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

  for (const fieldName of FPV_CAMERA_SPECIFICATION_FIELDS) {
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

export function validateReadyFpvCameraDraftSpecifications(
  draft: FpvCameraProviderProductPublicationDraft,
): FpvCameraSpecifications {
  const candidate: Partial<FpvCameraSpecifications> = {};

  for (const fieldName of FPV_CAMERA_SPECIFICATION_FIELDS) {
    const field = draft.specifications[fieldName];

    if (field.status !== "confirmed") {
      throw new ProviderPublicationDraftError(
        "invalid-input",
        "Ready fpv-camera draft specifications require confirmed values.",
      );
    }

    candidate[fieldName] = field.value as never;
  }

  for (const fieldName of FPV_CAMERA_OPTIONAL_SPECIFICATION_FIELDS) {
    const field = draft.specifications[fieldName];

    if (field.status === "confirmed") {
      candidate[fieldName] = field.value as never;
    }
  }

  const parsed = FpvCameraSpecificationsSchema.safeParse(candidate);

  if (!parsed.success) {
    throw new ProviderPublicationDraftError(
      "invalid-input",
      "Ready fpv-camera draft specifications do not satisfy the catalog schema.",
    );
  }

  return parsed.data;
}

export function prepareFpvCameraPublicationDraft(
  input: PrepareFpvCameraPublicationDraftInput,
): FpvCameraProviderProductPublicationDraft {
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

  if (input.providerProduct.reviewedCategory !== "fpv-camera") {
    throw new ProviderPublicationDraftError(
      "unsupported-category",
      "Only fpv-camera publication drafts are supported.",
    );
  }

  if (input.extraction) {
    if (input.extraction.category !== "fpv-camera") {
      throw new ProviderPublicationDraftError(
        "unsupported-category",
        "FPV camera drafts require fpv-camera spec extraction.",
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
  const draft: FpvCameraProviderProductPublicationDraft = {
    providerProductId,
    category: "fpv-camera",
    reviewedCategory: "fpv-camera",
    identity,
    specifications,
    price: {
      priceCents: null,
      source: "market-offer-not-global-price",
    },
    readiness,
  };

  if (draft.readiness.status === "ready-for-publication-validation") {
    validateReadyFpvCameraDraftSpecifications(draft);
  }

  return draft;
}
