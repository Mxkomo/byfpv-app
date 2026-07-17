import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { FPV_PRODUCT_SPEC_EXTRACTOR_VERSION } from "../product-spec-extraction/product-spec-extractor";
import {
  preparePropellerPublicationDraft,
  type PropellerPublicationDraftOverrides,
} from "../provider-publication-readiness";
import { PropellerPublicationQualityError } from "./propeller-publication-quality-errors";
import { evaluatePropellerPublicationQuality } from "./evaluate-propeller-publication-quality";

function overrides(
  partial: Partial<PropellerPublicationDraftOverrides> = {},
): PropellerPublicationDraftOverrides {
  return {
    brand: "HQProp",
    model: "Ethix S5",
    slug: "hqprop-ethix-s5",
    description: null,
    imageUrl: null,
    specifications: {
      diameter_inches: 5,
      pitch_inches: 4.3,
      blade_count: 3,
      shaft_hole_mm: 5,
      hub_thickness_mm: 6,
      propeller_weight_grams: 4.2,
      material: "polycarbonate",
      mount_type: "t-mount",
      ...partial.specifications,
    },
    ...partial,
  };
}

function extraction({
  bladeConfidence = "high",
}: {
  bladeConfidence?: "high" | "medium" | "low";
} = {}) {
  return {
    extractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
    category: "propeller" as const,
    specifications: {
      diameterIn: { value: 5, confidence: "high" as const, evidence: "5 inch" },
      pitchIn: { value: 4.3, confidence: "medium" as const, evidence: "4.3 pitch" },
      bladeCount: { value: 3, confidence: bladeConfidence, evidence: "3 blades" },
    },
  };
}

function draft({
  title = "HQProp 5x4.3x3 propeller",
  inputOverrides = overrides(),
}: {
  title?: string | null;
  inputOverrides?: PropellerPublicationDraftOverrides;
} = {}) {
  return preparePropellerPublicationDraft({
    providerProduct: {
      id: "provider-product-1",
      reviewStatus: "approved",
      reviewedCategory: "propeller",
      title,
      imageUrl: null,
    },
    extraction: extraction(),
    overrides: inputOverrides,
  });
}

function assess({
  title = "HQProp 5x4.3x3 propeller",
  inputOverrides = overrides(),
  acknowledgedWarningCodes = [],
  inputExtraction = extraction(),
}: {
  title?: string | null;
  inputOverrides?: PropellerPublicationDraftOverrides;
  acknowledgedWarningCodes?: readonly string[];
  inputExtraction?: ReturnType<typeof extraction>;
} = {}) {
  return evaluatePropellerPublicationQuality({
    providerTitle: title,
    reviewedCategory: "propeller",
    draft: draft({ title, inputOverrides }),
    extraction: inputExtraction,
    acknowledgedWarningCodes,
  });
}

function codes(result: ReturnType<typeof assess>) {
  return [...result.blockers, ...result.warnings].map((issue) => issue.code);
}

describe("propeller publication quality classification and title", () => {
  it("accepts a coherent propeller title without blockers", () => {
    expect(assess().blockers).toHaveLength(0);
  });

  it("blocks a strong frame title conflict", () => {
    expect(codes(assess({ title: "5 inch freestyle carbon frame kit" }))).toContain(
      "category-title-conflict",
    );
  });

  it("blocks a strong motor title conflict", () => {
    expect(codes(assess({ title: "2207 brushless motor 1750kv" }))).toContain(
      "category-title-conflict",
    );
  });

  it("blocks any high-confidence canonical non-propeller title conflict", () => {
    expect(codes(assess({ title: "5.8g vtx video transmitter 800mw" }))).toContain(
      "category-title-conflict",
    );
  });

  it("warns on generic titles without propeller signals", () => {
    const result = assess({ title: "FPV spare parts" });

    expect(codes(result)).toContain(
      "missing-propeller-title-signal",
    );
    expect(result.blockers).toHaveLength(0);
  });

  it("includes the detected category in title conflicts", () => {
    const blocker = assess({ title: "5 inch racing frame kit" }).blockers[0];

    expect(blocker?.message).toContain("frame");
  });

  it("includes deterministic title conflict evidence", () => {
    const first = assess({ title: "2207 brushless motor 1750kv" }).blockers[0];
    const second = assess({ title: "2207 brushless motor 1750kv" }).blockers[0];

    expect(first?.evidence).toEqual(second?.evidence);
    expect(first?.evidence.length).toBeGreaterThan(0);
  });

  it("never mutates reviewedCategory", () => {
    const result = assess({ title: "5 inch freestyle frame kit" });

    expect(result.blockers[0]?.code).toBe("category-title-conflict");
    expect(draft({ title: "5 inch freestyle frame kit" }).reviewedCategory).toBe(
      "propeller",
    );
  });
});

