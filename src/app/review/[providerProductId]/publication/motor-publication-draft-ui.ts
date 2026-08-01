import type { MotorSpecifications } from "../../../../features/catalog/motor-specifications";
import type {
  DraftField,
} from "../../../../server/provider-publication-readiness";
import type {
  MotorProviderProductPublicationDraft,
  MotorPublicationDraftOverrides,
} from "../../../../server/provider-publication-readiness/motor-publication-draft";
import type {
  MotorPublicationQualityAcknowledgement,
  MotorPublicationQualityAssessment,
  MotorPublicationQualityIssueCode,
  MotorPublicationQualityWarning,
} from "../../../../server/motor-publication-quality/motor-publication-quality-types";
import {
  MOTOR_PUBLICATION_QUALITY_WARNING_CODES,
} from "../../../../server/motor-publication-quality/motor-publication-quality-types";
import type { PublishMotorProviderProductResult } from "../../../../server/motor-publication";

export type MotorDraftFieldName =
  | "brand"
  | "model"
  | "slug"
  | "description"
  | "imageUrl"
  | "stator_width_mm"
  | "stator_height_mm"
  | "kv"
  | "mount_pattern_mm"
  | "propeller_mount_type"
  | "shaft_diameter_mm"
  | "motor_weight_grams"
  | "min_battery_cells"
  | "max_battery_cells";

export type MotorPublicationDraftFieldViewModel = {
  name: MotorDraftFieldName;
  label: string;
  help: string | null;
  value: string;
  suggestion: string | null;
  inputType: "text" | "number" | "textarea" | "url";
  statusLabel: string;
  confidenceLabel: string | null;
  evidence: string | null;
  requiresHumanConfirmation: boolean;
  variantSensitive: boolean;
  missing: boolean;
};

export type MotorPublicationQualityIssueViewModel = {
  renderKey: string;
  code: MotorPublicationQualityIssueCode;
  severity: "blocking" | "warning";
  fields: readonly string[];
  message: string;
  details: Readonly<Record<string, string | number | boolean | null | readonly string[]>>;
  acknowledged: boolean;
  acknowledgementValue: string | null;
};

