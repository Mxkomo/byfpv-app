import { describe, expect, it } from "vitest";
import type { MotorSpecifications } from "../../features/catalog/motor-specifications";
import type {
  ExtractedSpecConfidence,
  ExtractedSpecValue,
  MotorSpecs,
} from "../product-spec-extraction/product-spec-types";
import {
  prepareMotorPublicationDraft,
  type MotorPublicationDraftOverrides,
  type MotorProviderProductPublicationDraft,
} from "../provider-publication-readiness/motor-publication-draft";
import { evaluateMotorPublicationQuality } from "./evaluate-motor-publication-quality";
import type {
  EvaluateMotorPublicationQualityInput,
  MotorPublicationQualityAcknowledgement,
} from "./motor-publication-quality-types";

const BASE_PROVIDER_TITLE = "T-Motor F60 Pro V 2207 1950KV brushless motor";

function extracted<T>(
  value: T,
  confidence: ExtractedSpecConfidence = "high",
  evidence = String(value),
): ExtractedSpecValue<T> {
  return { value, confidence, evidence };
}

function extraction(
  specifications: MotorSpecs = {
    kv: extracted(1950, "high", "1950KV"),
    statorDiameterMm: extracted(22, "high", "2207"),
    statorHeightMm: extracted(7, "high", "2207"),
  },
) {
  return { specifications };
}

function completeSpecifications(
  overrides: Partial<MotorSpecifications> = {},
): MotorSpecifications {
  return {
    stator_width_mm: 22,
    stator_height_mm: 7,
    kv: 1950,
    mount_pattern_mm: "16x16",
    propeller_mount_type: "standard-shaft",
    shaft_diameter_mm: 5,
    motor_weight_grams: 33,
    min_battery_cells: 4,
    max_battery_cells: 6,
    ...overrides,
  };
}

function completeOverrides(
  overrides: MotorPublicationDraftOverrides = {},
): MotorPublicationDraftOverrides {
  const { specifications, ...identityOverrides } = overrides;

  return {
    brand: "T-Motor",
    model: "F60 Pro V",
    slug: "t-motor-f60-pro-v-1950kv",
    description: null,
    imageUrl: null,
    specifications: completeSpecifications(specifications),
    ...identityOverrides,
  };
}

function draft(
  overrides: MotorPublicationDraftOverrides = {},
): MotorProviderProductPublicationDraft {
  return prepareMotorPublicationDraft({
    providerProduct: {
      providerProductId: "provider-product-1",
      reviewStatus: "approved",
      reviewedCategory: "motor",
      title: BASE_PROVIDER_TITLE,
      imageUrl: null,
    },
    extraction: null,
    overrides: completeOverrides(overrides),
    confirmations: { identity: true },
  });
}

function evaluate(
  overrides: Partial<EvaluateMotorPublicationQualityInput> = {},
) {
  return evaluateMotorPublicationQuality({
    providerTitle: BASE_PROVIDER_TITLE,
    draft: draft(),
    extraction: extraction(),
    acknowledgedWarnings: [],
    ...overrides,
  });
}

function codes(result: ReturnType<typeof evaluateMotorPublicationQuality>) {
  return {
    blockers: result.blockers.map((issue) => issue.code),
    warnings: result.warnings.map((issue) => issue.code),
  };
}

function warningAcknowledgement(
  result: ReturnType<typeof evaluateMotorPublicationQuality>,
  code: MotorPublicationQualityAcknowledgement["code"],
) {
  const warning = result.warnings.find((item) => item.code === code);

  if (!warning) {
    throw new Error(`Missing warning ${code}`);
  }

  return { code: warning.code, fingerprint: warning.fingerprint };
}

function forgedHumanTextDraft(
  field: "brand" | "model",
  value: string,
): MotorProviderProductPublicationDraft {
  const base = draft();

  return {
    ...base,
    identity: {
      ...base.identity,
      [field]: {
        status: "confirmed",
        source: "human",
        value,
      },
    },
  } as MotorProviderProductPublicationDraft;
}

