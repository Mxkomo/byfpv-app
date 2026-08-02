import { describe, expect, it } from "vitest";
import { analyzeFrameProviderVariantAmbiguity } from "../aliexpress-frame-ingestion/frame-variant-ambiguity";
import {
  evaluateFrameCommercialConfigurationResolutionFreshness,
  unresolvedFrameVariantAmbiguities,
} from "./frame-commercial-configuration-resolution";
import type { FrameCommercialConfigurationResolution } from "./frame-commercial-configuration-resolution-types";

function analysis(title = "GEPRC Mark5 DC Wide X 5 inch frame") {
  return analyzeFrameProviderVariantAmbiguity({
    title,
    classification: {
      category: "frame",
      confidence: "high",
      score: 90,
      reasons: [],
    },
  });
}

function resolution(
  selectedConfiguration: "dc" | "wide-x" = "wide-x",
): FrameCommercialConfigurationResolution {
  const base = {
    providerProductId: "provider-1",
    revision: 1,
    selectedConfiguration,
    detectedConfigurations: ["dc", "wide-x"] as const,
    sourceSnapshotId: "snapshot-1",
    analyzerVersion: "frame-commercial-config-v1",
    createdBy: "review-manual-frame-configuration",
    createdAt: new Date("2026-08-02T10:00:00Z"),
  };
  return {
    ...base,
    updatedAt: base.createdAt,
    currentEvent: { id: "event-1", ...base },
  };
}

function freshness(
  current: FrameCommercialConfigurationResolution | null,
  currentAnalysis = analysis(),
) {
  return evaluateFrameCommercialConfigurationResolutionFreshness({
    providerProductId: "provider-1",
    sourceSnapshotId: "snapshot-1",
    analysis: currentAnalysis,
    resolution: current,
  });
}

describe("Frame commercial configuration resolution freshness", () => {
  it.each(["dc", "wide-x"] as const)(
    "accepts a fresh %s resolution",
    (configuration) => {
      expect(freshness(resolution(configuration))).toEqual({
        fresh: true,
        reasons: [],
      });
    },
  );

  it("rejects a selection no longer detected", () => {
    expect(
      freshness(resolution("dc"), analysis("GEPRC Wide X true-X deadcat frame"))
        .reasons,
    ).toContain("selection-not-detected");
  });

  it("rejects a stale snapshot", () => {
    expect(
      evaluateFrameCommercialConfigurationResolutionFreshness({
        providerProductId: "provider-1",
        sourceSnapshotId: "snapshot-2",
        analysis: analysis(),
        resolution: resolution(),
      }).reasons,
    ).toContain("stale-snapshot");
  });

  it("rejects an obsolete analyzer version", () => {
    expect(
      freshness({ ...resolution(), analyzerVersion: "legacy-v0" }).reasons,
    ).toContain("stale-analyzer-version");
  });

  it("rejects a changed detected list", () => {
    expect(
      freshness({
        ...resolution(),
        detectedConfigurations: ["wide-x"],
      }).reasons,
    ).toContain("detected-configurations-changed");
  });

  it("rejects a missing resolution", () => {
    expect(freshness(null).reasons).toContain("missing-resolution");
  });

  it("does not claim freshness when the listing has no commercial ambiguity", () => {
    expect(freshness(resolution(), analysis("GEPRC Mark5 Wide X frame")).reasons)
      .toContain("no-commercial-ambiguity");
  });

  it("only clears commercial ambiguity and preserves every other blocker", () => {
    const currentAnalysis = analysis(
      "GEPRC Mark5 DC Wide X true-X deadcat 3 inch 5 inch frame",
    );
    expect(
      unresolvedFrameVariantAmbiguities({
        analysis: currentAnalysis,
        resolutionFresh: true,
      }),
    ).toEqual(
      expect.arrayContaining(["multiple-prop-sizes", "multiple-frame-formats"]),
    );
  });
});
