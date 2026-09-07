import { describe, expect, it } from "vitest";
import type { FrameSpecifications } from "../../features/catalog/frame-specifications";
import { FPV_PRODUCT_SPEC_EXTRACTOR_VERSION } from "../product-spec-extraction/product-spec-extractor";
import type {
  ExtractedSpecConfidence,
  ExtractedSpecValue,
  FrameSpecs,
} from "../product-spec-extraction/product-spec-types";
import {
  prepareFramePublicationDraft,
  type FramePublicationDraftOverrides,
  type FrameProviderProductPublicationDraft,
} from "../provider-publication-readiness/frame-publication-draft";
import { evaluateFramePublicationQuality } from "./evaluate-frame-publication-quality";
import type {
  EvaluateFramePublicationQualityInput,
  FramePublicationQualityAcknowledgement,
} from "./frame-publication-quality-types";

const BASE_PROVIDER_TITLE = "Apex 5 inch freestyle frame kit carbon FPV frame";

function extracted<T>(
  value: T,
  confidence: ExtractedSpecConfidence = "high",
  evidence = String(value),
): ExtractedSpecValue<T> {
  return { value, confidence, evidence };
}

function extraction(
  specifications: FrameSpecs = {
    supportedPropSizeIn: extracted(5, "high", "5 inch frame"),
    wheelbaseMm: extracted(225, "high", "225mm wheelbase"),
  },
  overrides: Partial<NonNullable<EvaluateFramePublicationQualityInput["extraction"]>> = {},
): NonNullable<EvaluateFramePublicationQualityInput["extraction"]> {
  return {
    extractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
    category: "frame",
    specifications,
    ...overrides,
  };
}

function completeSpecifications(
  overrides: Partial<FrameSpecifications> = {},
): FrameSpecifications {
  return {
    wheelbase_mm: 225,
    max_prop_size_inches: 5,
    motor_mount_patterns_mm: ["16x16", "19x19"],
    stack_mount_patterns_mm: ["20x20", "30.5x30.5"],
    camera_widths_mm: [19, 20],
    frame_weight_grams: 118,
    frame_format: "freestyle-x",
    digital_vtx_mount_patterns_mm: null,
    ...overrides,
  };
}

function completeOverrides(
  overrides: FramePublicationDraftOverrides = {},
): FramePublicationDraftOverrides {
  const { specifications, ...identityOverrides } = overrides;

  return {
    brand: "ImpulseRC",
    model: "Apex 5",
    slug: "impulserc-apex-5",
    description: null,
    imageUrl: null,
    specifications: completeSpecifications(specifications),
    ...identityOverrides,
  };
}

function draft(
  overrides: FramePublicationDraftOverrides = {},
  providerProductId = "provider-product-1",
): FrameProviderProductPublicationDraft {
  return prepareFramePublicationDraft({
    providerProduct: {
      providerProductId,
      reviewStatus: "approved",
      reviewedCategory: "frame",
      title: BASE_PROVIDER_TITLE,
      imageUrl: null,
    },
    extraction: null,
    overrides: completeOverrides(overrides),
  });
}

function evaluate(
  overrides: Partial<EvaluateFramePublicationQualityInput> = {},
) {
  return evaluateFramePublicationQuality({
    providerTitle: BASE_PROVIDER_TITLE,
    reviewedCategory: "frame",
    classification: { category: "frame", confidence: "high" },
    draft: draft(),
    extraction: extraction(),
    acknowledgedWarnings: [],
    ...overrides,
  });
}

function codes(result: ReturnType<typeof evaluateFramePublicationQuality>) {
  return {
    blockers: result.blockers.map((issue) => issue.code),
    warnings: result.warnings.map((issue) => issue.code),
  };
}

function warningAcknowledgement(
  result: ReturnType<typeof evaluateFramePublicationQuality>,
  code: FramePublicationQualityAcknowledgement["code"],
) {
  const warning = result.warnings.find((item) => item.code === code);

  if (!warning) {
    throw new Error(`Missing warning ${code}`);
  }

  return { code: warning.code, fingerprint: warning.fingerprint };
}

function warningByCode(
  result: ReturnType<typeof evaluateFramePublicationQuality>,
  code: FramePublicationQualityAcknowledgement["code"],
) {
  const warning = result.warnings.find((item) => item.code === code);

  if (!warning) {
    throw new Error(`Missing warning ${code}`);
  }

  return warning;
}