describe("motor publication quality classification", () => {
  it("does not create a conflict when classification is absent", () => {
    expect(codes(evaluate()).blockers).not.toContain("category-title-conflict");
  });

  it("does not create a conflict for high-confidence motor classification", () => {
    const result = evaluate({
      classification: { category: "motor", confidence: "high" },
    });

    expect(codes(result).blockers).not.toContain("category-title-conflict");
  });

  it("blocks high-confidence canonical non-motor classification", () => {
    const result = evaluate({
      classification: { category: "frame", confidence: "high" },
    });

    expect(codes(result).blockers).toContain("category-title-conflict");
  });

  it("does not block medium-confidence non-motor classification", () => {
    const result = evaluate({
      classification: { category: "frame", confidence: "medium" },
    });

    expect(codes(result).blockers).not.toContain("category-title-conflict");
  });

  it("does not block low-confidence non-motor classification", () => {
    const result = evaluate({
      classification: { category: "frame", confidence: "low" },
    });

    expect(codes(result).blockers).not.toContain("category-title-conflict");
  });

  it("turns high-confidence unknown classification into a warning, not a blocker", () => {
    const result = evaluate({
      classification: { category: "unknown", confidence: "high" },
    });

    expect(codes(result).warnings).toContain("classification-unknown");
    expect(codes(result).blockers).not.toContain("category-title-conflict");
  });

  it("does not create a false blocker for a non-canonical category", () => {
    const result = evaluate({
      classification: { category: "motorish-accessory", confidence: "high" },
    });

    expect(codes(result).blockers).not.toContain("category-title-conflict");
  });

  it("does not let reviewed motor mask a high-confidence canonical conflict", () => {
    const result = evaluate({
      draft: draft(),
      classification: { category: "video-transmitter", confidence: "high" },
    });

    expect(result.blockers).toMatchObject([
      {
        code: "category-title-conflict",
        details: { detectedCategory: "video-transmitter" },
      },
    ]);
  });
});

describe("motor publication quality identity placeholders", () => {
  it("accepts a real brand", () => {
    expect(codes(evaluate()).blockers).not.toContain("placeholder-brand");
  });

  it("blocks placeholder brand", () => {
    const result = evaluate({ draft: draft({ brand: "unknown" }) });

    expect(codes(result).blockers).toContain("placeholder-brand");
  });

  it("normalizes brand whitespace and case before placeholder checks", () => {
    const result = evaluate({ draft: draft({ brand: "  TBD  " }) });
    const forgedEmpty = evaluate({ draft: forgedHumanTextDraft("brand", "   ") });

    expect(codes(result).blockers).toContain("placeholder-brand");
    expect(codes(forgedEmpty).blockers).toContain("placeholder-brand");
  });

  it("blocks numeric-only brand", () => {
    const result = evaluate({ draft: draft({ brand: "1234" }) });

    expect(codes(result).blockers).toContain("placeholder-brand");
  });

  it("blocks brand equal to the slug", () => {
    const result = evaluate({
      draft: draft({ brand: "t-motor-f60-pro-v-1950kv" }),
    });

    expect(codes(result).blockers).toContain("brand-copies-slug");
  });

  it("accepts a real model", () => {
    expect(codes(evaluate()).blockers).not.toContain("placeholder-model");
  });

  it("blocks placeholder model", () => {
    const result = evaluate({ draft: draft({ model: "sample" }) });
    const forgedEmpty = evaluate({ draft: forgedHumanTextDraft("model", "   ") });

    expect(codes(result).blockers).toContain("placeholder-model");
    expect(codes(forgedEmpty).blockers).toContain("placeholder-model");
  });

  it("blocks numeric-only model", () => {
    const result = evaluate({ draft: draft({ model: "1950" }) });

    expect(codes(result).blockers).toContain("placeholder-model");
  });

  it("accepts a real alphanumeric model", () => {
    const result = evaluate({ draft: draft({ model: "XING2 2207" }) });

    expect(codes(result).blockers).not.toContain("placeholder-model");
  });

  it("blocks model equal to the slug", () => {
    const result = evaluate({
      draft: draft({ model: "t-motor-f60-pro-v-1950kv" }),
    });

    expect(codes(result).blockers).toContain("placeholder-model");
  });
});

