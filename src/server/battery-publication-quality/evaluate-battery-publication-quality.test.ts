import { describe, expect, it } from "vitest";
import type { BatterySpecifications } from "../../features/catalog/battery-specifications";
import { FPV_PRODUCT_SPEC_EXTRACTOR_VERSION } from "../product-spec-extraction/product-spec-extractor";
import type {
  BatterySpecs,
  ExtractedSpecValue,
} from "../product-spec-extraction/product-spec-types";
import {
  prepareBatteryPublicationDraft,
  type BatteryProviderProductPublicationDraft,
  type BatteryPublicationDraftOverrides,
} from "../provider-publication-readiness/battery-publication-draft";
import type { HumanDraftField } from "../provider-publication-readiness/provider-publication-draft-types";
import { evaluateBatteryPublicationQuality } from "./evaluate-battery-publication-quality";
import type {
  BatteryPublicationQualityAcknowledgement,
  EvaluateBatteryPublicationQualityInput,
} from "./battery-publication-quality-types";

const BASE_PROVIDER_TITLE = "Tattu R-Line LiPo 6S 1300mAh FPV battery pack";

function extracted<T>(
  value: T,
  confidence: ExtractedSpecValue<T>["confidence"] = "high",
  evidence = String(value),
): ExtractedSpecValue<T> {
  return { value, confidence, evidence };
}

function extraction(
  specifications: BatterySpecs = {
    chemistry: extracted("lipo", "high", "LiPo"),
    cellCount: extracted(6, "high", "6S"),
    capacityMah: extracted(1300, "high", "1300mAh"),
  },
  overrides: Partial<
    NonNullable<EvaluateBatteryPublicationQualityInput["extraction"]>
  > = {},
): NonNullable<EvaluateBatteryPublicationQualityInput["extraction"]> {
  return {
    extractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
    category: "battery",
    specifications,
    ...overrides,
  };
}

function completeSpecifications(
  overrides: Partial<BatterySpecifications> = {},
): BatterySpecifications {
  return {
    chemistry: "LiPo",
    cell_count: 6,
    capacity_mah: 1300,
    continuous_discharge_c: 120,
    burst_discharge_c: 240,
    connector_type: "XT60",
    battery_weight_grams: 198,
    ...overrides,
  };
}

function completeOverrides(
  overrides: BatteryPublicationDraftOverrides = {},
): BatteryPublicationDraftOverrides {
  const { specifications, ...identityOverrides } = overrides;

  return {
    brand: "Tattu",
    model: "R-Line 6S 1300",
    slug: "tattu-r-line-6s-1300",
    description: null,
    imageUrl: null,
    specifications: completeSpecifications(specifications),
    ...identityOverrides,
  };
}

function draft(
  overrides: BatteryPublicationDraftOverrides = {},
): BatteryProviderProductPublicationDraft {
  return prepareBatteryPublicationDraft({
    providerProduct: {
      providerProductId: "provider-product-battery-1",
      reviewStatus: "approved",
      reviewedCategory: "battery",
      title: BASE_PROVIDER_TITLE,
      imageUrl: null,
    },
    extraction: null,
    overrides: completeOverrides(overrides),
  });
}

function evaluate(
  overrides: Partial<EvaluateBatteryPublicationQualityInput> = {},
) {
  return evaluateBatteryPublicationQuality({
    providerTitle: BASE_PROVIDER_TITLE,
    classification: { category: "battery", confidence: "high" },
    draft: draft(),
    extraction: extraction(),
    acknowledgedWarnings: [],
    ...overrides,
  });
}

function codes(result: ReturnType<typeof evaluateBatteryPublicationQuality>) {
  return {
    blockers: result.blockers.map((issue) => issue.code),
    warnings: result.warnings.map((issue) => issue.code),
  };
}

function confirmed<T>(value: T): HumanDraftField<T> {
  return { status: "confirmed", source: "human", value };
}

function replaceSpecifications(
  base: BatteryProviderProductPublicationDraft,
  overrides: Partial<BatteryProviderProductPublicationDraft["specifications"]>,
) {
  return {
    ...base,
    specifications: {
      ...base.specifications,
      ...overrides,
    },
  };
}

function warningAcknowledgement(
  result: ReturnType<typeof evaluateBatteryPublicationQuality>,
  code: BatteryPublicationQualityAcknowledgement["code"],
) {
  const warning = result.warnings.find((item) => item.code === code);

  if (!warning) {
    throw new Error(`Missing warning ${code}`);
  }

  return { code: warning.code, fingerprint: warning.fingerprint };
}

