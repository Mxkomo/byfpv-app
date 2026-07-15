import { describe, expect, it } from "vitest";
import {
  PropellerSpecificationsSchema,
  safeParsePropellerSpecifications,
} from "../../features/catalog/propeller-specifications";
import { FPV_PRODUCT_SPEC_EXTRACTOR_VERSION } from "../product-spec-extraction/product-spec-extractor";
import type {
  ExtractedSpecConfidence,
  ExtractedSpecValue,
  PropellerSpecs,
} from "../product-spec-extraction/product-spec-types";
import {
  preparePropellerPublicationDraft,
  validateReadyPropellerDraftSpecifications,
} from "./propeller-publication-draft";
import type {
  PreparePropellerPublicationDraftInput,
  PropellerPublicationDraftOverrides,
} from "./provider-publication-draft-types";

function extracted<T>(
  value: T,
  confidence: ExtractedSpecConfidence = "high",
  evidence = `${value}`,
): ExtractedSpecValue<T> {
  return {
    value,
    confidence,
    evidence,
  };
}

function providerProduct(
  overrides: Partial<PreparePropellerPublicationDraftInput["providerProduct"]> = {},
): PreparePropellerPublicationDraftInput["providerProduct"] {
  return {
    id: "provider-product-1",
    reviewStatus: "approved",
    reviewedCategory: "propeller",
    title: "HQProp 5x4.3x3 propeller",
    imageUrl: "https://example.test/propeller.jpg",
    ...overrides,
  };
}

function extraction(
  specifications: PropellerSpecs = {
    diameterIn: extracted(5, "high", "5 inch"),
    pitchIn: extracted(4.3, "high", "4.3 pitch"),
    bladeCount: extracted(3, "high", "3 blades"),
  },
): NonNullable<PreparePropellerPublicationDraftInput["extraction"]> {
  return {
    extractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
    category: "propeller",
    specifications,
  };
}

function fullHumanOverrides(
  overrides: PropellerPublicationDraftOverrides = {},
): PropellerPublicationDraftOverrides {
  return {
    brand: "HQProp",
    model: "Ethix S5",
    slug: "hqprop-ethix-s5",
    specifications: {
      diameter_inches: 5,
      pitch_inches: 4.3,
      blade_count: 3,
      shaft_hole_mm: 5,
      hub_thickness_mm: 6,
      propeller_weight_grams: 4.2,
      material: "polycarbonate",
      mount_type: "t-mount",
      ...overrides.specifications,
    },
    ...overrides,
  };
}

function prepare(
  overrides: Partial<PreparePropellerPublicationDraftInput> = {},
) {
  return preparePropellerPublicationDraft({
    providerProduct: providerProduct(overrides.providerProduct),
    extraction: overrides.extraction === undefined ? extraction() : overrides.extraction,
    overrides: overrides.overrides,
  });
}

function expectDraftError(run: () => unknown, code: string) {
  try {
    run();
    throw new Error("Expected provider publication draft error.");
  } catch (error) {
    expect(error).toMatchObject({ code });
  }
}

describe("propeller publication draft preconditions", () => {
  it("accepts an approved propeller provider product", () => {
    const draft = prepare({ extraction: null });

    expect(draft.providerProductId).toBe("provider-product-1");
    expect(draft.reviewedCategory).toBe("propeller");
  });

  it("rejects pending provider products", () => {
    expectDraftError(() =>
      prepare({
        providerProduct: providerProduct({ reviewStatus: "pending" }),
      }),
    "invalid-input");
  });

  it("rejects rejected provider products", () => {
    expectDraftError(() =>
      prepare({
        providerProduct: providerProduct({ reviewStatus: "rejected" }),
      }),
    "invalid-input");
  });

  it("rejects a null reviewedCategory", () => {
    expectDraftError(() =>
      prepare({
        providerProduct: providerProduct({ reviewedCategory: null }),
      }),
    "unsupported-category");
  });

  it("rejects another reviewedCategory", () => {
    expectDraftError(() =>
      prepare({
        providerProduct: providerProduct({ reviewedCategory: "motor" }),
      }),
    "unsupported-category");
  });

  it("rejects an empty providerProductId", () => {
    expectDraftError(() =>
      prepare({
        providerProduct: providerProduct({ id: " " }),
      }),
    "invalid-input");
  });
});