describe("motor publication quality mounting fields", () => {
  it("accepts 16x16 mount pattern", () => {
    const result = evaluate({
      draft: draft({ specifications: { mount_pattern_mm: "16x16" } }),
    });

    expect(codes(result).blockers).not.toContain("placeholder-mount-pattern");
  });

  it("accepts 16 x 16 mount pattern", () => {
    const result = evaluate({
      draft: draft({ specifications: { mount_pattern_mm: "16 x 16" } }),
    });

    expect(codes(result).blockers).not.toContain("placeholder-mount-pattern");
  });

  it("blocks placeholder mount pattern", () => {
    const result = evaluate({
      draft: draft({ specifications: { mount_pattern_mm: "test" } }),
    });

    expect(codes(result).blockers).toContain("placeholder-mount-pattern");
  });

  it("blocks numeric-only mount pattern", () => {
    const result = evaluate({
      draft: draft({ specifications: { mount_pattern_mm: "16" } }),
    });

    expect(codes(result).blockers).toContain("placeholder-mount-pattern");
  });

  it("accepts a real propeller mount type", () => {
    const result = evaluate({
      draft: draft({ specifications: { propeller_mount_type: "t-mount" } }),
    });

    expect(codes(result).blockers).not.toContain(
      "placeholder-propeller-mount-type",
    );
  });

  it("blocks placeholder propeller mount type", () => {
    const result = evaluate({
      draft: draft({ specifications: { propeller_mount_type: "generic" } }),
    });

    expect(codes(result).blockers).toContain("placeholder-propeller-mount-type");
  });

  it("blocks numeric-only propeller mount type", () => {
    const result = evaluate({
      draft: draft({ specifications: { propeller_mount_type: "5" } }),
    });

    expect(codes(result).blockers).toContain("placeholder-propeller-mount-type");
  });
});

describe("motor publication quality title signals", () => {
  it("recognizes a brushless motor title", () => {
    const result = evaluate({ providerTitle: "T-Motor F60 brushless motor" });

    expect(codes(result).warnings).not.toContain("missing-motor-title-signal");
  });

  it("recognizes a KV title", () => {
    const result = evaluate({ providerTitle: "T-Motor F60 Pro V 1950KV" });

    expect(codes(result).warnings).not.toContain("missing-motor-title-signal");
  });

  it("recognizes a credible stator size title", () => {
    const result = evaluate({ providerTitle: "XING2 2207 for FPV racing" });
    const expanded = evaluate({ providerTitle: "FPV 2506 freestyle motor" });
    const compact = evaluate({ providerTitle: "Tinywhoop 0802 ultralight motor" });

    expect(codes(result).warnings).not.toContain("missing-motor-title-signal");
    expect(codes(expanded).warnings).not.toContain("missing-motor-title-signal");
    expect(codes(compact).warnings).not.toContain("missing-motor-title-signal");
  });

  it("warns when the title has no motor signal", () => {
    const result = evaluate({ providerTitle: "FPV accessory spare part" });

    expect(codes(result).warnings).toContain("missing-motor-title-signal");
  });

  it("does not treat motor protector as a sufficient motor signal", () => {
    const result = evaluate({ providerTitle: "FPV motor protector guard" });
    const withSize = evaluate({ providerTitle: "FPV motor protector 2207" });

    expect(codes(result).warnings).toContain("missing-motor-title-signal");
    expect(codes(withSize).warnings).toContain("missing-motor-title-signal");
  });

  it("does not treat motor lubricant as a sufficient motor signal", () => {
    const result = evaluate({ providerTitle: "FPV motor bearing lubricant oil" });
    const withKv = evaluate({ providerTitle: "FPV motor guard 1950KV" });

    expect(codes(result).warnings).toContain("missing-motor-title-signal");
    expect(codes(withKv).warnings).toContain("missing-motor-title-signal");
  });

  it("warns deterministically when title is absent", () => {
    const first = evaluate({ providerTitle: null });
    const second = evaluate({ providerTitle: null });

    expect(codes(first).warnings).toContain("missing-motor-title-signal");
    expect(second.warnings).toEqual(first.warnings);
  });
});