describe("propeller publication quality placeholders", () => {
  it("accepts valid brands", () => {
    expect(codes(assess({ inputOverrides: overrides({ brand: "Gemfan" }) }))).not.toContain(
      "placeholder-brand",
    );
  });

  it("blocks placeholder brands", () => {
    expect(codes(assess({ inputOverrides: overrides({ brand: "todo" }) }))).toContain(
      "placeholder-brand",
    );
  });

  it("blocks numeric brands", () => {
    expect(codes(assess({ inputOverrides: overrides({ brand: "12345" }) }))).toContain(
      "placeholder-brand",
    );
  });

  it("blocks brands that exactly copy even a short slug", () => {
    expect(
      codes(
        assess({
          inputOverrides: overrides({
            brand: "abc",
            slug: "abc",
          }),
        }),
      ),
    ).toContain("brand-copies-slug");
  });

  it("accepts short real brands", () => {
    for (const brand of ["DJI", "TBS", "HQProp", "GEPRC"]) {
      expect(codes(assess({ inputOverrides: overrides({ brand }) }))).not.toContain(
        "placeholder-brand",
      );
    }
  });

  it("accepts valid materials", () => {
    expect(
      codes(
        assess({
          inputOverrides: overrides({
            specifications: { material: "polycarbonate" },
          }),
        }),
      ),
    ).not.toContain("placeholder-material");
  });

  it("blocks placeholder materials", () => {
    expect(
      codes(
        assess({
          inputOverrides: overrides({
            specifications: { material: "placeholder" },
          }),
        }),
      ),
    ).toContain("placeholder-material");
  });

  it("blocks numeric materials", () => {
    expect(
      codes(
        assess({
          inputOverrides: overrides({
            specifications: { material: "1" },
          }),
        }),
      ),
    ).toContain("placeholder-material");
  });

  it("accepts valid mount types", () => {
    expect(
      codes(
        assess({
          inputOverrides: overrides({
            specifications: { mount_type: "t-mount" },
          }),
        }),
      ),
    ).not.toContain("placeholder-mount-type");
  });

  it("blocks numeric or placeholder mount types", () => {
    expect(
      codes(
        assess({
          inputOverrides: overrides({
            specifications: { mount_type: "1" },
          }),
        }),
      ),
    ).toContain("placeholder-mount-type");
    expect(
      codes(
        assess({
          inputOverrides: overrides({
            specifications: { mount_type: "n/a" },
          }),
        }),
      ),
    ).toContain("placeholder-mount-type");
  });
});

describe("propeller publication quality numeric and extraction checks", () => {
  it("does not warn for one isolated value equal to 1", () => {
    expect(
      codes(
        assess({
          inputOverrides: overrides({
            specifications: { diameter_inches: 1 },
          }),
        }),
      ),
    ).not.toContain("suspicious-uniform-numeric-values");
  });

  it("does not warn for three identical numeric values", () => {
    expect(
      codes(
        assess({
          inputOverrides: overrides({
            specifications: {
              diameter_inches: 1,
              pitch_inches: 1,
              blade_count: 1,
            },
          }),
        }),
      ),
    ).not.toContain("suspicious-uniform-numeric-values");
  });

  it("warns for five identical numeric values", () => {
    expect(
      codes(
        assess({
          inputOverrides: overrides({
            specifications: {
              diameter_inches: 1,
              pitch_inches: 1,
              blade_count: 1,
              shaft_hole_mm: 1,
              hub_thickness_mm: 1,
            },
          }),
        }),
      ),
    ).toContain("suspicious-uniform-numeric-values");
  });

  it("warns once for six identical numeric values", () => {
    const result = assess({
      inputOverrides: overrides({
        specifications: {
          diameter_inches: 1,
          pitch_inches: 1,
          blade_count: 1,
          shaft_hole_mm: 1,
          hub_thickness_mm: 1,
          propeller_weight_grams: 1,
        },
      }),
    });

    expect(
      result.warnings.filter(
        (warning) => warning.code === "suspicious-uniform-numeric-values",
      ),
    ).toHaveLength(1);
  });

  it("warns when confirmed diameter differs from high confidence extraction", () => {
    expect(
      codes(
        assess({
          inputOverrides: overrides({
            specifications: { diameter_inches: 6 },
          }),
        }),
      ),
    ).toContain("confirmed-value-differs-from-extraction");
  });

  it("warns when confirmed pitch differs from medium confidence extraction", () => {
    expect(
      codes(
        assess({
          inputOverrides: overrides({
            specifications: { pitch_inches: 4.5 },
          }),
        }),
      ),
    ).toContain("confirmed-value-differs-from-extraction");
  });

  it("warns when confirmed blade count differs from high confidence extraction", () => {
    expect(
      codes(
        assess({
          inputOverrides: overrides({
            specifications: { blade_count: 4 },
          }),
        }),
      ),
    ).toContain("confirmed-value-differs-from-extraction");
  });

  it("ignores low confidence extraction differences", () => {
    expect(
      codes(
        assess({
          inputOverrides: overrides({
            specifications: { blade_count: 4 },
          }),
          inputExtraction: extraction({ bladeConfidence: "low" }),
        }),
      ),
    ).not.toContain("confirmed-value-differs-from-extraction");
  });
});

