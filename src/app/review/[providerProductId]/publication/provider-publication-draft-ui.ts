import type {
  DraftField,
  PropellerProviderProductPublicationDraft,
  PropellerPublicationDraftOverrides,
} from "../../../../server/provider-publication-readiness";
import type {
  PropellerPublicationQualityAssessment,
  PropellerPublicationQualityIssueCode,
} from "../../../../server/propeller-publication-quality";
import type { PublishPropellerProviderProductResult } from "../../../../server/propeller-publication";
import type { ProviderProductReviewProduct } from "../../../../server/provider-product-review/provider-product-review-types";

export type PropellerDraftFieldName =
  | "brand"
  | "model"
  | "slug"
  | "description"
  | "imageUrl"
  | "diameter_inches"
  | "pitch_inches"
  | "blade_count"
  | "shaft_hole_mm"
  | "hub_thickness_mm"
  | "propeller_weight_grams"
  | "material"
  | "mount_type";

export type PropellerPublicationDraftFieldViewModel = {
  name: PropellerDraftFieldName;
  label: string;
  value: string;
  inputType: "text" | "number" | "textarea" | "url";
  statusLabel: string;
  confidenceLabel: string | null;
  evidence: string | null;
  requiresHumanConfirmation: boolean;
  variantSensitive: boolean;
  missing: boolean;
};

export type PropellerPublicationDraftViewModel = {
  providerProductId: string;
  reviewedCategory: "propeller";
  readiness: {
    status: PropellerProviderProductPublicationDraft["readiness"]["status"];
    label: string;
    missingCount: number;
    confirmationCount: number;
    lowConfidenceCount: number;
    slugUniquenessWarning: string | null;
    missingFields: readonly string[];
    fieldsRequiringHumanConfirmation: readonly string[];
    lowConfidenceFields: readonly string[];
    blockingIssues: readonly string[];
  };
  identityFields: readonly PropellerPublicationDraftFieldViewModel[];
  specificationFields: readonly PropellerPublicationDraftFieldViewModel[];
  quality: {
    blockerCount: number;
    warningCount: number;
    missingAcknowledgementCount: number;
    canPublish: boolean;
    blockers: readonly PropellerPublicationQualityIssueViewModel[];
    warnings: readonly PropellerPublicationQualityIssueViewModel[];
  } | null;
  priceLabel: string;
  imagePreviewUrl: string | null;
};

export type PropellerPublicationQualityIssueViewModel = {
  code: PropellerPublicationQualityIssueCode;
  severity: "blocking" | "warning";
  field: string | null;
  message: string;
  evidence: readonly string[];
  acknowledged: boolean;
};

export type PropellerPublicationActionIntent = "preview" | "publish";

export type PropellerPublicationPublishedViewModel = PublishPropellerProviderProductResult & {
  publicComponentHref: string | null;
};

export type PropellerPublicationDraftActionState = {
  status: "idle" | "preview-success" | "error" | "published";
  draft: PropellerPublicationDraftViewModel | null;
  message: string | null;
  publication: PropellerPublicationPublishedViewModel | null;
};

export type PropellerPublicationWithdrawalActionState = {
  status: "idle" | "error" | "withdrawn";
  message: string | null;
};

export type PropellerPublicationPageMode =
  | "form"
  | "published"
  | "withdrawn"
  | "existing-component-link";

export function getPropellerPublicationPageMode(publicationState: {
  kind: "none" | "publication";
  publicationStatus?: "unpublished" | "published" | "withdrawn";
  publicComponentId?: string | null;
}): PropellerPublicationPageMode {
  if (publicationState.kind === "none") {
    return "form";
  }

  switch (publicationState.publicationStatus) {
    case "published":
      return "published";
    case "withdrawn":
      return "withdrawn";
    case "unpublished":
      return publicationState.publicComponentId
        ? "existing-component-link"
        : "form";
    default:
      return "form";
  }
}