describe("motor publication quality extraction differences", () => {
  it("does not warn when KV matches extraction", () => {
    expect(codes(evaluate()).warnings).not.toContain(
      "confirmed-value-differs-from-extraction",
    );
  });

  it("creates a structured warning when KV differs from extraction", () => {
    const result = evaluate({
      draft: draft({ specifications: { kv: 1750 } }),
    });
    const changedConfirmedValue = evaluate({
      draft: draft({ specifications: { kv: 1800 } }),
    });
    const changedExtractedValue = evaluate({
      draft: draft({ specifications: { kv: 1750 } }),
      extraction: extraction({ kv: extracted(1960, "high", "1950KV") }),
    });
    const changedConfidence = evaluate({
      draft: draft({ specifications: { kv: 1750 } }),
      extraction: extraction({ kv: extracted(1950, "medium", "1950KV") }),
    });
    const changedEvidence = evaluate({
      draft: draft({ specifications: { kv: 1750 } }),
      extraction: extraction({ kv: extracted(1950, "high", "1950KV;kv=1950,raw") }),
    });
    const changedSeparatorEvidence = evaluate({
      draft: draft({ specifications: { kv: 1750 } }),
      extraction: extraction({ kv: extracted(1950, "high", "1950KV;kv=1950,raw2") }),
    });
    const repeated = evaluate({
      draft: draft({ specifications: { kv: 1750 } }),
    });
    const fingerprint = result.warnings.find(
      (item) => item.code === "confirmed-value-differs-from-extraction",
    )?.fingerprint;

    expect(result.warnings).toContainEqual(
      expect.objectContaining({
        code: "confirmed-value-differs-from-extraction",
        fields: ["specifications.kv"],
        details: expect.objectContaining({
          field: "kv",
          confirmedValue: "1750",
          extractedValue: "1950",
          extractionConfidence: "high",
          evidence: "1950KV",
        }),
      }),
    );
    expect(fingerprint).toMatch(/^motor-quality-v1:[a-f0-9]{64}$/);
    expect(fingerprint).not.toContain("1950KV");
    expect(fingerprint).not.toContain(";");
    expect(fingerprint).not.toContain("=");
    expect(fingerprint).not.toContain(",");
    expect(
      repeated.warnings.find(
        (item) => item.code === "confirmed-value-differs-from-extraction",
      )?.fingerprint,
    ).toBe(fingerprint);
    expect(
      changedConfirmedValue.warnings.find(
        (item) => item.code === "confirmed-value-differs-from-extraction",
      )?.fingerprint,
    ).not.toBe(fingerprint);
    expect(
      changedExtractedValue.warnings.find(
        (item) => item.code === "confirmed-value-differs-from-extraction",
      )?.fingerprint,
    ).not.toBe(fingerprint);
    expect(
      changedConfidence.warnings.find(
        (item) => item.code === "confirmed-value-differs-from-extraction",
      )?.fingerprint,
    ).not.toBe(fingerprint);
    expect(
      changedEvidence.warnings.find(
        (item) => item.code === "confirmed-value-differs-from-extraction",
      )?.fingerprint,
    ).not.toBe(fingerprint);
    expect(
      changedSeparatorEvidence.warnings.find(
        (item) => item.code === "confirmed-value-differs-from-extraction",
      )?.fingerprint,
    ).not.toBe(
      changedEvidence.warnings.find(
        (item) => item.code === "confirmed-value-differs-from-extraction",
      )?.fingerprint,
    );
  });

  it("warns when stator width differs from extraction", () => {
    const result = evaluate({
      draft: draft({ specifications: { stator_width_mm: 23 } }),
    });

    expect(result.warnings).toContainEqual(
      expect.objectContaining({
        code: "confirmed-value-differs-from-extraction",
        fields: ["specifications.stator_width_mm"],
      }),
    );
  });

  it("warns when stator height differs from extraction", () => {
    const result = evaluate({
      draft: draft({ specifications: { stator_height_mm: 6 } }),
    });

    expect(result.warnings).toContainEqual(
      expect.objectContaining({
        code: "confirmed-value-differs-from-extraction",
        fields: ["specifications.stator_height_mm"],
      }),
    );
  });

  it("does not warn about extraction differences when extraction is absent", () => {
    const result = evaluate({
      draft: draft({
        specifications: { stator_width_mm: 23, stator_height_mm: 6, kv: 1750 },
      }),
      extraction: null,
    });

    expect(codes(result).warnings).not.toContain(
      "confirmed-value-differs-from-extraction",
    );
  });

  it("keeps extraction difference warnings in stable field order", () => {
    const result = evaluate({
      draft: draft({
        specifications: { stator_width_mm: 23, stator_height_mm: 6, kv: 1750 },
      }),
    });

    expect(
      result.warnings
        .filter((item) => item.code === "confirmed-value-differs-from-extraction")
        .map((item) => item.details.field),
    ).toEqual(["stator_width_mm", "stator_height_mm", "kv"]);
  });
});

