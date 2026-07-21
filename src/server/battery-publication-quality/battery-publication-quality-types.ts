import type { BuilderComponentRouteSlug } from "../../features/builder/builder-component-routes";
import type {
  FpvProductCategory,
  ProductClassificationConfidence,
} from "../product-classification/fpv-product-classifier";
import type { BatterySpecs } from "../product-spec-extraction/product-spec-types";
import type { BatteryProviderProductPublicationDraft } from "../provider-publication-readiness/battery-publication-draft";

export const BATTERY_PUBLICATION_QUALITY_BLOCKER_CODES = [
  "category-title-conflict",
  "placeholder-brand",
  "brand-copies-slug",
  "placeholder-model",
  "placeholder-chemistry",
  "placeholder-connector-type",
  "invalid-ready-draft",
] as const;

export const BATTERY_PUBLICATION_QUALITY_WARNING_CODES = [
  "missing-battery-title-signal",
  "classification-unknown",
  "confirmed-value-differs-from-extraction",
] as const;

export const BATTERY_PUBLICATION_QUALITY_ISSUE_CODES = [
  ...BATTERY_PUBLICATION_QUALITY_BLOCKER_CODES,
  ...BATTERY_PUBLICATION_QUALITY_WARNING_CODES,
] as const;

export type BatteryPublicationQualityBlockerCode =
  (typeof BATTERY_PUBLICATION_QUALITY_BLOCKER_CODES)[number];

export type BatteryPublicationQualityWarningCode =
  (typeof BATTERY_PUBLICATION_QUALITY_WARNING_CODES)[number];

export type BatteryPublicationQualityIssueCode =
  (typeof BATTERY_PUBLICATION_QUALITY_ISSUE_CODES)[number];

export type BatteryPublicationQualityIssueSeverity = "blocking" | "warning";

export type BatteryPublicationQualityIssueDetail =
  | string
  | number
  | boolean
  | null
  | readonly string[];

type BatteryPublicationQualityIssueBase = {
  code: BatteryPublicationQualityIssueCode;
  severity: BatteryPublicationQualityIssueSeverity;
  message: string;
  fields: readonly string[];
  details: Readonly<Record<string, BatteryPublicationQualityIssueDetail>>;
};

export type BatteryPublicationQualityBlocker =
  BatteryPublicationQualityIssueBase & {
    code: BatteryPublicationQualityBlockerCode;
    severity: "blocking";
    fingerprint: null;
  };

export type BatteryPublicationQualityWarning =
  BatteryPublicationQualityIssueBase & {
    code: BatteryPublicationQualityWarningCode;
    severity: "warning";
    fingerprint: string;
  };

export type BatteryPublicationQualityIssue =
  | BatteryPublicationQualityBlocker
  | BatteryPublicationQualityWarning;

export type BatteryPublicationQualityAcknowledgement = {
  code: BatteryPublicationQualityWarningCode;
  fingerprint: string;
};

export type BatteryPublicationQualityAssessment = {
  blockers: readonly BatteryPublicationQualityBlocker[];
  warnings: readonly BatteryPublicationQualityWarning[];
  acknowledgedWarnings: readonly BatteryPublicationQualityWarning[];
  unacknowledgedWarnings: readonly BatteryPublicationQualityWarning[];
  staleAcknowledgements: readonly BatteryPublicationQualityAcknowledgement[];
  canProceedToPublicationValidation: boolean;
};

export type EvaluateBatteryPublicationQualityInput = {
  providerTitle: string | null;
  classification?: {
    category: FpvProductCategory | string;
    confidence: ProductClassificationConfidence;
  } | null;
  draft: BatteryProviderProductPublicationDraft;
  extraction: {
    extractorVersion: string;
    category: BuilderComponentRouteSlug;
    specifications: BatterySpecs;
  } | null;
  acknowledgedWarnings?: readonly BatteryPublicationQualityAcknowledgement[];
};