export function canRenderPropellerPublicationWithdrawal(input: {
  withdrawalEnabled: boolean;
  publicationState: {
    publicationStatus: "unpublished" | "published" | "withdrawn";
  };
}) {
  return (
    input.withdrawalEnabled &&
    input.publicationState.publicationStatus === "published"
  );
}

const IDENTITY_FIELD_LABELS = {
  brand: "Marque",
  model: "Modèle",
  slug: "Slug",
  description: "Description",
  imageUrl: "Image",
} as const satisfies Record<string, string>;

const SPECIFICATION_FIELD_LABELS = {
  diameter_inches: "Diamètre (in)",
  pitch_inches: "Pitch (in)",
  blade_count: "Nombre de pales",
  shaft_hole_mm: "Trou d'axe (mm)",
  hub_thickness_mm: "Épaisseur du hub (mm)",
  propeller_weight_grams: "Poids hélice (g)",
  material: "Matériau",
  mount_type: "Type de montage",
} as const satisfies Record<string, string>;

const NUMERIC_SPECIFICATION_FIELDS = new Set<PropellerDraftFieldName>([
  "diameter_inches",
  "pitch_inches",
  "blade_count",
  "shaft_hole_mm",
  "hub_thickness_mm",
  "propeller_weight_grams",
]);

function fieldValueToInputValue<T>(field: DraftField<T>) {
  if (field.status === "missing") {
    return "";
  }

  return field.value === null || field.value === undefined
    ? ""
    : String(field.value);
}

export function getDraftFieldStatusLabel(field: DraftField<unknown>) {
  if (field.status === "confirmed") {
    return "Confirmé humainement";
  }

  if (field.status === "missing") {
    return "Manquant";
  }

  return field.source === "extracted"
    ? "Suggestion extraite"
    : "Suggestion dérivée";
}

export function getDraftConfidenceLabel(
  confidence: "high" | "medium" | "low" | null | undefined,
) {
  switch (confidence) {
    case "high":
      return "Haute";
    case "medium":
      return "Moyenne";
    case "low":
      return "Faible";
    default:
      return null;
  }
}

export function getReadinessStatusLabel(
  status: PropellerProviderProductPublicationDraft["readiness"]["status"],
) {
  return status === "ready-for-publication-validation"
    ? "Prêt pour validation de publication"
    : "Brouillon incomplet";
}

function createFieldViewModel<T>({
  name,
  label,
  field,
  inputType,
}: {
  name: PropellerDraftFieldName;
  label: string;
  field: DraftField<T>;
  inputType: PropellerPublicationDraftFieldViewModel["inputType"];
}): PropellerPublicationDraftFieldViewModel {
  const isExtracted = field.status === "suggested" && field.source === "extracted";

  return {
    name,
    label,
    value: fieldValueToInputValue(field),
    inputType,
    statusLabel: getDraftFieldStatusLabel(field),
    confidenceLabel: isExtracted
      ? getDraftConfidenceLabel(field.confidence)
      : null,
    evidence: isExtracted ? field.evidence : null,
    requiresHumanConfirmation:
      field.status === "suggested" && field.requiresHumanConfirmation,
    variantSensitive: isExtracted && field.variantSensitive,
    missing: field.status === "missing",
  };
}