describe("frame publication quality general contract", () => {
  it("returns no issue for a nominal ready frame draft", () => {
    const result = evaluate();

    expect(result.blockers).toEqual([]);
    expect(result.warnings).toEqual([]);
    expect(result.canProceedToPublicationValidation).toBe(true);
  });

  it("returns a deterministic assessment for identical inputs", () => {
    const first = evaluate({ providerTitle: "Accessory spacer" });
    const second = evaluate({ providerTitle: "Accessory spacer" });

    expect(second).toEqual(first);
  });

  it("keeps blockers in stable order", () => {
    const result = evaluate({
      classification: { category: "motor", confidence: "high" },
      draft: draft({
        brand: "unknown",
        model: "frame",
        specifications: {
          motor_mount_patterns_mm: ["unknown"],
          stack_mount_patterns_mm: ["n/a"],
          frame_format: "generic",
          digital_vtx_mount_patterns_mm: null,
        },
      }),
    });

    expect(codes(result).blockers).toEqual([
      "category-title-conflict",
      "placeholder-brand",
      "placeholder-model",
      "placeholder-motor-mount-pattern",
      "placeholder-stack-mount-pattern",
      "placeholder-frame-format",
    ]);
  });

  it("keeps warnings in stable order", () => {
    const result = evaluate({
      providerTitle: "Accessory spacer",
      classification: { category: "unknown", confidence: "high" },
      draft: draft({ specifications: { wheelbase_mm: 226 } }),
    });

    expect(codes(result).warnings).toEqual([
      "missing-frame-title-signal",
      "classification-unknown",
      "confirmed-value-differs-from-extraction",
    ]);
  });

  it("does not auto-acknowledge current warnings", () => {
    const result = evaluate({ providerTitle: "Accessory spacer" });

    expect(result.acknowledgedWarnings).toEqual([]);
    expect(result.unacknowledgedWarnings.map((item) => item.code)).toEqual([
      "missing-frame-title-signal",
    ]);
    expect(result.canProceedToPublicationValidation).toBe(false);
  });

  it("treats unknown acknowledgement codes as stale", () => {
    const result = evaluate({
      acknowledgedWarnings: [
        {
          code: "not-a-frame-warning",
          fingerprint: "frame-quality-v1:unknown",
        } as unknown as FramePublicationQualityAcknowledgement,
      ],
    });

    expect(result.staleAcknowledgements).toHaveLength(1);
    expect(result.canProceedToPublicationValidation).toBe(false);
  });

  it("treats acknowledgements for disappeared warnings as stale", () => {
    const warningResult = evaluate({ providerTitle: "Accessory spacer" });
    const acknowledgement = warningAcknowledgement(
      warningResult,
      "missing-frame-title-signal",
    );
    const changed = evaluate({
      providerTitle: "5 inch FPV frame kit",
      acknowledgedWarnings: [acknowledgement],
    });

    expect(changed.staleAcknowledgements).toEqual([acknowledgement]);
    expect(changed.canProceedToPublicationValidation).toBe(false);
  });

  it("blocks a forged ready draft that fails frame specification validation", () => {
    const base = draft();
    const forged = {
      ...base,
      specifications: {
        ...base.specifications,
        frame_weight_grams: {
          status: "confirmed",
          source: "human",
          value: -1,
        },
      },
    } as FrameProviderProductPublicationDraft;
    const result = evaluate({ draft: forged });
    const emptyProviderProductId = evaluate({
      draft: { ...base, providerProductId: "   " },
    });

    expect(codes(result).blockers).toContain("invalid-ready-draft");
    expect(codes(emptyProviderProductId).blockers).toContain("invalid-ready-draft");
    expect(result.canProceedToPublicationValidation).toBe(false);
  });
});