describe("propeller publication draft extraction", () => {
  it("marks extracted fields as missing when extraction is absent", () => {
    const draft = prepare({ extraction: null });

    expect(draft.specifications.diameter_inches.status).toBe("missing");
    expect(draft.specifications.pitch_inches.status).toBe("missing");
    expect(draft.specifications.blade_count.status).toBe("missing");
  });

  it("accepts propeller spec-rules-v2 extraction", () => {
    const draft = prepare();

    expect(draft.specifications.diameter_inches).toMatchObject({
      status: "suggested",
      source: "extracted",
      value: 5,
    });
  });

  it("rejects incompatible extraction categories", () => {
    expectDraftError(() =>
      prepare({
        extraction: {
          ...extraction(),
          category: "motor",
        },
      }),
    "unsupported-category");
  });

  it("rejects unsupported extraction versions", () => {
    expectDraftError(() =>
      prepare({
        extraction: {
          ...extraction(),
          extractorVersion: "spec-rules-v1",
        },
      }),
    "unsupported-version");
  });

  it("turns high-confidence diameter into a suggestion", () => {
    const draft = prepare({
      extraction: extraction({
        diameterIn: extracted(5.1, "high", "5.1 inch"),
      }),
    });

    expect(draft.specifications.diameter_inches).toMatchObject({
      status: "suggested",
      source: "extracted",
      confidence: "high",
      value: 5.1,
    });
  });

  it("requires confirmation for medium-confidence pitch", () => {
    const draft = prepare({
      extraction: extraction({
        pitchIn: extracted(4.3, "medium", "4.3 pitch"),
      }),
    });

    expect(draft.specifications.pitch_inches).toMatchObject({
      confidence: "medium",
      requiresHumanConfirmation: true,
    });
    expect(draft.readiness.fieldsRequiringHumanConfirmation).toContain(
      "specifications.pitch_inches",
    );
  });

  it("signals low-confidence bladeCount", () => {
    const draft = prepare({
      extraction: extraction({
        bladeCount: extracted(3, "low", "3 blades"),
      }),
    });

    expect(draft.readiness.lowConfidenceFields).toContain(
      "specifications.blade_count",
    );
  });

  it("keeps extraction evidence", () => {
    const draft = prepare({
      extraction: extraction({
        diameterIn: extracted(5, "high", "printed 5 inch"),
      }),
    });

    expect(draft.specifications.diameter_inches).toMatchObject({
      evidence: "printed 5 inch",
    });
  });
});

describe("propeller publication draft variant sensitivity", () => {
  it("keeps high-confidence diameter requiring confirmation", () => {
    const draft = prepare();

    expect(draft.specifications.diameter_inches).toMatchObject({
      confidence: "high",
      requiresHumanConfirmation: true,
      variantSensitive: true,
    });
  });

  it("keeps high-confidence pitch requiring confirmation", () => {
    const draft = prepare();

    expect(draft.specifications.pitch_inches).toMatchObject({
      confidence: "high",
      requiresHumanConfirmation: true,
      variantSensitive: true,
    });
  });

  it("keeps high-confidence bladeCount requiring confirmation", () => {
    const draft = prepare();

    expect(draft.specifications.blade_count).toMatchObject({
      confidence: "high",
      requiresHumanConfirmation: true,
      variantSensitive: true,
    });
  });

  it("lists the three extracted propeller variant-sensitive fields", () => {
    const draft = prepare();

    expect(draft.readiness.variantSensitiveFields).toEqual([
      "specifications.diameter_inches",
      "specifications.pitch_inches",
      "specifications.blade_count",
    ]);
  });

  it("does not become ready with only complete high-confidence extraction", () => {
    const draft = prepare({
      overrides: {
        brand: "HQProp",
        model: "Ethix S5",
        slug: "hqprop-ethix-s5",
        specifications: {
          shaft_hole_mm: 5,
          hub_thickness_mm: 6,
          propeller_weight_grams: 4.2,
          material: "polycarbonate",
          mount_type: "t-mount",
        },
      },
    });

    expect(draft.readiness.status).toBe("incomplete");
    expect(draft.readiness.fieldsRequiringHumanConfirmation).toContain(
      "specifications.diameter_inches",
    );
  });
});