describe("motor publication quality uniform numeric values", () => {
  it("warns when four numeric fields share the same value", () => {
    const result = evaluate({
      draft: draft({
        specifications: {
          stator_width_mm: 1,
          stator_height_mm: 1,
          shaft_diameter_mm: 1,
          motor_weight_grams: 1,
        },
      }),
    });

    expect(codes(result).warnings).toContain("suspicious-uniform-numeric-values");
  });

  it("does not warn when only three numeric fields share the same value", () => {
    const result = evaluate({
      draft: draft({
        specifications: {
          stator_width_mm: 1,
          stator_height_mm: 1,
          shaft_diameter_mm: 1,
        },
      }),
    });

    expect(codes(result).warnings).not.toContain(
      "suspicious-uniform-numeric-values",
    );
  });

  it("does not warn only because min and max battery cells are equal", () => {
    const result = evaluate({
      draft: draft({ specifications: { min_battery_cells: 6, max_battery_cells: 6 } }),
    });

    expect(codes(result).warnings).not.toContain(
      "suspicious-uniform-numeric-values",
    );
  });

  it("includes exactly the repeated fields in stable order", () => {
    const result = evaluate({
      draft: draft({
        specifications: {
          stator_width_mm: 2,
          kv: 2,
          shaft_diameter_mm: 2,
          motor_weight_grams: 2,
        },
      }),
    });
    const warning = result.warnings.find(
      (item) => item.code === "suspicious-uniform-numeric-values",
    );

    expect(warning?.details.fields).toEqual([
      "stator_width_mm",
      "kv",
      "shaft_diameter_mm",
      "motor_weight_grams",
    ]);
  });
});