describe("battery publication quality", () => {
  it("accepts a coherent battery draft without issue", () => {
    const result = evaluate();

    expect(codes(result)).toEqual({ blockers: [], warnings: [] });
    expect(result.canProceedToPublicationValidation).toBe(true);
  });

  it("blocks a high-confidence category conflict", () => {
    expect(
      codes(
        evaluate({
          classification: { category: "motor", confidence: "high" },
        }),
      ).blockers,
    ).toContain("category-title-conflict");
  });

  it("blocks a placeholder brand", () => {
    expect(
      codes(evaluate({ draft: draft({ brand: "unknown" }) })).blockers,
    ).toContain("placeholder-brand");
  });

  it("blocks a brand that copies the slug", () => {
    expect(
      codes(
        evaluate({
          draft: draft({
            brand: "tattu",
            slug: "tattu",
          }),
        }),
      ).blockers,
    ).toContain("brand-copies-slug");
  });

  it("blocks a placeholder model", () => {
    expect(
      codes(evaluate({ draft: draft({ model: "battery" }) })).blockers,
    ).toContain("placeholder-model");
  });

  it("blocks a placeholder chemistry", () => {
    expect(
      codes(
        evaluate({
          draft: draft({
            specifications: { chemistry: "unknown" },
          }),
        }),
      ).blockers,
    ).toContain("placeholder-chemistry");
  });

  it("blocks a placeholder connector type", () => {
    expect(
      codes(
        evaluate({
          draft: draft({
            specifications: { connector_type: "connector" },
          }),
        }),
      ).blockers,
    ).toContain("placeholder-connector-type");
  });

  it("blocks a ready draft with an invalid cell_count", () => {
    const invalidDraft = replaceSpecifications(draft(), {
      cell_count: confirmed(0),
    });

    expect(codes(evaluate({ draft: invalidDraft })).blockers).toContain(
      "invalid-ready-draft",
    );
  });

  it("blocks a ready draft with a non-positive capacity or weight", () => {
    const invalidCapacity = replaceSpecifications(draft(), {
      capacity_mah: confirmed(0),
    });
    const invalidWeight = replaceSpecifications(draft(), {
      battery_weight_grams: confirmed(-1),
    });

    expect(codes(evaluate({ draft: invalidCapacity })).blockers).toContain(
      "invalid-ready-draft",
    );
    expect(codes(evaluate({ draft: invalidWeight })).blockers).toContain(
      "invalid-ready-draft",
    );
  });

  it("blocks a ready draft whose burst rate is below its continuous rate", () => {
    const invalidDraft = replaceSpecifications(draft(), {
      continuous_discharge_c: confirmed(150),
      burst_discharge_c: confirmed(100),
    });

    expect(codes(evaluate({ draft: invalidDraft })).blockers).toContain(
      "invalid-ready-draft",
    );
  });

  it("warns when the title has no battery signal", () => {
    expect(
      codes(evaluate({ providerTitle: "Tattu R-Line power pack" })).warnings,
    ).toContain("missing-battery-title-signal");
  });

  it("warns for an unknown high-confidence classification", () => {
    expect(
      codes(
        evaluate({
          classification: { category: "unknown", confidence: "high" },
        }),
      ).warnings,
    ).toContain("classification-unknown");
  });

  it("warns when a confirmed extracted field differs from extraction", () => {
    const result = evaluate({
      draft: draft({
        specifications: { capacity_mah: 1500 },
      }),
    });
    const warning = result.warnings.find(
      (issue) => issue.code === "confirmed-value-differs-from-extraction",
    );

    expect(warning).toMatchObject({
      fields: ["specifications.capacity_mah"],
      details: {
        field: "capacity_mah",
        confirmedValue: "1500",
        extractedValue: "1300",
      },
    });
    expect(
      codes(
        evaluate({
          draft: draft({ specifications: { chemistry: "LiPo" } }),
          extraction: extraction({
            chemistry: extracted("lipo"),
          }),
        }),
      ).warnings,
    ).not.toContain("confirmed-value-differs-from-extraction");
  });

  it("creates stable fingerprints that change with relevant data", () => {
    const first = evaluate({
      draft: draft({ specifications: { capacity_mah: 1500 } }),
    });
    const repeated = evaluate({
      draft: draft({ specifications: { capacity_mah: 1500 } }),
    });
    const changed = evaluate({
      draft: draft({ specifications: { capacity_mah: 1600 } }),
    });
    const firstFingerprint = first.warnings[0]?.fingerprint;

    expect(firstFingerprint).toMatch(/^battery-quality-v1:[a-f0-9]{64}$/);
    expect(repeated.warnings[0]?.fingerprint).toBe(firstFingerprint);
    expect(changed.warnings[0]?.fingerprint).not.toBe(firstFingerprint);
  });

  it("distinguishes current acknowledgements from stale acknowledgements", () => {
    const initial = evaluate({ providerTitle: "FPV power pack" });
    const current = warningAcknowledgement(
      initial,
      "missing-battery-title-signal",
    );
    const stale = {
      code: current.code,
      fingerprint: "battery-quality-v1:stale",
    } satisfies BatteryPublicationQualityAcknowledgement;
    const result = evaluate({
      providerTitle: "FPV power pack",
      acknowledgedWarnings: [current, stale],
    });

    expect(result.acknowledgedWarnings).toHaveLength(1);
    expect(result.acknowledgedWarnings[0]).toBe(result.warnings[0]);
    expect(result.unacknowledgedWarnings).toHaveLength(0);
    expect(result.staleAcknowledgements).toEqual([stale]);
  });

  it("allows proceeding only without blockers or unacknowledged warnings", () => {
    const warningResult = evaluate({ providerTitle: "FPV power pack" });
    const acknowledgement = warningAcknowledgement(
      warningResult,
      "missing-battery-title-signal",
    );
    const acknowledgedResult = evaluate({
      providerTitle: "FPV power pack",
      acknowledgedWarnings: [acknowledgement],
    });
    const blockerResult = evaluate({
      draft: draft({ brand: "unknown" }),
    });

    expect(warningResult.canProceedToPublicationValidation).toBe(false);
    expect(acknowledgedResult.canProceedToPublicationValidation).toBe(true);
    expect(blockerResult.canProceedToPublicationValidation).toBe(false);
  });
});