describe("frame publication quality category and title", () => {
  it("accepts high-confidence frame classification", () => {
    const result = evaluate({
      classification: { category: "frame", confidence: "high" },
    });

    expect(codes(result).blockers).not.toContain("category-title-conflict");
  });

  it("blocks high-confidence motor classification", () => {
    const result = evaluate({
      classification: { category: "motor", confidence: "high" },
    });

    expect(result.blockers).toContainEqual(
      expect.objectContaining({
        code: "category-title-conflict",
        details: { detectedCategory: "motor" },
      }),
    );
  });

  it("blocks high-confidence propeller classification", () => {
    const result = evaluate({
      classification: { category: "propeller", confidence: "high" },
    });

    expect(codes(result).blockers).toContain("category-title-conflict");
  });

  it("does not block high-confidence unknown classification", () => {
    type ClassificationCategory = NonNullable<
      NonNullable<EvaluateFramePublicationQualityInput["classification"]>["category"]
    >;
    const categoryTypeDoesNotExposeString: string extends ClassificationCategory
      ? true
      : false = false;
    const result = evaluate({
      classification: { category: "unknown", confidence: "high" },
    });
    const forgedArbitraryCategory = evaluate({
      classification: {
        category: "motorish-accessory",
        confidence: "high",
      } as unknown as NonNullable<
        EvaluateFramePublicationQualityInput["classification"]
      >,
    });

    expect(categoryTypeDoesNotExposeString).toBe(false);
    expect(codes(result).blockers).not.toContain("category-title-conflict");
    expect(codes(result).warnings).toContain("classification-unknown");
    expect(codes(forgedArbitraryCategory).blockers).not.toContain(
      "category-title-conflict",
    );
  });

  it("does not block medium-confidence non-frame classification", () => {
    const result = evaluate({
      classification: { category: "motor", confidence: "medium" },
    });

    expect(codes(result).blockers).not.toContain("category-title-conflict");
  });

  it("does not block absent classification", () => {
    const result = evaluate({ classification: null });

    expect(codes(result).blockers).not.toContain("category-title-conflict");
    expect(codes(result).warnings).not.toContain("classification-unknown");
  });

  it("recognizes credible frame title signals", () => {
    const result = evaluate({ providerTitle: "HQProp FPV frame kit 5 inch" });
    const freestyle = evaluate({ providerTitle: "225mm freestyle frame" });

    expect(codes(result).warnings).not.toContain("missing-frame-title-signal");
    expect(codes(freestyle).warnings).not.toContain("missing-frame-title-signal");
  });

  it("warns when the title has no credible full-frame signal", () => {
    const result = evaluate({ providerTitle: "FPV accessory spacer" });
    const accessory = evaluate({ providerTitle: "replacement arm for 5 inch frame" });
    const propellerSet = evaluate({ providerTitle: "HQProp 5 inch propeller set" });
    const monitor = evaluate({ providerTitle: "5 inch FPV monitor" });
    const antennaCable = evaluate({ providerTitle: "7 inch antenna cable" });

    expect(codes(result).warnings).toContain("missing-frame-title-signal");
    expect(codes(accessory).warnings).toContain("missing-frame-title-signal");
    expect(codes(propellerSet).warnings).toContain("missing-frame-title-signal");
    expect(codes(monitor).warnings).toContain("missing-frame-title-signal");
    expect(codes(antennaCable).warnings).toContain("missing-frame-title-signal");
  });
});

describe("frame publication quality identity", () => {
  it("blocks unknown placeholder brands", () => {
    const result = evaluate({ draft: draft({ brand: "unknown" }) });

    expect(codes(result).blockers).toContain("placeholder-brand");
  });

  it("blocks generic placeholder brands", () => {
    const result = evaluate({ draft: draft({ brand: "generic" }) });

    expect(codes(result).blockers).toContain("placeholder-brand");
  });

  it("accepts a real short brand", () => {
    const result = evaluate({ draft: draft({ brand: "GEPRC" }) });

    expect(codes(result).blockers).not.toContain("placeholder-brand");
  });

  it("blocks brand equal to the slug", () => {
    const result = evaluate({ draft: draft({ brand: "impulserc-apex-5" }) });

    expect(codes(result).blockers).toContain("brand-copies-slug");
  });

  it("does not block a brand only contained in the slug", () => {
    const result = evaluate({ draft: draft({ brand: "ImpulseRC" }) });

    expect(codes(result).blockers).not.toContain("brand-copies-slug");
  });

  it("blocks placeholder models", () => {
    const result = evaluate({ draft: draft({ model: "frame" }) });

    expect(codes(result).blockers).toContain("placeholder-model");
  });

  it("accepts a real alphanumeric model", () => {
    const result = evaluate({ draft: draft({ model: "AOS 5 V2" }) });

    expect(codes(result).blockers).not.toContain("placeholder-model");
  });

  it("does not put raw titles in warning fingerprints", () => {
    const providerTitle = "Sensitive product title postgres://secret.example/db";
    const result = evaluate({ providerTitle });
    const reformulated = evaluate({ providerTitle: "Different accessory spacer" });
    const otherProduct = evaluate({
      providerTitle,
      draft: draft({}, "provider-product-2"),
    });
    const warning = warningByCode(result, "missing-frame-title-signal");
    const fingerprint = warningByCode(
      result,
      "missing-frame-title-signal",
    ).fingerprint;

    expect(warning.details).toEqual({ titleSignal: "missing" });
    expect("titleDigest" in warning.details).toBe(false);
    expect("providerProductId" in warning.details).toBe(false);
    expect(fingerprint).not.toContain(providerTitle);
    expect(JSON.stringify(result)).not.toContain(providerTitle);
    expect(fingerprint).not.toContain("postgres://");
    expect(fingerprint).not.toContain("secret.example");
    expect(fingerprint).toBe(
      warningByCode(reformulated, "missing-frame-title-signal").fingerprint,
    );
    expect(fingerprint).not.toBe(
      warningByCode(otherProduct, "missing-frame-title-signal").fingerprint,
    );
  });
});

