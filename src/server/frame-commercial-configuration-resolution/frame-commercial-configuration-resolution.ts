import {
  FRAME_COMMERCIAL_CONFIGURATION_ANALYZER_VERSION,
  FRAME_COMMERCIAL_CONFIGURATIONS,
  type FrameCommercialConfiguration,
} from "../aliexpress-frame-ingestion/frame-variant-ambiguity";
import type {
  FrameCommercialConfigurationResolutionFreshnessInput,
} from "./frame-commercial-configuration-resolution-types";

export const FRAME_COMMERCIAL_CONFIGURATION_RESOLUTION_ORIGIN =
  "review-manual-frame-configuration" as const;

export type FrameCommercialConfigurationResolutionErrorCode =
  | "invalid-input"
  | "confirmation-required"
  | "stale-snapshot"
  | "stale-resolution"
  | "no-commercial-ambiguity"
  | "invalid-selection"
  | "unavailable"
  | "repository-error";

export class FrameCommercialConfigurationResolutionError extends Error {
  constructor(
    readonly code: FrameCommercialConfigurationResolutionErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "FrameCommercialConfigurationResolutionError";
  }
}

export function isFrameCommercialConfiguration(
  value: unknown,
): value is FrameCommercialConfiguration {
  return (
    typeof value === "string" &&
    FRAME_COMMERCIAL_CONFIGURATIONS.some((candidate) => candidate === value)
  );
}

function sameConfigurations(
  left: readonly FrameCommercialConfiguration[],
  right: readonly FrameCommercialConfiguration[],
) {
  return (
    left.length === right.length &&
    left.every((configuration, index) => configuration === right[index])
  );
}

export function evaluateFrameCommercialConfigurationResolutionFreshness(
  input: FrameCommercialConfigurationResolutionFreshnessInput,
) {
  const resolution = input.resolution;
  const detected = input.analysis.detectedCommercialConfigurations;
  const commercialAmbiguity = input.analysis.ambiguities.includes(
    "multiple-commercial-frame-configurations",
  );
  const reasons: string[] = [];

  if (!commercialAmbiguity || detected.length < 2) {
    reasons.push("no-commercial-ambiguity");
  }
  if (!resolution) {
    reasons.push("missing-resolution");
  } else {
    if (resolution.providerProductId !== input.providerProductId) {
      reasons.push("wrong-provider-product");
    }
    if (
      !input.sourceSnapshotId ||
      resolution.sourceSnapshotId !== input.sourceSnapshotId
    ) {
      reasons.push("stale-snapshot");
    }
    if (
      resolution.analyzerVersion !==
      FRAME_COMMERCIAL_CONFIGURATION_ANALYZER_VERSION
    ) {
      reasons.push("stale-analyzer-version");
    }
    if (!detected.includes(resolution.selectedConfiguration)) {
      reasons.push("selection-not-detected");
    }
    if (!sameConfigurations(resolution.detectedConfigurations, detected)) {
      reasons.push("detected-configurations-changed");
    }
    if (resolution.revision < 1 || !resolution.currentEvent?.id) {
      reasons.push("missing-current-event");
    }
  }

  return Object.freeze({
    fresh: reasons.length === 0,
    reasons: Object.freeze(reasons),
  });
}

export function unresolvedFrameVariantAmbiguities({
  analysis,
  resolutionFresh,
}: Readonly<{
  analysis: FrameCommercialConfigurationResolutionFreshnessInput["analysis"];
  resolutionFresh: boolean;
}>) {
  return Object.freeze(
    analysis.ambiguities.filter(
      (ambiguity) =>
        ambiguity !== "multiple-commercial-frame-configurations" ||
        !resolutionFresh,
    ),
  );
}
