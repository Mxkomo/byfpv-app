import type { BuilderComponentRouteSlug } from "../../features/builder/builder-component-routes";
import type {
  FpvProductCategory,
  ProductClassificationConfidence,
} from "../product-classification/fpv-product-classifier";
import type { FpvCameraSpecs } from "../product-spec-extraction/product-spec-types";
import type { FpvCameraProviderProductPublicationDraft } from "../provider-publication-readiness/fpv-camera-publication-draft";

export const FPV_CAMERA_PUBLICATION_QUALITY_BLOCKER_CODES = [
  "category-title-conflict",
  "placeholder-brand",
  "brand-copies-slug",
  "placeholder-model",
  "placeholder-video-system",
  "invalid-ready-draft",
] as const;

export const FPV_CAMERA_PUBLICATION_QUALITY_WARNING_CODES = [
  "missing-fpv-camera-title-signal",
  "classification-unknown",
  "confirmed-value-differs-from-extraction",
] as const;

export const FPV_CAMERA_PUBLICATION_QUALITY_ISSUE_CODES = [
  ...FPV_CAMERA_PUBLICATION_QUALITY_BLOCKER_CODES,
  ...FPV_CAMERA_PUBLICATION_QUALITY_WARNING_CODES,
] as const;

export type FpvCameraPublicationQualityBlockerCode =
  (typeof FPV_CAMERA_PUBLICATION_QUALITY_BLOCKER_CODES)[number];

export type FpvCameraPublicationQualityWarningCode =
  (typeof FPV_CAMERA_PUBLICATION_QUALITY_WARNING_CODES)[number];

export type FpvCameraPublicationQualityIssueCode =
  (typeof FPV_CAMERA_PUBLICATION_QUALITY_ISSUE_CODES)[number];

export type FpvCameraPublicationQualityIssueSeverity = "blocking" | "warning";

export type FpvCameraPublicationQualityIssueDetail =
  | string
  | number
  | boolean
  | null
  | readonly string[];

type FpvCameraPublicationQualityIssueBase = {
  code: FpvCameraPublicationQualityIssueCode;
  severity: FpvCameraPublicationQualityIssueSeverity;
  message: string;
  fields: readonly string[];
  details: Readonly<Record<string, FpvCameraPublicationQualityIssueDetail>>;
};

export type FpvCameraPublicationQualityBlocker =
  FpvCameraPublicationQualityIssueBase & {
    code: FpvCameraPublicationQualityBlockerCode;
    severity: "blocking";
    fingerprint: null;
  };

export type FpvCameraPublicationQualityWarning =
  FpvCameraPublicationQualityIssueBase & {
    code: FpvCameraPublicationQualityWarningCode;
    severity: "warning";
    fingerprint: string;
  };

export type FpvCameraPublicationQualityIssue =
  | FpvCameraPublicationQualityBlocker
  | FpvCameraPublicationQualityWarning;

export type FpvCameraPublicationQualityAcknowledgement = {
  code: FpvCameraPublicationQualityWarningCode;
  fingerprint: string;
};

export type FpvCameraPublicationQualityAssessment = {
  blockers: readonly FpvCameraPublicationQualityBlocker[];
  warnings: readonly FpvCameraPublicationQualityWarning[];
  acknowledgedWarnings: readonly FpvCameraPublicationQualityWarning[];
  unacknowledgedWarnings: readonly FpvCameraPublicationQualityWarning[];
  staleAcknowledgements: readonly FpvCameraPublicationQualityAcknowledgement[];
  canProceedToPublicationValidation: boolean;
};

export type EvaluateFpvCameraPublicationQualityInput = {
  providerTitle: string | null;
  classification?: {
    category: FpvProductCategory | string;
    confidence: ProductClassificationConfidence;
  } | null;
  draft: FpvCameraProviderProductPublicationDraft;
  extraction: {
    extractorVersion: string;
    category: BuilderComponentRouteSlug;
    specifications: FpvCameraSpecs;
  } | null;
  acknowledgedWarnings?: readonly FpvCameraPublicationQualityAcknowledgement[];
};