describe("motor publication quality acknowledgements", () => {
  it("keeps canProceed false while a current warning is unacknowledged", () => {
    const result = evaluate({ providerTitle: "FPV accessory spare part" });

    expect(codes(result).warnings).toContain("missing-motor-title-signal");
    expect(result.canProceedToPublicationValidation).toBe(false);
  });

  it("acknowledges a warning only with exact code and fingerprint", () => {
    const first = evaluate({ providerTitle: "FPV accessory spare part" });
    const acknowledgement = warningAcknowledgement(
      first,
      "missing-motor-title-signal",
    );
    const second = evaluate({
      providerTitle: "FPV accessory spare part",
      acknowledgedWarnings: [acknowledgement],
    });

    expect(second.acknowledgedWarnings.map((item) => item.code)).toEqual([
      "missing-motor-title-signal",
    ]);
    expect(second.unacknowledgedWarnings).toEqual([]);
    expect(second.staleAcknowledgements).toEqual([]);
    expect(second.canProceedToPublicationValidation).toBe(true);
  });

  it("marks an old fingerprint as stale", () => {
    const result = evaluate({
      providerTitle: "FPV accessory spare part",
      acknowledgedWarnings: [
        {
          code: "missing-motor-title-signal",
          fingerprint: "missing-motor-title-signal:titleSignal=old",
        },
      ],
    });

    expect(result.staleAcknowledgements).toEqual([
      {
        code: "missing-motor-title-signal",
        fingerprint: "missing-motor-title-signal:titleSignal=old",
      },
    ]);
    expect(result.canProceedToPublicationValidation).toBe(false);
  });

  it("marks an acknowledgement stale when its warning disappears", () => {
    const first = evaluate({ providerTitle: "FPV accessory spare part" });
    const acknowledgement = warningAcknowledgement(
      first,
      "missing-motor-title-signal",
    );
    const second = evaluate({
      providerTitle: BASE_PROVIDER_TITLE,
      acknowledgedWarnings: [acknowledgement],
    });

    expect(second.staleAcknowledgements).toEqual([acknowledgement]);
    expect(second.canProceedToPublicationValidation).toBe(false);
  });

  it("keeps acknowledgement output stable regardless of input order", () => {
    const first = evaluate({
      providerTitle: "FPV accessory spare part",
      classification: { category: "unknown", confidence: "high" },
    });
    const acknowledgements = [
      warningAcknowledgement(first, "classification-unknown"),
      warningAcknowledgement(first, "missing-motor-title-signal"),
    ];
    const left = evaluate({
      providerTitle: "FPV accessory spare part",
      classification: { category: "unknown", confidence: "high" },
      acknowledgedWarnings: acknowledgements,
    });
    const right = evaluate({
      providerTitle: "FPV accessory spare part",
      classification: { category: "unknown", confidence: "high" },
      acknowledgedWarnings: acknowledgements.slice().reverse(),
    });

    expect(left.acknowledgedWarnings).toEqual(right.acknowledgedWarnings);
    expect(left.staleAcknowledgements).toEqual(right.staleAcknowledgements);
  });
});

describe("motor publication quality readiness and determinism", () => {
  it("allows a ready draft with no blockers and acknowledged warnings, and repeats deterministically", () => {
    const validDraft = draft();
    const invalidReadyDraft = {
      ...validDraft,
      specifications: {
        ...validDraft.specifications,
        kv: {
          status: "confirmed",
          source: "human",
          value: 1950.5,
        },
      },
    } as MotorProviderProductPublicationDraft;
    const invalidResult = evaluate({ draft: invalidReadyDraft });
    const first = evaluate({ classification: { category: "unknown", confidence: "high" } });
    const acknowledgement = warningAcknowledgement(first, "classification-unknown");
    const second = evaluate({
      classification: { category: "unknown", confidence: "high" },
      acknowledgedWarnings: [acknowledgement],
    });
    const withStale = evaluate({
      classification: { category: "unknown", confidence: "high" },
      acknowledgedWarnings: [
        acknowledgement,
        {
          code: "missing-motor-title-signal",
          fingerprint: "motor-quality-v1:ffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff",
        },
      ],
    });
    const third = evaluate({
      classification: { category: "unknown", confidence: "high" },
      acknowledgedWarnings: [acknowledgement],
    });

    expect(codes(invalidResult).blockers).toContain("invalid-ready-draft");
    expect(withStale.unacknowledgedWarnings).toEqual([]);
    expect(withStale.staleAcknowledgements).toHaveLength(1);
    expect(withStale.canProceedToPublicationValidation).toBe(false);
    expect(second.canProceedToPublicationValidation).toBe(true);
    expect(third).toEqual(second);
  });
});