export type MotorPublicationDraftViewModel = {
  providerProductId: string;
  reviewedCategory: "motor";
  readiness: {
    status: MotorProviderProductPublicationDraft["readiness"]["status"];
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
  identityFields: readonly MotorPublicationDraftFieldViewModel[];
  specificationFields: readonly MotorPublicationDraftFieldViewModel[];
  quality: {
    blockerCount: number;
    warningCount: number;
    staleAcknowledgementCount: number;
    canPublish: boolean;
    blockers: readonly MotorPublicationQualityIssueViewModel[];
    warnings: readonly MotorPublicationQualityIssueViewModel[];
  } | null;
  priceLabel: string;
  providerImageSuggestionUrl: string | null;
  imagePreviewUrl: string | null;
};

export type MotorPublicationPublishedViewModel = PublishMotorProviderProductResult & {
  publicComponentHref: string | null;
};

export type MotorPublicationDraftActionState = {
  status: "idle" | "preview-success" | "error" | "published";
  draft: MotorPublicationDraftViewModel | null;
  message: string | null;
  publication: MotorPublicationPublishedViewModel | null;
};

export type MotorPublicationActionIntent = "preview" | "publish";

export class MotorPublicationFormError extends Error {
  readonly field: string | null;

  constructor(message: string, field: string | null = null) {
    super(message);
    this.name = "MotorPublicationFormError";
    this.field = field;
  }
}

const IDENTITY_FIELD_LABELS = {
  brand: "Marque",
  model: "Modèle",
  slug: "Slug",
  description: "Description",
  imageUrl: "Image publique",
} as const satisfies Record<string, string>;

const IDENTITY_FIELD_HELP = {
  brand: "Obligatoire. Ne déduisez pas automatiquement la marque depuis le titre fournisseur.",
  model: "Obligatoire. Le titre fournisseur peut aider, mais il doit être confirmé humainement.",
  slug: "Obligatoire. Lettres minuscules, chiffres et tirets simples.",
  description: "Optionnelle.",
  imageUrl: "Optionnelle. Une image fournisseur suggérée doit être confirmée explicitement.",
} as const satisfies Record<string, string>;

const SPECIFICATION_FIELD_LABELS = {
  stator_width_mm: "Largeur stator (mm)",
  stator_height_mm: "Hauteur stator (mm)",
  kv: "KV",
  mount_pattern_mm: "Entraxe montage moteur (mm)",
  propeller_mount_type: "Type de montage hélice",
  shaft_diameter_mm: "Diamètre axe (mm)",
  motor_weight_grams: "Poids moteur (g)",
  min_battery_cells: "Batterie min (S)",
  max_battery_cells: "Batterie max (S)",
} as const satisfies Record<string, string>;

const SPECIFICATION_FIELD_HELP = {
  stator_width_mm: "Largeur ou diamètre du stator en millimètres.",
  stator_height_mm: "Hauteur du stator en millimètres.",
  kv: "Constante KV entière.",
  mount_pattern_mm: "Exemple : 16x16.",
  propeller_mount_type: "Exemple : arbre standard, T-mount.",
  shaft_diameter_mm: "Diamètre de l'axe en millimètres.",
  motor_weight_grams: "Poids du moteur en grammes.",
  min_battery_cells: "Nombre minimum de cellules LiPo.",
  max_battery_cells: "Nombre maximum de cellules LiPo.",
} as const satisfies Record<string, string>;

const NUMERIC_SPECIFICATION_FIELDS = new Set<MotorDraftFieldName>([
  "stator_width_mm",
  "stator_height_mm",
  "kv",
  "shaft_diameter_mm",
  "motor_weight_grams",
  "min_battery_cells",
  "max_battery_cells",
]);

const INTEGER_SPECIFICATION_FIELDS = new Set<MotorDraftFieldName>([
  "kv",
  "min_battery_cells",
  "max_battery_cells",
]);

function confirmedFieldValueToInputValue<T>(field: DraftField<T>) {
  if (field.status !== "confirmed" || field.source !== "human") {
    return "";
  }

  return field.value === null || field.value === undefined
    ? ""
    : String(field.value);
}

function suggestedFieldValue<T>(field: DraftField<T>) {
  if (field.status !== "suggested") {
    return null;
  }

  return field.value === null || field.value === undefined
    ? null
    : String(field.value);
}

export function getMotorDraftFieldStatusLabel(field: DraftField<unknown>) {
  if (field.status === "confirmed") {
    return "Confirmé humainement";
  }

  if (field.status === "missing") {
    return "Manquant";
  }

  return field.source === "extracted"
    ? "Suggestion extraite"
    : field.source === "proposed"
      ? "Valeur proposée — confirmation requise"
      : "Suggestion dérivée";
}

export function getMotorDraftConfidenceLabel(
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

export function getMotorReadinessStatusLabel(
  status: MotorProviderProductPublicationDraft["readiness"]["status"],
) {
  return status === "ready-for-publication-validation"
    ? "Prêt pour validation de publication"
    : "Brouillon incomplet";
}

function acknowledgementValueFor(warning: MotorPublicationQualityWarning) {
  return JSON.stringify({
    code: warning.code,
    fingerprint: warning.fingerprint,
  } satisfies MotorPublicationQualityAcknowledgement);
}

function createIssueViewModel(
  issue: MotorPublicationQualityAssessment["blockers"][number],
): MotorPublicationQualityIssueViewModel;
function createIssueViewModel(
  issue: MotorPublicationQualityAssessment["warnings"][number],
  acknowledgedWarnings: readonly MotorPublicationQualityWarning[],
): MotorPublicationQualityIssueViewModel;
function createIssueViewModel(
  issue:
    | MotorPublicationQualityAssessment["blockers"][number]
    | MotorPublicationQualityAssessment["warnings"][number],
  acknowledgedWarnings: readonly MotorPublicationQualityWarning[] = [],
): MotorPublicationQualityIssueViewModel {
  const acknowledged =
    issue.severity === "warning" &&
    acknowledgedWarnings.some(
      (warning) =>
        warning.code === issue.code && warning.fingerprint === issue.fingerprint,
    );

  return {
    renderKey:
      issue.severity === "warning"
        ? `${issue.code}:${issue.fingerprint}`
        : `${issue.code}:${issue.fields.join(".")}`,
    code: issue.code,
    severity: issue.severity,
    fields: issue.fields,
    message: issue.message,
    details: issue.details,
    acknowledged,
    acknowledgementValue:
      issue.severity === "warning" ? acknowledgementValueFor(issue) : null,
  };
}

function createFieldViewModel<T>({
  name,
  label,
  help,
  field,
  inputType,
}: {
  name: MotorDraftFieldName;
  label: string;
  help: string | null;
  field: DraftField<T>;
  inputType: MotorPublicationDraftFieldViewModel["inputType"];
}): MotorPublicationDraftFieldViewModel {
  const isExtracted = field.status === "suggested" && field.source === "extracted";

  return {
    name,
    label,
    help,
    value: confirmedFieldValueToInputValue(field),
    suggestion: suggestedFieldValue(field),
    inputType,
    statusLabel: getMotorDraftFieldStatusLabel(field),
    confidenceLabel: isExtracted
      ? getMotorDraftConfidenceLabel(field.confidence)
      : null,
    evidence: isExtracted ? field.evidence : null,
    requiresHumanConfirmation:
      field.status === "suggested" && field.requiresHumanConfirmation,
    variantSensitive: isExtracted && field.variantSensitive,
    missing: field.status === "missing",
  };
}

export function createMotorPublicationDraftViewModel(
  draft: MotorProviderProductPublicationDraft,
  qualityAssessment: MotorPublicationQualityAssessment | null = null,
): MotorPublicationDraftViewModel {
  const imageUrlField = draft.identity.imageUrl;
  const identityFields = [
    createFieldViewModel({
      name: "brand",
      label: IDENTITY_FIELD_LABELS.brand,
      help: IDENTITY_FIELD_HELP.brand,
      field: draft.identity.brand,
      inputType: "text",
    }),
    createFieldViewModel({
      name: "model",
      label: IDENTITY_FIELD_LABELS.model,
      help: IDENTITY_FIELD_HELP.model,
      field: draft.identity.model,
      inputType: "text",
    }),
    createFieldViewModel({
      name: "slug",
      label: IDENTITY_FIELD_LABELS.slug,
      help: IDENTITY_FIELD_HELP.slug,
      field: draft.identity.slug,
      inputType: "text",
    }),
    createFieldViewModel({
      name: "description",
      label: IDENTITY_FIELD_LABELS.description,
      help: IDENTITY_FIELD_HELP.description,
      field: draft.identity.description,
      inputType: "textarea",
    }),
    createFieldViewModel({
      name: "imageUrl",
      label: IDENTITY_FIELD_LABELS.imageUrl,
      help: IDENTITY_FIELD_HELP.imageUrl,
      field: draft.identity.imageUrl,
      inputType: "url",
    }),
  ];
  const specificationFields = Object.entries(SPECIFICATION_FIELD_LABELS).map(
    ([name, label]) =>
      createFieldViewModel({
        name: name as MotorDraftFieldName,
        label,
        help: SPECIFICATION_FIELD_HELP[name as keyof typeof SPECIFICATION_FIELD_HELP],
        field:
          draft.specifications[
            name as keyof MotorProviderProductPublicationDraft["specifications"]
          ] as DraftField<unknown>,
        inputType: NUMERIC_SPECIFICATION_FIELDS.has(
          name as MotorDraftFieldName,
        )
          ? "number"
          : "text",
      }),
  );

  return {
    providerProductId: draft.providerProductId,
    reviewedCategory: draft.reviewedCategory,
    readiness: {
      status: draft.readiness.status,
      label: getMotorReadinessStatusLabel(draft.readiness.status),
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
          staleAcknowledgementCount:
            qualityAssessment.staleAcknowledgements.length,
          canPublish: qualityAssessment.canProceedToPublicationValidation,
          blockers: qualityAssessment.blockers.map((issue) =>
            createIssueViewModel(issue),
          ),
          warnings: qualityAssessment.warnings.map((issue) =>
            createIssueViewModel(issue, qualityAssessment.acknowledgedWarnings),
          ),
        }
      : null,
    priceLabel:
      "Le prix public n'est pas défini dans ce brouillon. Les prix seront lus ultérieurement depuis les offres du marché actif.",
    providerImageSuggestionUrl:
      imageUrlField.status === "suggested" && imageUrlField.value
        ? String(imageUrlField.value)
        : null,
    imagePreviewUrl:
      imageUrlField.status === "confirmed" && imageUrlField.value
        ? String(imageUrlField.value)
        : null,
  };
}

export function canSubmitMotorPublication(draft: MotorPublicationDraftViewModel) {
  return !draft.quality || draft.quality.blockerCount === 0;
}

export function parseMotorPublicationActionIntent(
  formData: Pick<FormData, "get">,
): MotorPublicationActionIntent {
  const intent = formData.get("intent");

  if (intent === "preview" || intent === "publish") {
    return intent;
  }

  throw new MotorPublicationFormError("Intention de publication invalide.", "intent");
}

export function parseMotorPublicationConfirmation(formData: Pick<FormData, "get">) {
  return formData.get("confirmPublication") === "on";
}

export function parseMotorPublicationHumanConfirmations(
  formData: Pick<FormData, "get">,
) {
  return {
    identity: formData.get("confirmIdentity") === "on",
    specifications: formData.get("confirmSpecifications") === "on",
  } as const;
}

export function parseMotorPublicationTechnicalReference(
  formData: Pick<FormData, "get">,
) {
  const revisionValue = formData.get("structuredSourceRevision");
  const variantResolutionKey = formData.get("variantResolutionKey");
  const revision =
    typeof revisionValue === "string" && /^\d+$/.test(revisionValue)
      ? Number(revisionValue)
      : Number.NaN;

  if (
    !Number.isSafeInteger(revision) ||
    revision < 1 ||
    typeof variantResolutionKey !== "string" ||
    variantResolutionKey.trim() === ""
  ) {
    throw new MotorPublicationFormError(
      "La référence de la source structurée est invalide. Recalculez la preview.",
      "structuredSourceRevision",
    );
  }

  return { revision, variantResolutionKey } as const;
}

function getFieldValue(formData: Pick<FormData, "get">, name: string) {
  const value = formData.get(name);

  return typeof value === "string" ? value : "";
}

function parseOptionalRequiredText(formData: Pick<FormData, "get">, name: string) {
  const value = getFieldValue(formData, name).trim();

  return value.length > 0 ? value : undefined;
}

function assertStrictRequiredField(
  formData: Pick<FormData, "get">,
  name: MotorDraftFieldName,
) {
  if (!getFieldValue(formData, name).trim()) {
    throw new MotorPublicationFormError(`${name} est obligatoire.`, name);
  }
}

function parseNullableText(formData: Pick<FormData, "get">, name: string) {
  const value = getFieldValue(formData, name).trim();

  return value.length > 0 ? value : null;
}

function parseOptionalStrictNumber(
  formData: Pick<FormData, "get">,
  name: MotorDraftFieldName,
) {
  const value = getFieldValue(formData, name).trim();

  if (!value) {
    return undefined;
  }

  const isInteger = INTEGER_SPECIFICATION_FIELDS.has(name);
  const pattern = isInteger ? /^-?\d+$/ : /^-?(?:\d+(?:\.\d+)?|\.\d+)$/;

  if (!pattern.test(value)) {
    throw new MotorPublicationFormError(`${name} doit être un nombre valide.`, name);
  }

  const parsed = Number(value);

  if (!Number.isFinite(parsed)) {
    throw new MotorPublicationFormError(`${name} doit être un nombre fini.`, name);
  }

  if (isInteger && !Number.isInteger(parsed)) {
    throw new MotorPublicationFormError(
      `${name} doit être un nombre entier.`,
      name,
    );
  }

  return parsed;
}

function assignSpecificationOverride(
  specifications: NonNullable<MotorPublicationDraftOverrides["specifications"]>,
  name: keyof MotorSpecifications,
  value: string | number,
) {
  Object.assign(specifications, { [name]: value });
}

export function parseMotorPublicationQualityAcknowledgements(
  formData: Pick<FormData, "getAll">,
): MotorPublicationQualityAcknowledgement[] {
  return formData
    .getAll("qualityWarningAcknowledgement")
    .filter((value): value is string => typeof value === "string")
    .map((value) => {
      let parsed: unknown;

      try {
        parsed = JSON.parse(value);
      } catch {
        throw new MotorPublicationFormError(
          "Confirmation qualité invalide.",
          "qualityWarningAcknowledgement",
        );
      }

      if (
        typeof parsed !== "object" ||
        parsed === null ||
        !("code" in parsed) ||
        !("fingerprint" in parsed) ||
        typeof parsed.code !== "string" ||
        typeof parsed.fingerprint !== "string" ||
        !MOTOR_PUBLICATION_QUALITY_WARNING_CODES.includes(
          parsed.code as (typeof MOTOR_PUBLICATION_QUALITY_WARNING_CODES)[number],
        )
      ) {
        throw new MotorPublicationFormError(
          "Confirmation qualité invalide.",
          "qualityWarningAcknowledgement",
        );
      }

      return {
        code: parsed.code as MotorPublicationQualityAcknowledgement["code"],
        fingerprint: parsed.fingerprint,
      };
    });
}

export function parseMotorPublicationDraftOverrides(
  formData: Pick<FormData, "get">,
  {
    mode = "partial",
  }: {
    mode?: "partial" | "strict";
  } = {},
): MotorPublicationDraftOverrides {
  if (mode === "strict") {
    for (const name of [
      "brand",
      "model",
      "slug",
      "stator_width_mm",
      "stator_height_mm",
      "kv",
      "mount_pattern_mm",
      "propeller_mount_type",
      "shaft_diameter_mm",
      "motor_weight_grams",
      "min_battery_cells",
      "max_battery_cells",
    ] as const satisfies readonly MotorDraftFieldName[]) {
      assertStrictRequiredField(formData, name);
    }
  }

  const specifications: NonNullable<
    MotorPublicationDraftOverrides["specifications"]
  > = {};
  const overrides: MotorPublicationDraftOverrides = {};
  const brand = parseOptionalRequiredText(formData, "brand");
  const model = parseOptionalRequiredText(formData, "model");
  const slug = parseOptionalRequiredText(formData, "slug");
  const mountPattern = parseOptionalRequiredText(formData, "mount_pattern_mm");
  const propellerMountType = parseOptionalRequiredText(
    formData,
    "propeller_mount_type",
  );

  if (brand) overrides.brand = brand;
  if (model) overrides.model = model;
  if (slug) overrides.slug = slug;

  overrides.description = parseNullableText(formData, "description");
  overrides.imageUrl = parseNullableText(formData, "imageUrl");

  for (const name of NUMERIC_SPECIFICATION_FIELDS) {
    const value = parseOptionalStrictNumber(formData, name);

    if (value !== undefined) {
      assignSpecificationOverride(
        specifications,
        name as keyof MotorSpecifications,
        value,
      );
    }
  }

  if (mountPattern) {
    specifications.mount_pattern_mm = mountPattern;
  }

  if (propellerMountType) {
    specifications.propeller_mount_type = propellerMountType;
  }

  if (Object.keys(specifications).length > 0) {
    overrides.specifications = specifications;
  }

  return overrides;
}

export function createIdleMotorPublicationDraftActionState(
  draft: MotorProviderProductPublicationDraft,
  qualityAssessment: MotorPublicationQualityAssessment | null = null,
): MotorPublicationDraftActionState {
  return {
    status: "idle",
    draft: createMotorPublicationDraftViewModel(draft, qualityAssessment),
    message: null,
    publication: null,
  };
}
