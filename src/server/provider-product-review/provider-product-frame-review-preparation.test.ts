import { describe, expect, it } from "vitest";
import {
  analyzeFrameReviewVariants,
  frameReviewDraftFromExtraction,
  getFrameReviewApprovalBlockers,
  normalizeFrameReviewNumberList,
  normalizeFrameReviewPatternList,
} from "./provider-product-frame-review-preparation";

const CLASSIFICATION = {
  category: "frame",
  confidence: "high",
  score: 90,
  version: "rules-v3",
};

const VARIANT_ANALYSIS = analyzeFrameReviewVariants({
  title: "Mark4 frame 5 inch wheelbase 225 mm",
  classification: CLASSIFICATION,
});

function freshApprovalInput() {
  return {
    classificationCategory: "frame",
    productSourceSnapshotId: "snapshot-2",
    structuredSource: {
      category: "frame",
      sourceSnapshotId: "snapshot-2",
      currentExtractionId: "canonical-frame-1",
    },
    canonicalExtraction: {
      id: "canonical-frame-1",
      category: "frame",
      extractionOrigin: "structured-source" as const,
    },
    publicationExists: false,
    variantAnalysis: VARIANT_ANALYSIS,
  };
}

describe("Frame Review preparation", () => {
  it("prefills only the two fields supported by automatic evidence", () => {
    expect(
      frameReviewDraftFromExtraction({
        wheelbaseMm: {
          value: 225,
          confidence: "high",
          evidence: "empattement 225 mm",
        },
        supportedPropSizeIn: {
          value: 5,
          confidence: "high",
          evidence: "Mark4 5 pouces",
        },
      }),
    ).toEqual({ wheelbase_mm: 225, max_prop_size_inches: 5 });
  });

  it("normalizes, orders and deduplicates arrays", () => {
    expect(normalizeFrameReviewPatternList(["30.5 × 30.5", "20x20", "20*20"]))
      .toEqual(["20x20", "30.5x30.5"]);
    expect(normalizeFrameReviewNumberList([20, 19, 20])).toEqual([19, 20]);
    expect(normalizeFrameReviewPatternList(["stack 20x20"])).toBeNull();
    expect(normalizeFrameReviewNumberList([19, 0])).toBeNull();
  });

  it("blocks multiple technical variants but ignores cosmetic colors", () => {
    expect(
      analyzeFrameReviewVariants({
        title: "Frame 3 inch / 5 inch true-X deadcat wheelbase 180 mm 225 mm",
        classification: CLASSIFICATION,
      }).ambiguities,
    ).toEqual(expect.arrayContaining(["multiple-prop-sizes", "multiple-frame-formats"]));
    expect(
      analyzeFrameReviewVariants({
        title: "Mark4 frame 5 inch wheelbase 225 mm red or blue TPU",
        classification: CLASSIFICATION,
      }).ambiguities,
    ).toEqual([]);
  });

  it("requires an unambiguous canonical Frame source before approval", () => {
    expect(
      getFrameReviewApprovalBlockers({
        ...freshApprovalInput(),
        structuredSource: null,
      }),
    ).toContain("Créez et confirmez la source structurée Frame complète.");
    expect(getFrameReviewApprovalBlockers(freshApprovalInput())).toEqual([]);
  });

  it("blocks a source created from an obsolete provider snapshot", () => {
    expect(
      getFrameReviewApprovalBlockers({
        ...freshApprovalInput(),
        structuredSource: {
          ...freshApprovalInput().structuredSource,
          sourceSnapshotId: "snapshot-1",
        },
      }),
    ).toContain(
      "La source structurée Frame ne correspond plus aux données fournisseur courantes. Rechargez et reconfirmez les spécifications.",
    );
  });

  it.each([
    ["missing", null, "L’extraction canonique Frame est introuvable."],
    [
      "wrong category",
      {
        id: "canonical-frame-1",
        category: "motor",
        extractionOrigin: "structured-source" as const,
      },
      "L’extraction canonique appartient à une autre catégorie.",
    ],
    [
      "automatic origin",
      {
        id: "canonical-frame-1",
        category: "frame",
        extractionOrigin: "automatic" as const,
      },
      "L’extraction courante n’est pas issue de la source structurée Frame.",
    ],
  ])("blocks an invalid canonical extraction: %s", (_label, extraction, message) => {
    expect(
      getFrameReviewApprovalBlockers({
        ...freshApprovalInput(),
        canonicalExtraction: extraction,
      }),
    ).toContain(message);
  });

  it("still blocks an ambiguous variant with a fresh canonical source", () => {
    expect(
      getFrameReviewApprovalBlockers({
        ...freshApprovalInput(),
        variantAnalysis: analyzeFrameReviewVariants({
          title: "Frame 3 inch / 5 inch true-X deadcat",
          classification: CLASSIFICATION,
        }),
      }),
    ).toContain("Une variante technique fournisseur reste ambiguë.");
  });

  it("uses the shared commercial-configuration analysis in approval blockers", () => {
    const variantAnalysis = analyzeFrameReviewVariants({
      title:
        "Kit de cadre GEPRC Mark5 O4 Air Unit Pro DC Wide X Arm 5 pouces",
      classification: CLASSIFICATION,
    });

    expect(variantAnalysis.detectedCommercialConfigurations).toEqual([
      "dc",
      "wide-x",
    ]);
    expect(
      getFrameReviewApprovalBlockers({
        ...freshApprovalInput(),
        variantAnalysis,
      }),
    ).toContain("Une variante technique fournisseur reste ambiguë.");
  });

  it("accepts a fresh commercial resolution only when the source links its event", () => {
    const variantAnalysis = analyzeFrameReviewVariants({
      title: "GEPRC Mark5 DC Wide X 5 inch frame",
      classification: CLASSIFICATION,
    });
    const event = {
      id: "event-1",
      providerProductId: "provider-1",
      revision: 1,
      selectedConfiguration: "wide-x" as const,
      detectedConfigurations: ["dc", "wide-x"] as const,
      sourceSnapshotId: "snapshot-2",
      analyzerVersion: "frame-commercial-config-v1",
      createdBy: "review-manual-frame-configuration",
      createdAt: new Date("2026-08-02T00:00:00Z"),
    };
    const commercialResolution = {
      ...event,
      updatedAt: event.createdAt,
      currentEvent: event,
    };
    const base = {
      ...freshApprovalInput(),
      providerProductId: "provider-1",
      variantAnalysis,
      commercialResolution,
      structuredSource: {
        ...freshApprovalInput().structuredSource,
        frameConfigurationResolutionEventId: "event-1",
      },
    };

    expect(getFrameReviewApprovalBlockers(base)).toEqual([]);
    expect(
      getFrameReviewApprovalBlockers({
        ...base,
        structuredSource: {
          ...base.structuredSource,
          frameConfigurationResolutionEventId: null,
        },
      }),
    ).toContain(
      "La source structurée Frame doit être reconfirmée avec la résolution commerciale courante.",
    );
  });
});