describe("frame publication quality specifications", () => {
  it("accepts 16x16 motor mount patterns", () => {
    const result = evaluate({
      draft: draft({ specifications: { motor_mount_patterns_mm: ["16x16"] } }),
    });

    expect(codes(result).blockers).not.toContain(
      "placeholder-motor-mount-pattern",
    );
  });

  it("blocks placeholder motor mount patterns", () => {
    const result = evaluate({
      draft: draft({ specifications: { motor_mount_patterns_mm: ["unknown"] } }),
    });

    expect(codes(result).blockers).toContain("placeholder-motor-mount-pattern");
  });

  it("accepts multiple real motor mount patterns", () => {
    const result = evaluate({
      draft: draft({
        specifications: { motor_mount_patterns_mm: ["16x16", "19x19", "12x12"] },
      }),
    });

    expect(codes(result).blockers).not.toContain(
      "placeholder-motor-mount-pattern",
    );
  });

  it("accepts 20x20 stack mount patterns", () => {
    const result = evaluate({
      draft: draft({ specifications: { stack_mount_patterns_mm: ["20x20"] } }),
    });

    expect(codes(result).blockers).not.toContain(
      "placeholder-stack-mount-pattern",
    );
  });

  it("blocks placeholder stack mount patterns", () => {
    const result = evaluate({
      draft: draft({ specifications: { stack_mount_patterns_mm: ["test"] } }),
    });

    expect(codes(result).blockers).toContain("placeholder-stack-mount-pattern");
  });

  it("accepts freestyle-x frame format", () => {
    const result = evaluate({
      draft: draft({ specifications: { frame_format: "freestyle-x" } }),
    });

    expect(codes(result).blockers).not.toContain("placeholder-frame-format");
  });

  it("accepts deadcat frame format", () => {
    const result = evaluate({
      draft: draft({ specifications: { frame_format: "deadcat" } }),
    });

    expect(codes(result).blockers).not.toContain("placeholder-frame-format");
  });

  it("blocks placeholder frame formats", () => {
    const result = evaluate({
      draft: draft({ specifications: { frame_format: "placeholder" } }),
    });

    expect(codes(result).blockers).toContain("placeholder-frame-format");
  });
});

