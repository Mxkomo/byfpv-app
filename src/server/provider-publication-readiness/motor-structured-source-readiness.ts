import {
  MotorSpecificationsSchema,
} from "../../features/catalog/motor-specifications";
import { MotorExtractionSpecsSchema } from "../product-spec-extraction/product-spec-schemas";
import type { ProviderProductReviewStatus } from "../product-ingestion/product-ingestion-types";
import type { ProviderProductVariantResolutionStatus } from "../provider-product-variants/provider-product-variant-types";
import type { MotorVariantCandidate } from "../provider-product-variants/provider-product-variant-types";
import { findMotorResolvedCandidateStructuredSourceConflicts } from "../provider-product-variants/provider-product-variant-review-resolution";
import { motorStructuredSpecSourceDraftFromExtraction } from "../provider-product-structured-spec-source/provider-product-structured-spec-source";
import type { MotorStructuredSpecSourceDraft } from "../provider-product-structured-spec-source/provider-product-structured-spec-source-schema";
import {
  MOTOR_SPECIFICATION_FIELDS,
  type MotorSpecificationField,
} from "./motor-publication-draft";

export const MOTOR_PUBLICATION_SPECIFICATION_METADATA = Object.freeze({
  stator_width_mm: { label: "Largeur du stator", unit: "mm" },
  stator_height_mm: { label: "Hauteur du stator", unit: "mm" },
  kv: { label: "KV", unit: "KV" },
  mount_pattern_mm: { label: "Montage moteur", unit: null },
  propeller_mount_type: { label: "Montage hélice", unit: null },
  shaft_diameter_mm: { label: "Diamètre d’arbre", unit: "mm" },
  motor_weight_grams: { label: "Poids", unit: "g" },
  min_battery_cells: { label: "Batterie minimum", unit: "S" },
  max_battery_cells: { label: "Batterie maximum", unit: "S" },
} satisfies Readonly<
  Record<
    MotorSpecificationField,
    Readonly<{ label: string; unit: string | null }>
  >
>);

export type MotorStructuredSourceReadinessField = Readonly<{
  name: MotorSpecificationField;
  path: `specifications.${MotorSpecificationField}`;
  label: string;
  unit: string | null;
  status: "present" | "missing" | "invalid";
  value: string | null;
  suggestedValue: string | null;
}>;

export type MotorStructuredSourcePublicationReadiness = Readonly<{
  status: "ready-for-publication-preparation" | "blocked";
  technicalStatus: "complete" | "incomplete" | "invalid";
  fields: readonly MotorStructuredSourceReadinessField[];
  missingFields: readonly `specifications.${MotorSpecificationField}`[];
  invalidFields: readonly `specifications.${MotorSpecificationField}`[];
  blockers: readonly string[];
  variantReady: boolean;
  reviewReady: boolean;
}>;

function displayValue(value: unknown, unit: string | null) {
  if (typeof value === "number") {
    return unit === "KV" ? `${value} KV` : unit ? `${value} ${unit}` : String(value);
  }

  return typeof value === "string" ? value : null;
}

export function motorStructuredSourceDraftFromUnknownExtraction(
  extraction: unknown,
): MotorStructuredSpecSourceDraft {
  const parsed = MotorExtractionSpecsSchema.safeParse(extraction);

  return parsed.success
    ? motorStructuredSpecSourceDraftFromExtraction(parsed.data)
    : {};
}

export function evaluateMotorStructuredSourcePublicationReadiness({
  specifications,
  automaticSuggestions = {},
  variantResolutionStatus,
  resolvedCandidate = null,
  reviewStatus,
  reviewedCategory,
}: Readonly<{
  specifications: MotorStructuredSpecSourceDraft;
  automaticSuggestions?: MotorStructuredSpecSourceDraft;
  variantResolutionStatus: ProviderProductVariantResolutionStatus | null;
  resolvedCandidate?: MotorVariantCandidate | null;
  reviewStatus: ProviderProductReviewStatus;
  reviewedCategory: string | null;
}>): MotorStructuredSourcePublicationReadiness {
  const candidateConflicts = resolvedCandidate
    ? findMotorResolvedCandidateStructuredSourceConflicts({
        candidate: resolvedCandidate,
        specifications,
      })
    : [];
  const conflictingFields = new Set<MotorSpecificationField>(
    candidateConflicts.map((conflict) => conflict.field),
  );
  const fields = MOTOR_SPECIFICATION_FIELDS.map((name) => {
    const metadata = MOTOR_PUBLICATION_SPECIFICATION_METADATA[name];
    const value = specifications[name];
    const path = `specifications.${name}` as const;

    if (value === undefined) {
      return {
        name,
        path,
        ...metadata,
        status: "missing" as const,
        value: null,
        suggestedValue: displayValue(automaticSuggestions[name], metadata.unit),
      };
    }

    const parsed = MotorSpecificationsSchema.shape[name].safeParse(value);

    return {
      name,
      path,
      ...metadata,
      status:
        parsed.success && !conflictingFields.has(name)
          ? ("present" as const)
          : ("invalid" as const),
      value: displayValue(value, metadata.unit),
      suggestedValue: null,
    };
  });
  const missingFields = fields
    .filter((field) => field.status === "missing")
    .map((field) => field.path);
  const invalidFields = fields
    .filter((field) => field.status === "invalid")
    .map((field) => field.path);
  const fullSpecifications = MotorSpecificationsSchema.safeParse(specifications);
  const rangeInvalid =
    !fullSpecifications.success &&
    specifications.min_battery_cells !== undefined &&
    specifications.max_battery_cells !== undefined &&
    specifications.max_battery_cells < specifications.min_battery_cells;

  if (rangeInvalid) {
    const path = "specifications.max_battery_cells" as const;
    if (!invalidFields.includes(path)) {
      invalidFields.push(path);
    }
  }

  const technicalStatus =
    invalidFields.length > 0
      ? "invalid"
      : missingFields.length > 0
        ? "incomplete"
        : "complete";
  const variantReady =
    variantResolutionStatus === "resolved" ||
    variantResolutionStatus === "not-required";
  const reviewReady = reviewStatus === "approved" && reviewedCategory === "motor";
  const blockers = [
    ...(!variantReady
      ? [
          variantResolutionStatus === "ambiguous"
            ? "La variante fournisseur est ambiguë."
            : "La variante fournisseur n’est pas résolue.",
        ]
      : []),
    ...missingFields.map((path) => `${path} est manquant.`),
    ...invalidFields
      .filter(
        (path) =>
          !conflictingFields.has(
            path.replace("specifications.", "") as MotorSpecificationField,
          ),
      )
      .map((path) => `${path} est invalide.`),
    ...candidateConflicts.map((conflict) => conflict.message),
    ...(reviewStatus !== "approved" ? ["La revue humaine n’est pas approuvée."] : []),
    ...(reviewedCategory !== "motor"
      ? ["La catégorie revue doit être motor."]
      : []),
  ];

  return {
    status:
      technicalStatus === "complete" && variantReady && reviewReady
        ? "ready-for-publication-preparation"
        : "blocked",
    technicalStatus,
    fields,
    missingFields,
    invalidFields,
    blockers,
    variantReady,
    reviewReady,
  };
}