export function createPropellerPublicationDraftViewModel(
  draft: PropellerProviderProductPublicationDraft,
  qualityAssessment: PropellerPublicationQualityAssessment | null = null,
): PropellerPublicationDraftViewModel {
  const identityFields = [
    createFieldViewModel({
      name: "brand",
      label: IDENTITY_FIELD_LABELS.brand,
      field: draft.identity.brand,
      inputType: "text",
    }),
    createFieldViewModel({
      name: "model",
      label: IDENTITY_FIELD_LABELS.model,
      field: draft.identity.model,
      inputType: "text",
    }),
    createFieldViewModel({
      name: "slug",
      label: IDENTITY_FIELD_LABELS.slug,
      field: draft.identity.slug,
      inputType: "text",
    }),
    createFieldViewModel({
      name: "description",
      label: IDENTITY_FIELD_LABELS.description,
      field: draft.identity.description,
      inputType: "textarea",
    }),
    createFieldViewModel({
      name: "imageUrl",
      label: IDENTITY_FIELD_LABELS.imageUrl,
      field: draft.identity.imageUrl,
      inputType: "url",
    }),
  ];
  const specificationFields = Object.entries(SPECIFICATION_FIELD_LABELS).map(
    ([name, label]) =>
      createFieldViewModel({
        name: name as PropellerDraftFieldName,
        label,
        field:
          draft.specifications[
            name as keyof PropellerProviderProductPublicationDraft["specifications"]
          ] as DraftField<unknown>,
        inputType: NUMERIC_SPECIFICATION_FIELDS.has(
          name as PropellerDraftFieldName,
        )
          ? "number"
          : "text",
      }),
  );
  const imageUrlField = draft.identity.imageUrl;

  return {
    providerProductId: draft.providerProductId,
    reviewedCategory: draft.reviewedCategory,
    readiness: {
      status: draft.readiness.status,
      label: getReadinessStatusLabel(draft.readiness.status),
      missingCount: draft.readiness.missingFields.length,
      confirmationCount:
        draft.readiness.fieldsRequiringHumanConfirmation.length,
      lowConfidenceCount: draft.readiness.lowConfidenceFields.length,
      slugUniquenessWarning: draft.readiness.slugUniquenessCheckRequired
        ? "L'unicité du slug devra être vérifiée en base avant publication."
        : null,
      missingFields: draft.readiness.missingFields,
      fieldsRequiringHumanConfirmation:
        draft.readiness.fieldsRequiringHumanConfirmation,
      lowConfidenceFields: draft.readiness.lowConfidenceFields,
      blockingIssues: draft.readiness.blockingIssues,
    },
    identityFields,
    specificationFields,
    quality: qualityAssessment
      ? {
          blockerCount: qualityAssessment.blockers.length,
          warningCount: qualityAssessment.warnings.length,
          missingAcknowledgementCount:
            qualityAssessment.missingAcknowledgementCodes.length,
          canPublish: qualityAssessment.canPublish,
          blockers: qualityAssessment.blockers.map((issue) => ({
            ...issue,
            acknowledged: false,
          })),
          warnings: qualityAssessment.warnings.map((issue) => ({
            ...issue,
            acknowledged:
              qualityAssessment.acknowledgedWarningCodes.includes(issue.code),
          })),
        }
      : null,
    priceLabel:
      "Le prix public n'est pas défini dans ce brouillon. Les prix seront lus ultérieurement depuis les offres du marché actif.",
    imagePreviewUrl:
      imageUrlField.status !== "missing" && imageUrlField.value
        ? String(imageUrlField.value)
        : null,
  };
}

export function canPreparePropellerPublicationDraft(
  product: Pick<ProviderProductReviewProduct, "reviewStatus" | "reviewedCategory">,
) {
  return product.reviewStatus === "approved" && product.reviewedCategory === "propeller";
}

export function canPrepareProviderProductPublicationDraft({
  product,
  publicationEnabled,
}: {
  product: Pick<ProviderProductReviewProduct, "reviewStatus" | "reviewedCategory">;
  publicationEnabled: boolean;
}) {
  return (
    publicationEnabled &&
    product.reviewStatus === "approved" &&
    (product.reviewedCategory === "battery" ||
      product.reviewedCategory === "frame" ||
      product.reviewedCategory === "propeller" ||
      product.reviewedCategory === "motor" ||
      product.reviewedCategory === "esc" ||
      product.reviewedCategory === "flight-controller" ||
      product.reviewedCategory === "fc-esc-stack")
  );
}

export function canSubmitPropellerPublication(
  draft: PropellerPublicationDraftViewModel,
) {
  return !draft.quality || draft.quality.blockerCount === 0;
}