describe("frame publication quality extraction differences", () => {
  it("does not warn when wheelbase matches extraction", () => {
    expect(codes(evaluate()).warnings).not.toContain(
      "confirmed-value-differs-from-extraction",
    );
  });

  it("warns when wheelbase differs from extraction", () => {
    const result = evaluate({
      draft: draft({ specifications: { wheelbase_mm: 226 } }),
    });

    expect(result.warnings).toContainEqual(
      expect.objectContaining({
        code: "confirmed-value-differs-from-extraction",
        fields: ["specifications.wheelbase_mm"],
        details: expect.objectContaining({
          field: "wheelbase_mm",
          confirmedValue: "226",
          extractedValue: "225",
          extractionConfidence: "high",
        }),
      }),
    );
  });

  it("does not warn when max prop size matches extraction", () => {
    expect(codes(evaluate()).warnings).not.toContain(
      "confirmed-value-differs-from-extraction",
    );
  });

  it("warns when max prop size differs from extraction", () => {
    const result = evaluate({
      draft: draft({ specifications: { max_prop_size_inches: 5.1 } }),
    });

    expect(result.warnings).toContainEqual(
      expect.objectContaining({
        code: "confirmed-value-differs-from-extraction",
        fields: ["specifications.max_prop_size_inches"],
      }),
    );
  });

  it("does not warn when extraction is absent", () => {
    const result = evaluate({
      draft: draft({ specifications: { wheelbase_mm: 226 } }),
      extraction: null,
    });

    expect(codes(result).warnings).not.toContain(
      "confirmed-value-differs-from-extraction",
    );
  });

  it("does not warn when extraction is obsolete", () => {
    const result = evaluate({
      draft: draft({ specifications: { wheelbase_mm: 226 } }),
      extraction: extraction(undefined, { extractorVersion: "spec-rules-v1" }),
    });
    const missingVersion = evaluate({
      draft: draft({ specifications: { wheelbase_mm: 226 } }),
      extraction: {
        category: "frame",
        specifications: { wheelbaseMm: extracted(225, "high", "225mm") },
      } as unknown as EvaluateFramePublicationQualityInput["extraction"],
    });

    expect(codes(result).warnings).not.toContain(
      "confirmed-value-differs-from-extraction",
    );
    expect(codes(missingVersion).warnings).not.toContain(
      "confirmed-value-differs-from-extraction",
    );
  });

  it("does not warn when extraction is not frame", () => {
    const result = evaluate({
      draft: draft({ specifications: { wheelbase_mm: 226 } }),
      extraction: extraction(undefined, { category: "motor" }),
    });
    const missingCategory = evaluate({
      draft: draft({ specifications: { wheelbase_mm: 226 } }),
      extraction: {
        extractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
        specifications: { wheelbaseMm: extracted(225, "high", "225mm") },
      } as unknown as EvaluateFramePublicationQualityInput["extraction"],
    });

    expect(codes(result).warnings).not.toContain(
      "confirmed-value-differs-from-extraction",
    );
    expect(codes(missingCategory).warnings).not.toContain(
      "confirmed-value-differs-from-extraction",
    );
  });

  it("does not warn when extracted numbers are invalid", () => {
    const result = evaluate({
      draft: draft({
        specifications: { wheelbase_mm: 226, max_prop_size_inches: 5.1 },
      }),
      extraction: extraction({
        supportedPropSizeIn: extracted(0, "high", "0 inch"),
        wheelbaseMm: extracted(-225, "high", "-225mm"),
      }),
    });

    expect(codes(result).warnings).not.toContain(
      "confirmed-value-differs-from-extraction",
    );
  });
});