describe("propeller publication draft identity", () => {
  it("marks brand as missing without override", () => {
    const draft = prepare();

    expect(draft.identity.brand.status).toBe("missing");
  });

  it("accepts brand override as confirmed human input", () => {
    const draft = prepare({ overrides: { brand: " HQProp " } });

    expect(draft.identity.brand).toEqual({
      status: "confirmed",
      source: "human",
      value: "HQProp",
    });
  });

  it("turns provider title into a model suggestion requiring confirmation", () => {
    const draft = prepare();

    expect(draft.identity.model).toEqual({
      status: "suggested",
      source: "derived",
      value: "HQProp 5x4.3x3 propeller",
      derivedFrom: ["providerProduct.title"],
      requiresHumanConfirmation: true,
    });
  });

  it("accepts model override as confirmed human input", () => {
    const draft = prepare({ overrides: { model: " Ethix S5 " } });

    expect(draft.identity.model).toEqual({
      status: "confirmed",
      source: "human",
      value: "Ethix S5",
    });
  });

  it("marks slug as missing without override", () => {
    const draft = prepare();

    expect(draft.identity.slug.status).toBe("missing");
  });

  it("accepts slug override and keeps uniqueness check required", () => {
    const draft = prepare({ overrides: { slug: "hqprop-ethix-s5" } });

    expect(draft.identity.slug).toEqual({
      status: "confirmed",
      source: "human",
      value: "hqprop-ethix-s5",
    });
    expect(draft.readiness.slugUniquenessCheckRequired).toBe(true);
  });
});

describe("propeller publication draft human specifications", () => {
  it("replaces an extracted field with a human override", () => {
    const draft = prepare({
      overrides: {
        specifications: {
          diameter_inches: 5.2,
        },
      },
    });

    expect(draft.specifications.diameter_inches).toEqual({
      status: "confirmed",
      source: "human",
      value: 5.2,
    });
  });

  it("does not keep confidence on a human override", () => {
    const draft = prepare({
      overrides: {
        specifications: {
          diameter_inches: 5.2,
        },
      },
    });

    expect("confidence" in draft.specifications.diameter_inches).toBe(false);
  });

  it("marks the five non-extracted propeller specs as missing without override", () => {
    const draft = prepare();

    expect(draft.readiness.missingFields).toEqual(
      expect.arrayContaining([
        "specifications.shaft_hole_mm",
        "specifications.hub_thickness_mm",
        "specifications.propeller_weight_grams",
        "specifications.material",
        "specifications.mount_type",
      ]),
    );
  });

  it("rejects invalid numeric overrides", () => {
    expectDraftError(() =>
      prepare({
        overrides: {
          specifications: {
            diameter_inches: -1,
          },
        },
      }),
    "invalid-input");
  });

  it("rejects invalid string overrides", () => {
    expectDraftError(() =>
      prepare({
        overrides: {
          specifications: {
            material: " ",
          },
        },
      }),
    "invalid-input");
  });

  it("rejects explicit non-http image URL overrides", () => {
    expectDraftError(() =>
      prepare({
        overrides: {
          imageUrl: "javascript:alert(1)",
        },
      }),
    "invalid-input");
  });
});

describe("propeller publication draft readiness and price", () => {
  it("stays incomplete with missing required fields", () => {
    const draft = prepare({ extraction: null });

    expect(draft.readiness.status).toBe("incomplete");
    expect(draft.readiness.missingFields.length).toBeGreaterThan(0);
  });

  it("stays incomplete with confirmations remaining", () => {
    const draft = prepare({
      overrides: {
        brand: "HQProp",
        slug: "hqprop-ethix-s5",
        specifications: {
          shaft_hole_mm: 5,
          hub_thickness_mm: 6,
          propeller_weight_grams: 4.2,
          material: "polycarbonate",
          mount_type: "t-mount",
        },
      },
    });

    expect(draft.readiness.status).toBe("incomplete");
    expect(draft.readiness.fieldsRequiringHumanConfirmation.length).toBeGreaterThan(
      0,
    );
  });

  it("becomes ready-for-publication-validation with complete human input", () => {
    const draft = prepare({
      overrides: fullHumanOverrides(),
    });

    expect(draft.readiness.status).toBe("ready-for-publication-validation");
    expect(draft.readiness.missingFields).toEqual([]);
    expect(draft.readiness.fieldsRequiringHumanConfirmation).toEqual([]);
  });

  it("validates ready specs with the real PropellerSpecificationsSchema", () => {
    const draft = prepare({
      overrides: fullHumanOverrides(),
    });
    const specifications = validateReadyPropellerDraftSpecifications(draft);

    expect(PropellerSpecificationsSchema.safeParse(specifications).success).toBe(
      true,
    );
    expect(safeParsePropellerSpecifications(specifications).success).toBe(true);
  });

  it("keeps priceCents null", () => {
    const draft = prepare({
      overrides: fullHumanOverrides(),
    });

    expect(draft.price).toEqual({
      priceCents: null,
      source: "market-offer-not-global-price",
    });
  });
});