export function parsePropellerPublicationActionIntent(
  formData: FormData,
): PropellerPublicationActionIntent {
  const intent = formData.get("intent");

  if (intent === "preview" || intent === "publish") {
    return intent;
  }

  throw new Error("Intention de publication invalide.");
}

export function parsePropellerPublicationConfirmation(formData: FormData) {
  return formData.get("confirmPublication") === "on";
}

export function parsePropellerPublicationQualityAcknowledgements(
  formData: FormData,
) {
  return formData
    .getAll("qualityWarningAcknowledgement")
    .filter((value): value is string => typeof value === "string");
}

export function getFieldValue(formData: FormData, name: string) {
  const value = formData.get(name);

  return typeof value === "string" ? value : "";
}

function assignNumericSpecificationOverride(
  specifications: NonNullable<
    PropellerPublicationDraftOverrides["specifications"]
  >,
  name: PropellerDraftFieldName,
  value: number,
) {
  switch (name) {
    case "diameter_inches":
      specifications.diameter_inches = value;
      break;
    case "pitch_inches":
      specifications.pitch_inches = value;
      break;
    case "blade_count":
      specifications.blade_count = value;
      break;
    case "shaft_hole_mm":
      specifications.shaft_hole_mm = value;
      break;
    case "hub_thickness_mm":
      specifications.hub_thickness_mm = value;
      break;
    case "propeller_weight_grams":
      specifications.propeller_weight_grams = value;
      break;
  }
}

function parseOptionalRequiredText(formData: FormData, name: string) {
  const value = getFieldValue(formData, name).trim();

  return value.length > 0 ? value : undefined;
}

function parseNullableText(formData: FormData, name: string) {
  const value = getFieldValue(formData, name).trim();

  return value.length > 0 ? value : null;
}

function parseOptionalStrictNumber(formData: FormData, name: string) {
  const value = getFieldValue(formData, name).trim();

  if (!value) {
    return undefined;
  }

  if (!/^[+-]?(?:\d+(?:\.\d+)?|\.\d+)$/.test(value)) {
    throw new Error(`${name} doit être un nombre valide.`);
  }

  const parsed = Number(value);

  if (!Number.isFinite(parsed)) {
    throw new Error(`${name} doit être un nombre fini.`);
  }

  return parsed;
}

export function parsePropellerPublicationDraftOverrides(
  formData: FormData,
): PropellerPublicationDraftOverrides {
  const specifications: NonNullable<
    PropellerPublicationDraftOverrides["specifications"]
  > = {};
  const overrides: PropellerPublicationDraftOverrides = {};
  const brand = parseOptionalRequiredText(formData, "brand");
  const model = parseOptionalRequiredText(formData, "model");
  const slug = parseOptionalRequiredText(formData, "slug");
  const material = parseOptionalRequiredText(formData, "material");
  const mountType = parseOptionalRequiredText(formData, "mount_type");

  if (brand) overrides.brand = brand;
  if (model) overrides.model = model;
  if (slug) overrides.slug = slug;

  overrides.description = parseNullableText(formData, "description");
  overrides.imageUrl = parseNullableText(formData, "imageUrl");

  for (const name of NUMERIC_SPECIFICATION_FIELDS) {
    const value = parseOptionalStrictNumber(formData, name);

    if (value !== undefined) {
      assignNumericSpecificationOverride(specifications, name, value);
    }
  }

  if (material) specifications.material = material;
  if (mountType) specifications.mount_type = mountType;

  if (Object.keys(specifications).length > 0) {
    overrides.specifications = specifications;
  }

  return overrides;
}

export function createIdlePropellerPublicationDraftActionState(
  draft: PropellerProviderProductPublicationDraft,
  qualityAssessment: PropellerPublicationQualityAssessment | null = null,
): PropellerPublicationDraftActionState {
  return {
    status: "idle",
    draft: createPropellerPublicationDraftViewModel(draft, qualityAssessment),
    message: null,
    publication: null,
  };
}