describe("frame publication quality fingerprints and compatibility", () => {
  it("keeps fingerprints stable for the same input", () => {
    const first = evaluate({ draft: draft({ specifications: { wheelbase_mm: 226 } }) });
    const second = evaluate({ draft: draft({ specifications: { wheelbase_mm: 226 } }) });
    const differentProduct = evaluate({
      draft: draft({ specifications: { wheelbase_mm: 226 } }, "provider-product-2"),
    });

    expect(warningByCode(first, "confirmed-value-differs-from-extraction").fingerprint)
      .toBe(warningByCode(second, "confirmed-value-differs-from-extraction").fingerprint);
    expect(warningByCode(first, "confirmed-value-differs-from-extraction").fingerprint)
      .not.toBe(
        warningByCode(differentProduct, "confirmed-value-differs-from-extraction")
          .fingerprint,
      );
  });

  it("changes fingerprint when the confirmed value changes", () => {
    const first = evaluate({ draft: draft({ specifications: { wheelbase_mm: 226 } }) });
    const second = evaluate({ draft: draft({ specifications: { wheelbase_mm: 227 } }) });

    expect(warningByCode(first, "confirmed-value-differs-from-extraction").fingerprint)
      .not.toBe(warningByCode(second, "confirmed-value-differs-from-extraction").fingerprint);
  });

  it("changes fingerprint when the extracted value changes", () => {
    const first = evaluate({ draft: draft({ specifications: { wheelbase_mm: 226 } }) });
    const second = evaluate({
      draft: draft({ specifications: { wheelbase_mm: 226 } }),
      extraction: extraction({ wheelbaseMm: extracted(224, "high", "224mm") }),
    });

    expect(warningByCode(first, "confirmed-value-differs-from-extraction").fingerprint)
      .not.toBe(warningByCode(second, "confirmed-value-differs-from-extraction").fingerprint);
  });

  it("does not include raw evidence in fingerprints", () => {
    const evidence = "raw evidence with ; = , postgres://secret.example/db";
    const result = evaluate({
      draft: draft({ specifications: { wheelbase_mm: 226 } }),
      extraction: extraction({ wheelbaseMm: extracted(225, "high", evidence) }),
    });
    const changedEvidence = evaluate({
      draft: draft({ specifications: { wheelbase_mm: 226 } }),
      extraction: extraction({
        wheelbaseMm: extracted(225, "high", "rewritten evidence with same value"),
      }),
    });
    const warning = warningByCode(result, "confirmed-value-differs-from-extraction");
    const fingerprint = warning.fingerprint;

    expect("evidenceDigest" in warning.details).toBe(false);
    expect("providerProductId" in warning.details).toBe(false);
    expect(fingerprint).toMatch(/^frame-quality-v1:[a-f0-9]{64}$/);
    expect(fingerprint).toBe(
      warningByCode(changedEvidence, "confirmed-value-differs-from-extraction")
        .fingerprint,
    );
    expect(fingerprint).not.toContain(evidence);
    expect(fingerprint).not.toContain("postgres://");
    expect(fingerprint).not.toContain("secret.example");
  });

  it("recognizes valid acknowledgements", () => {
    const first = evaluate({ providerTitle: "Accessory spacer" });
    const acknowledgement = warningAcknowledgement(first, "missing-frame-title-signal");
    const second = evaluate({
      providerTitle: "Accessory spacer",
      acknowledgedWarnings: [acknowledgement],
    });
    const otherProduct = evaluate({
      providerTitle: "Accessory spacer",
      draft: draft({}, "provider-product-2"),
      acknowledgedWarnings: [acknowledgement],
    });

    expect(second.acknowledgedWarnings.map((item) => item.code)).toEqual([
      "missing-frame-title-signal",
    ]);
    expect(second.unacknowledgedWarnings).toEqual([]);
    expect(second.canProceedToPublicationValidation).toBe(true);
    expect(otherProduct.acknowledgedWarnings).toEqual([]);
    expect(otherProduct.staleAcknowledgements).toEqual([acknowledgement]);
    expect(otherProduct.unacknowledgedWarnings.map((item) => item.code)).toEqual([
      "missing-frame-title-signal",
    ]);
    expect(otherProduct.canProceedToPublicationValidation).toBe(false);
  });

  it("rejects acknowledgements from a previous state", () => {
    const first = evaluate({ providerTitle: "Accessory spacer" });
    const acknowledgement = warningAcknowledgement(first, "missing-frame-title-signal");
    const reformulated = evaluate({
      providerTitle: "Accessory spacer changed",
      acknowledgedWarnings: [acknowledgement],
    });
    const resolved = evaluate({
      providerTitle: "5 inch FPV frame kit",
      acknowledgedWarnings: [acknowledgement],
    });

    expect(reformulated.staleAcknowledgements).toEqual([]);
    expect(reformulated.acknowledgedWarnings.map((item) => item.code)).toEqual([
      "missing-frame-title-signal",
    ]);
    expect(resolved.staleAcknowledgements).toEqual([acknowledgement]);
    expect(resolved.canProceedToPublicationValidation).toBe(false);
  });

  it("keeps multiple warnings deterministic", () => {
    const first = evaluate({
      providerTitle: "Accessory spacer",
      classification: { category: "unknown", confidence: "high" },
      draft: draft({ specifications: { wheelbase_mm: 226, max_prop_size_inches: 5.1 } }),
    });
    const second = evaluate({
      providerTitle: "Accessory spacer",
      classification: { category: "unknown", confidence: "high" },
      draft: draft({ specifications: { wheelbase_mm: 226, max_prop_size_inches: 5.1 } }),
    });

    expect(first.warnings).toEqual(second.warnings);
    expect(first.warnings.map((item) => item.fields)).toEqual([
      ["providerProduct.title"],
      ["classification.category"],
      ["specifications.wheelbase_mm"],
      ["specifications.max_prop_size_inches"],
    ]);
  });

  it("returns a serializable result without sensitive data", () => {
    const result = evaluate({
      providerTitle: "Accessory spacer postgres://user:secret@remote.example/db",
      draft: draft({ specifications: { wheelbase_mm: 226 } }),
      extraction: extraction({
        wheelbaseMm: extracted(
          225,
          "high",
          "raw evidence postgres://user:secret@remote.example/db",
        ),
      }),
    });
    const serialized = JSON.stringify(result);

    expect(JSON.parse(serialized)).toEqual(result);
    expect(serialized).not.toContain("postgres://");
    expect(serialized).not.toContain("secret");
    expect(serialized).not.toContain("remote.example");
  });
});
