import type { BuilderComponentRouteSlug } from "../../features/builder/builder-component-routes";
import type {
  PropellerProviderProductPublicationDraft,
} from "../provider-publication-readiness";
import type { PropellerReadinessExtractionSource } from "../provider-publication-readiness/provider-publication-readiness-types";

export const PROPELLER_PUBLICATION_QUALITY_ISSUE_CODES = [
  "category-title-conflict",
  "placeholder-brand",
  "brand-copies-slug",
  "placeholder-material",
  "placeholder-mount-type",
  "missing-propeller-title-signal",
  "suspicious-uniform-numeric-values",
  "confirmed-value-differs-from-extraction",
] as const;

export type PropellerPublicationQualityIssueCode =
  (typeof PROPELLER_PUBLICATION_QUALITY_ISSUE_CODES)[number];

export type PropellerPublicationQualityIssueSeverity =
  | "blocking"
  | "warning";

export type PropellerPublicationQualityIssue = {
  code: PropellerPublicationQualityIssueCode;
  severity: PropellerPublicationQualityIssueSeverity;
  field: string | null;
  message: string;
  evidence: readonly string[];
};

export type PropellerPublicationQualityAssessment = {
  blockers: readonly PropellerPublicationQualityIssue[];
  warnings: readonly PropellerPublicationQualityIssue[];
  acknowledgedWarningCodes: readonly PropellerPublicationQualityIssueCode[];
  missingAcknowledgementCodes: readonly PropellerPublicationQualityIssueCode[];
  canPublish: boolean;
};

export type EvaluatePropellerPublicationQualityInput = {
  providerTitle: string | null;
  reviewedCategory: BuilderComponentRouteSlug | null;
  draft: PropellerProviderProductPublicationDraft;
  extraction: PropellerReadinessExtractionSource | null;
  acknowledgedWarningCodes?: readonly string[];
};
