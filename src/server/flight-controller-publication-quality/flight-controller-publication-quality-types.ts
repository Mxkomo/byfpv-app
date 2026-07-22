import type { BuilderComponentRouteSlug } from "../../features/builder/builder-component-routes";
import type {
  FpvProductCategory,
  ProductClassificationConfidence,
} from "../product-classification/fpv-product-classifier";
import type { FlightControllerSpecs } from "../product-spec-extraction/product-spec-types";
import type { FlightControllerProviderProductPublicationDraft } from "../provider-publication-readiness/flight-controller-publication-draft";

export const FLIGHT_CONTROLLER_PUBLICATION_QUALITY_BLOCKER_CODES = [
  "category-title-conflict",
  "placeholder-brand",
  "brand-copies-slug",
  "placeholder-model",
  "placeholder-controller-type",
  "placeholder-mcu",
  "placeholder-gyro",
  "placeholder-firmware",
  "placeholder-mount-pattern",
  "missing-required-specification",
  "invalid-numeric-specification",
  "invalid-battery-cell-range",
  "draft-not-ready",
  "invalid-ready-draft",
] as const;

export const FLIGHT_CONTROLLER_PUBLICATION_QUALITY_WARNING_CODES = [
  "missing-flight-controller-title-signal",
  "classification-unknown",
  "unconfirmed-mcu",
  "unconfirmed-gyro",
  "unconfirmed-mount-pattern",
  "confirmed-value-differs-from-extraction",
] as const;

export const FLIGHT_CONTROLLER_PUBLICATION_QUALITY_ISSUE_CODES = [
  ...FLIGHT_CONTROLLER_PUBLICATION_QUALITY_BLOCKER_CODES,
  ...FLIGHT_CONTROLLER_PUBLICATION_QUALITY_WARNING_CODES,
] as const;

export type FlightControllerPublicationQualityBlockerCode =
  (typeof FLIGHT_CONTROLLER_PUBLICATION_QUALITY_BLOCKER_CODES)[number];
export type FlightControllerPublicationQualityWarningCode =
  (typeof FLIGHT_CONTROLLER_PUBLICATION_QUALITY_WARNING_CODES)[number];
export type FlightControllerPublicationQualityIssueCode =
  (typeof FLIGHT_CONTROLLER_PUBLICATION_QUALITY_ISSUE_CODES)[number];
export type FlightControllerPublicationQualityIssueDetail =
  | string
  | number
  | boolean
  | null
  | readonly string[];

type FlightControllerPublicationQualityIssueBase = {
  code: FlightControllerPublicationQualityIssueCode;
  severity: "blocking" | "warning";
  message: string;
  fields: readonly string[];
  details: Readonly<
    Record<string, FlightControllerPublicationQualityIssueDetail>
  >;
};

export type FlightControllerPublicationQualityBlocker =
  FlightControllerPublicationQualityIssueBase & {
    code: FlightControllerPublicationQualityBlockerCode;
    severity: "blocking";
    fingerprint: null;
  };

export type FlightControllerPublicationQualityWarning =
  FlightControllerPublicationQualityIssueBase & {
    code: FlightControllerPublicationQualityWarningCode;
    severity: "warning";
    fingerprint: string;
  };

export type FlightControllerPublicationQualityIssue =
  | FlightControllerPublicationQualityBlocker
  | FlightControllerPublicationQualityWarning;

export type FlightControllerPublicationQualityAcknowledgement = {
  code: FlightControllerPublicationQualityWarningCode;
  fingerprint: string;
};

export type FlightControllerPublicationQualityAssessment = {
  blockers: readonly FlightControllerPublicationQualityBlocker[];
  warnings: readonly FlightControllerPublicationQualityWarning[];
  acknowledgedWarnings: readonly FlightControllerPublicationQualityWarning[];
  unacknowledgedWarnings: readonly FlightControllerPublicationQualityWarning[];
  staleAcknowledgements: readonly FlightControllerPublicationQualityAcknowledgement[];
  canProceedToPublicationValidation: boolean;
};

export type EvaluateFlightControllerPublicationQualityInput = {
  providerTitle: string | null;
  classification?: {
    category: FpvProductCategory | string;
    confidence: ProductClassificationConfidence;
  } | null;
  draft: FlightControllerProviderProductPublicationDraft;
  extraction: {
    extractorVersion: string;
    category: BuilderComponentRouteSlug;
    specifications: FlightControllerSpecs;
  } | null;
  acknowledgedWarnings?: readonly FlightControllerPublicationQualityAcknowledgement[];
};
