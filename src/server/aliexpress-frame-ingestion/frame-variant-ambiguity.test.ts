import { describe, expect, it } from "vitest";
import { analyzeFrameProviderVariantAmbiguity } from "./frame-variant-ambiguity";

const FRAME_CLASSIFICATION = {
  category: "frame" as const,
  confidence: "high" as const,
  score: 90,
  reasons: [],
};

function analyze(title: string) {
  return analyzeFrameProviderVariantAmbiguity({
    title,
    classification: FRAME_CLASSIFICATION,
  });
}

describe("Frame commercial configuration ambiguity", () => {
  it("detects the real GEPRC DC and Wide X listing as commercially ambiguous", () => {
    const result = analyze(
      "Kit de cadre GEPRC Mark5 O4 Air Unit Pro DC Wide X Arm 5 pouces en fibre de carbone pour drone de course FPV numérique HD DJI",
    );

    expect(result.detectedCommercialConfigurations).toEqual(["dc", "wide-x"]);
    expect(result.ambiguities).toContain(
      "multiple-commercial-frame-configurations",
    );
    expect(result.detectedFormats).toEqual([]);
  });

  it.each([
    ["Mark5 DC frame", "dc"],
    ["GEPRC Mark5 O4 Pro DC", "dc"],
    ["O4 Pro DC frame", "dc"],
    ["DC 5 inch frame", "dc"],
    ["frame DC", "dc"],
    ["GEPRC Mark5 Wide X 5 inch frame", "wide-x"],
    ["GEPRC Mark5 Wide-X 5 inch frame", "wide-x"],
    ["GEPRC Mark5 WideX 5 inch frame", "wide-x"],
    ["GEPRC Mark5 frame X Wide", "wide-x"],
  ])("detects one contextual commercial configuration in %s", (title, expected) => {
    const result = analyze(title);

    expect(result.detectedCommercialConfigurations).toEqual([expected]);
    expect(result.ambiguities).not.toContain(
      "multiple-commercial-frame-configurations",
    );
  });

  it("does not treat electrical DC terminology as a Frame configuration", () => {
    const result = analyze("DC voltage regulator for FPV drone");

    expect(result.detectedCommercialConfigurations).toEqual([]);
  });

  it("preserves canonical format ambiguity independently", () => {
    const result = analyze("Frame true-X deadcat");

    expect(result.detectedFormats).toEqual(["deadcat", "true-x"]);
    expect(result.ambiguities).toContain("multiple-frame-formats");
  });

  it("sorts and deduplicates repeated commercial labels", () => {
    const result = analyze("GEPRC Mark5 DC DC frame Wide X Wide-X WideX");

    expect(result.detectedCommercialConfigurations).toEqual(["dc", "wide-x"]);
  });
});
