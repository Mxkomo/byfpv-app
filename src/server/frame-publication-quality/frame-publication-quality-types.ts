import type { BuilderComponentRouteSlug } from "../../features/builder/builder-component-routes";
import type { FrameProviderProductPublicationDraft } from "../provider-publication-readiness/frame-publication-draft";
import type {
  FpvProductCategory,
  ProductClassificationConfidence,
} from "../product-classification/fpv-product-classifier";
import type { FrameSpecs } from "../product-spec-extraction/product-spec-types";

export const FRAME_PUBLICATION_QUALITY_BLOCKER_CODES = [
  "category-title-conflict",
  "placeholder-brand",
  "brand-copies-slug",
  "placeholder-model",
  "placeholder-motor-mount-pattern",
  "placeholder-stack-mount-pattern",
  "placeholder-frame-format",
  "invalid-ready-draft",
] as const;

export const FRAME_PUBLICATION_QUALITY_WARNING_CODES = [
  "missing-frame-title-signal",
  "classification-unknown",
  "confirmed-value-differs-from-extraction",
] as const;

export const FRAME_PUBLICATION_QUALITY_ISSUE_CODES = [
  ...FRAME_PUBLICATION_QUALITY_BLOCKER_CODES,
  ...FRAME_PUBLICATION_QUALITY_WARNING_CODES,
] as const;

export type FramePublicationQualityBlockerCode =
  (typeof FRAME_PUBLICATION_QUALITY_BLOCKER_CODES)[number];

export type FramePublicationQualityWarningCode =
  (typeof FRAME_PUBLICATION_QUALITY_WARNING_CODES)[number];

export type FramePublicationQualityIssueCode =
  (typeof FRAME_PUBLICATION_QUALITY_ISSUE_CODES)[number];

export type FramePublicationQualityIssueSeverity = "blocking" | "warning";

export type FramePublicationQualityIssueDetail =
  | string
  | number
  | boolean
  | null
  | readonly string[];

type FramePublicationQualityIssueBase = {
  code: FramePublicationQualityIssueCode;
  severity: FramePublicationQualityIssueSeverity;
  message: string;
  fields: readonly string[];
  details: Readonly<Record<string, FramePublicationQualityIssueDetail>>;
};

export type FramePublicationQualityBlocker =
  FramePublicationQualityIssueBase & {
    code: FramePublicationQualityBlockerCode;
    severity: "blocking";
    fingerprint: null;
  };

export type FramePublicationQualityWarning =
  FramePublicationQualityIssueBase & {
    code: FramePublicationQualityWarningCode;
    severity: "warning";
    fingerprint: string;
  };

export type FramePublicationQualityIssue =
  | FramePublicationQualityBlocker
  | FramePublicationQualityWarning;

export type FramePublicationQualityAcknowledgement = {
  code: FramePublicationQualityWarningCode;
  fingerprint: string;
};

export type FramePublicationQualityAssessment = {
  blockers: readonly FramePublicationQualityBlocker[];
  warnings: readonly FramePublicationQualityWarning[];
  acknowledgedWarnings: readonly FramePublicationQualityWarning[];
  unacknowledgedWarnings: readonly FramePublicationQualityWarning[];
  staleAcknowledgements: readonly FramePublicationQualityAcknowledgement[];
  canProceedToPublicationValidation: boolean;
};

export type EvaluateFramePublicationQualityInput = {
  providerTitle: string | null;
  reviewedCategory?: "frame" | null;
  classification?: {
    category: FpvProductCategory;
    confidence: ProductClassificationConfidence;
  } | null;
  draft: FrameProviderProductPublicationDraft;
  extraction: {
    extractorVersion: string;
    category: BuilderComponentRouteSlug;
    specifications: FrameSpecs;
  } | null;
  acknowledgedWarnings?: readonly FramePublicationQualityAcknowledgement[];
};