describe("propeller publication quality acknowledgements", () => {
  it("can publish with no warnings and no blockers", () => {
    expect(assess().canPublish).toBe(true);
  });

  it("cannot publish with unacknowledged warnings", () => {
    expect(assess({ title: "FPV spare parts" }).canPublish).toBe(false);
  });

  it("can publish with all warnings acknowledged", () => {
    expect(
      assess({
        title: "FPV spare parts",
        acknowledgedWarningCodes: ["missing-propeller-title-signal"],
      }).canPublish,
    ).toBe(true);
  });

  it("keeps partial acknowledgements blocked", () => {
    const result = assess({
      title: "FPV spare parts",
      inputOverrides: overrides({
        specifications: {
          diameter_inches: 1,
          pitch_inches: 1,
          blade_count: 1,
          shaft_hole_mm: 1,
          hub_thickness_mm: 1,
        },
      }),
      acknowledgedWarningCodes: ["missing-propeller-title-signal"],
    });

    expect(result.canPublish).toBe(false);
    expect(result.missingAcknowledgementCodes).toContain(
      "suspicious-uniform-numeric-values",
    );
  });

  it("does not allow blockers to be acknowledged", () => {
    expect(() =>
      assess({
        inputOverrides: overrides({ brand: "todo" }),
        acknowledgedWarningCodes: ["placeholder-brand"],
      }),
    ).toThrow(PropellerPublicationQualityError);
  });

  it("rejects unknown acknowledgement codes", () => {
    expect(() =>
      assess({ acknowledgedWarningCodes: ["not-a-quality-code"] }),
    ).toThrow(PropellerPublicationQualityError);
  });

  it("normalizes duplicate acknowledgement codes", () => {
    expect(
      assess({
        title: "FPV spare parts",
        acknowledgedWarningCodes: [
          "missing-propeller-title-signal",
          "missing-propeller-title-signal",
        ],
      }).acknowledgedWarningCodes,
    ).toEqual(["missing-propeller-title-signal"]);
  });

  it("keeps acknowledgement code order stable", () => {
    const result = assess({
      title: "FPV spare parts",
      inputOverrides: overrides({
        specifications: {
          diameter_inches: 1,
          pitch_inches: 1,
          blade_count: 1,
          shaft_hole_mm: 1,
          hub_thickness_mm: 1,
        },
      }),
      acknowledgedWarningCodes: [
        "suspicious-uniform-numeric-values",
        "missing-propeller-title-signal",
      ],
    });

    expect(result.acknowledgedWarningCodes).toEqual([
      "missing-propeller-title-signal",
      "suspicious-uniform-numeric-values",
    ]);
  });
});

describe("propeller publication quality security", () => {
  it("does not use migrations, database access or network calls in quality tests", () => {
    const source = readFileSync(
      "src/server/propeller-publication-quality/evaluate-propeller-publication-quality.ts",
      "utf8",
    );

    expect(source).not.toContain("postgres");
    expect(source).not.toContain("DATABASE_URL");
    expect(source).not.toContain("fetch(");
  });

  it("does not expose raw payloads, secrets or DATABASE_URL in quality view models", () => {
    const source = readFileSync(
      "src/app/review/[providerProductId]/publication/provider-publication-draft-ui.ts",
      "utf8",
    );

    expect(source).not.toContain("raw_payload");
    expect(source).not.toContain("App Secret");
    expect(source).not.toContain("DATABASE_URL");
  });
});
