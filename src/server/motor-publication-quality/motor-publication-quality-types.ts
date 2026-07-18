import type { MotorSpecs } from "../product-spec-extraction/product-spec-types";
import type {
  FpvProductCategory,
  ProductClassificationConfidence,
} from "../product-classification/fpv-product-classifier";
import type { MotorProviderProductPublicationDraft } from "../provider-publication-readiness/motor-publication-draft";

export const MOTOR_PUBLICATION_QUALITY_BLOCKER_CODES = [
  "category-title-conflict",
  "placeholder-brand",
  "brand-copies-slug",
  "placeholder-model",
  "placeholder-mount-pattern",
  "placeholder-propeller-mount-type",
  "invalid-ready-draft",
] as const;

export const MOTOR_PUBLICATION_QUALITY_WARNING_CODES = [
  "missing-motor-title-signal",
  "classification-unknown",
  "suspicious-uniform-numeric-values",
  "confirmed-value-differs-from-extraction",
] as const;

export const MOTOR_PUBLICATION_QUALITY_ISSUE_CODES = [
  ...MOTOR_PUBLICATION_QUALITY_BLOCKER_CODES,
  ...MOTOR_PUBLICATION_QUALITY_WARNING_CODES,
] as const;

export type MotorPublicationQualityBlockerCode =
  (typeof MOTOR_PUBLICATION_QUALITY_BLOCKER_CODES)[number];

export type MotorPublicationQualityWarningCode =
  (typeof MOTOR_PUBLICATION_QUALITY_WARNING_CODES)[number];

export type MotorPublicationQualityIssueCode =
  (typeof MOTOR_PUBLICATION_QUALITY_ISSUE_CODES)[number];

export type MotorPublicationQualityIssueSeverity =
  | "blocking"
  | "warning";

export type MotorPublicationQualityIssueDetail =
  | string
  | number
  | boolean
  | null
  | readonly string[];

type MotorPublicationQualityIssueBase = {
  code: MotorPublicationQualityIssueCode;
  severity: MotorPublicationQualityIssueSeverity;
  message: string;
  fields: readonly string[];
  details: Readonly<Record<string, MotorPublicationQualityIssueDetail>>;
};

export type MotorPublicationQualityBlocker =
  MotorPublicationQualityIssueBase & {
    code: MotorPublicationQualityBlockerCode;
    severity: "blocking";
    fingerprint: null;
  };

export type MotorPublicationQualityWarning =
  MotorPublicationQualityIssueBase & {
    code: MotorPublicationQualityWarningCode;
    severity: "warning";
    fingerprint: string;
  };

export type MotorPublicationQualityIssue =
  | MotorPublicationQualityBlocker
  | MotorPublicationQualityWarning;

export type MotorPublicationQualityAcknowledgement = {
  code: MotorPublicationQualityWarningCode;
  fingerprint: string;
};

export type MotorPublicationQualityAssessment = {
  blockers: readonly MotorPublicationQualityBlocker[];
  warnings: readonly MotorPublicationQualityWarning[];
  acknowledgedWarnings: readonly MotorPublicationQualityWarning[];
  unacknowledgedWarnings: readonly MotorPublicationQualityWarning[];
  staleAcknowledgements: readonly MotorPublicationQualityAcknowledgement[];
  canProceedToPublicationValidation: boolean;
};

export type EvaluateMotorPublicationQualityInput = {
  providerTitle: string | null;
  classification?: {
    category: FpvProductCategory | string;
    confidence: ProductClassificationConfidence;
  } | null;
  draft: MotorProviderProductPublicationDraft;
  extraction: {
    specifications: MotorSpecs;
  } | null;
  acknowledgedWarnings?: readonly MotorPublicationQualityAcknowledgement[];
};
