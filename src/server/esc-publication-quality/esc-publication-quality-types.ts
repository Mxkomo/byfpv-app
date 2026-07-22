import type { BuilderComponentRouteSlug } from "../../features/builder/builder-component-routes";
import type {
  FpvProductCategory,
  ProductClassificationConfidence,
} from "../product-classification/fpv-product-classifier";
import type { EscSpecs } from "../product-spec-extraction/product-spec-types";
import type { EscProviderProductPublicationDraft } from "../provider-publication-readiness/esc-publication-draft";

export const ESC_PUBLICATION_QUALITY_BLOCKER_CODES = [
  "category-title-conflict",
  "placeholder-brand",
  "brand-copies-slug",
  "placeholder-model",
  "placeholder-esc-type",
  "placeholder-mount-pattern",
  "placeholder-firmware",
  "placeholder-power-connector-type",
  "invalid-ready-draft",
] as const;

export const ESC_PUBLICATION_QUALITY_WARNING_CODES = [
  "missing-esc-title-signal",
  "classification-unknown",
  "confirmed-value-differs-from-extraction",
] as const;

export const ESC_PUBLICATION_QUALITY_ISSUE_CODES = [
  ...ESC_PUBLICATION_QUALITY_BLOCKER_CODES,
  ...ESC_PUBLICATION_QUALITY_WARNING_CODES,
] as const;

export type EscPublicationQualityBlockerCode =
  (typeof ESC_PUBLICATION_QUALITY_BLOCKER_CODES)[number];
export type EscPublicationQualityWarningCode =
  (typeof ESC_PUBLICATION_QUALITY_WARNING_CODES)[number];
export type EscPublicationQualityIssueCode =
  (typeof ESC_PUBLICATION_QUALITY_ISSUE_CODES)[number];
export type EscPublicationQualityIssueSeverity = "blocking" | "warning";
export type EscPublicationQualityIssueDetail =
  | string
  | number
  | boolean
  | null
  | readonly string[];

type EscPublicationQualityIssueBase = {
  code: EscPublicationQualityIssueCode;
  severity: EscPublicationQualityIssueSeverity;
  message: string;
  fields: readonly string[];
  details: Readonly<Record<string, EscPublicationQualityIssueDetail>>;
};

export type EscPublicationQualityBlocker = EscPublicationQualityIssueBase & {
  code: EscPublicationQualityBlockerCode;
  severity: "blocking";
  fingerprint: null;
};

export type EscPublicationQualityWarning = EscPublicationQualityIssueBase & {
  code: EscPublicationQualityWarningCode;
  severity: "warning";
  fingerprint: string;
};

export type EscPublicationQualityIssue =
  | EscPublicationQualityBlocker
  | EscPublicationQualityWarning;

export type EscPublicationQualityAcknowledgement = {
  code: EscPublicationQualityWarningCode;
  fingerprint: string;
};

export type EscPublicationQualityAssessment = {
  blockers: readonly EscPublicationQualityBlocker[];
  warnings: readonly EscPublicationQualityWarning[];
  acknowledgedWarnings: readonly EscPublicationQualityWarning[];
  unacknowledgedWarnings: readonly EscPublicationQualityWarning[];
  staleAcknowledgements: readonly EscPublicationQualityAcknowledgement[];
  canProceedToPublicationValidation: boolean;
};

export type EvaluateEscPublicationQualityInput = {
  providerTitle: string | null;
  classification?: {
    category: FpvProductCategory | string;
    confidence: ProductClassificationConfidence;
  } | null;
  draft: EscProviderProductPublicationDraft;
  extraction: {
    extractorVersion: string;
    category: BuilderComponentRouteSlug;
    specifications: EscSpecs;
  } | null;
  acknowledgedWarnings?: readonly EscPublicationQualityAcknowledgement[];
};
