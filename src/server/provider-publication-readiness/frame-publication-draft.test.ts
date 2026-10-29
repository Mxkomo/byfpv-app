import { describe, expect, it } from "vitest";
import { FrameSpecificationsSchema } from "../../features/catalog/frame-specifications";
import { FPV_PRODUCT_SPEC_EXTRACTOR_VERSION } from "../product-spec-extraction/product-spec-extractor";
import type {
  ExtractedSpecConfidence,
  ExtractedSpecValue,
  FrameSpecs,
} from "../product-spec-extraction/product-spec-types";
import { ProviderPublicationDraftError } from "./provider-publication-draft-errors";
import {
  prepareFramePublicationDraft,
  validateReadyFrameDraftSpecifications,
  type FramePublicationDraftOverrides,
  type PrepareFramePublicationDraftInput,
} from "./frame-publication-draft";

function extracted<T>(
  value: T,
  confidence: ExtractedSpecConfidence = "high",
  evidence = String(value),
): ExtractedSpecValue<T> {
  return { value, confidence, evidence };
}

function providerProduct(
  overrides: Partial<PrepareFramePublicationDraftInput["providerProduct"]> = {},
): PrepareFramePublicationDraftInput["providerProduct"] {
  return {
    providerProductId: "provider-product-1",
    reviewStatus: "approved",
    reviewedCategory: "frame",
    title: "ByFPV 5 inch 225mm wheelbase frame kit",
    imageUrl: "https://example.test/frame.jpg",
    ...overrides,
  };
}

function frameExtraction(
  specifications: FrameSpecs = {
    supportedPropSizeIn: extracted(5, "high", "5 inch frame"),
    wheelbaseMm: extracted(225, "high", "225mm wheelbase"),
  },
  overrides: Partial<NonNullable<PrepareFramePublicationDraftInput["extraction"]>> = {},
): NonNullable<PrepareFramePublicationDraftInput["extraction"]> {
  return {
    extractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
    category: "frame",
    specifications,
    ...overrides,
  };
}

function completeOverrides(
  overrides: FramePublicationDraftOverrides = {},
): FramePublicationDraftOverrides {
  const { specifications, ...identityOverrides } = overrides;

  return {
    brand: "ByFPV",
    model: "Demo Frame 5",
    slug: "byfpv-demo-frame-5",
    description: null,
    imageUrl: null,
    specifications: {
      wheelbase_mm: 225,
      max_prop_size_inches: 5,
      motor_mount_patterns_mm: ["16x16", "19x19"],
      stack_mount_patterns_mm: ["20x20", "30.5x30.5"],
      camera_widths_mm: [19, 20],
      frame_weight_grams: 118,
      frame_format: "freestyle-x",
      ...specifications,
    },
    ...identityOverrides,
  };
}

function prepare(
  overrides: {
    providerProduct?: Partial<PrepareFramePublicationDraftInput["providerProduct"]>;
    extraction?: PrepareFramePublicationDraftInput["extraction"];
    overrides?: FramePublicationDraftOverrides;
  } = {},
) {
  return prepareFramePublicationDraft({
    providerProduct: providerProduct(overrides.providerProduct),
    extraction:
      overrides.extraction === undefined ? frameExtraction() : overrides.extraction,
    overrides: overrides.overrides,
  });
}

function expectDraftErrorCode(
  action: () => unknown,
  code: ProviderPublicationDraftError["code"],
) {
  expect(action).toThrow(ProviderPublicationDraftError);

  try {
    action();
  } catch (error) {
    expect(error).toBeInstanceOf(ProviderPublicationDraftError);
    expect((error as ProviderPublicationDraftError).code).toBe(code);
  }
}

describe("frame publication draft source and preconditions", () => {
  it("accepts an approved provider product reviewed as frame", () => {
    const draft = prepare({ overrides: completeOverrides() });

    expect(draft.category).toBe("frame");
    expect(draft.providerProductId).toBe("provider-product-1");
  });

  it("rejects non-approved provider products", () => {
    expectDraftErrorCode(
      () => prepare({ providerProduct: { reviewStatus: "pending" } }),
      "invalid-input",
    );
    expectDraftErrorCode(
      () => prepare({ providerProduct: { reviewStatus: "rejected" } }),
      "invalid-input",
    );
  });

  it("rejects a missing reviewedCategory", () => {
    expectDraftErrorCode(
      () => prepare({ providerProduct: { reviewedCategory: null } }),
      "unsupported-category",
    );
  });

  it("rejects a non-frame reviewedCategory", () => {
    expectDraftErrorCode(
      () => prepare({ providerProduct: { reviewedCategory: "motor" } }),
      "unsupported-category",
    );
  });

  it("accepts current frame extraction", () => {
    const draft = prepare();

    expect(draft.specifications.wheelbase_mm.status).toBe("suggested");
    expect(draft.specifications.max_prop_size_inches.status).toBe("suggested");
  });

  it("creates an incomplete draft when extraction is absent", () => {
    const draft = prepare({ extraction: null });

    expect(draft.readiness.status).toBe("incomplete");
    expect(draft.readiness.missingFields).toContain("specifications.wheelbase_mm");
    expect(draft.readiness.missingFields).toContain(
      "specifications.max_prop_size_inches",
    );
  });

  it("rejects incompatible extraction categories", () => {
    expectDraftErrorCode(
      () => prepare({ extraction: frameExtraction({}, { category: "motor" }) }),
      "unsupported-category",
    );
  });

  it("rejects unsupported extractor versions", () => {
    expectDraftErrorCode(
      () =>
        prepare({
          extraction: frameExtraction({}, { extractorVersion: "spec-rules-v1" }),
        }),
      "unsupported-version",
    );
  });
});

describe("frame publication draft identity", () => {
  it("marks brand as missing without override", () => {
    const draft = prepare();

    expect(draft.identity.brand).toEqual({ status: "missing", source: "missing" });
    expect(draft.readiness.missingFields).toContain("identity.brand");
  });

  it("keeps model missing without override and no provider title", () => {
    const draft = prepare({ providerProduct: { title: null } });

    expect(draft.identity.model).toEqual({ status: "missing", source: "missing" });
    expect(draft.readiness.missingFields).toContain("identity.model");
  });

  it("marks slug as missing without override", () => {
    const draft = prepare();

    expect(draft.identity.slug).toEqual({ status: "missing", source: "missing" });
    expect(draft.readiness.missingFields).toContain("identity.slug");
  });

  it("rejects invalid slugs", () => {
    expectDraftErrorCode(
      () => prepare({ overrides: { slug: "ByFPV Frame" } }),
      "invalid-input",
    );
  });

  it("accepts null description as a human override", () => {
    const draft = prepare({ overrides: { description: null } });

    expect(draft.identity.description).toEqual({
      status: "confirmed",
      source: "human",
      value: null,
    });
  });

  it("keeps a provider image as a suggestion only", () => {
    const overridesWithoutImage = completeOverrides();
    delete overridesWithoutImage.imageUrl;
    const draft = prepare({ overrides: overridesWithoutImage });

    expect(draft.identity.imageUrl).toMatchObject({
      status: "suggested",
      source: "derived",
      value: "https://example.test/frame.jpg",
      requiresHumanConfirmation: true,
    });
    expect(draft.readiness.fieldsRequiringHumanConfirmation).not.toContain(
      "identity.imageUrl",
    );
    expect(draft.readiness.status).toBe("ready-for-publication-validation");
  });

  it("confirms an explicit image override", () => {
    const draft = prepare({
      overrides: { imageUrl: " https://example.test/public-frame.jpg " },
    });

    expect(draft.identity.imageUrl).toEqual({
      status: "confirmed",
      source: "human",
      value: "https://example.test/public-frame.jpg",
    });
  });

  it("keeps an explicit null image override as null", () => {
    const draft = prepare({ overrides: { imageUrl: null } });

    expect(draft.identity.imageUrl).toEqual({
      status: "confirmed",
      source: "human",
      value: null,
    });
  });
});

describe("frame publication draft suggestions and confirmations", () => {
  it("maps wheelbaseMm to a wheelbase_mm suggestion", () => {
    const draft = prepare({
      extraction: frameExtraction({
        wheelbaseMm: extracted(230, "medium", "230mm wheelbase"),
      }),
    });

    expect(draft.specifications.wheelbase_mm).toMatchObject({
      status: "suggested",
      source: "extracted",
      value: 230,
      confidence: "medium",
      evidence: "230mm wheelbase",
    });
  });

  it("keeps suggested wheelbase_mm requiring human confirmation", () => {
    const draft = prepare();

    expect(draft.readiness.fieldsRequiringHumanConfirmation).toContain(
      "specifications.wheelbase_mm",
    );
    expect(draft.readiness.variantSensitiveFields).toContain(
      "specifications.wheelbase_mm",
    );
  });

  it("confirms wheelbase_mm with a human override", () => {
    const draft = prepare({
      overrides: { specifications: { wheelbase_mm: 226 } },
    });

    expect(draft.specifications.wheelbase_mm).toEqual({
      status: "confirmed",
      source: "human",
      value: 226,
    });
    expect(draft.readiness.fieldsRequiringHumanConfirmation).not.toContain(
      "specifications.wheelbase_mm",
    );
  });

  it("maps supportedPropSizeIn to a max_prop_size_inches suggestion", () => {
    const draft = prepare({
      extraction: frameExtraction({
        supportedPropSizeIn: extracted(3.5, "high", "3.5 inch frame"),
      }),
    });

    expect(draft.specifications.max_prop_size_inches).toMatchObject({
      status: "suggested",
      source: "extracted",
      value: 3.5,
      confidence: "high",
      evidence: "3.5 inch frame",
    });
  });

  it("keeps suggested max_prop_size_inches requiring human confirmation", () => {
    const draft = prepare();

    expect(draft.readiness.fieldsRequiringHumanConfirmation).toContain(
      "specifications.max_prop_size_inches",
    );
    expect(draft.readiness.variantSensitiveFields).toContain(
      "specifications.max_prop_size_inches",
    );
  });

  it("confirms max_prop_size_inches with a human override", () => {
    const draft = prepare({
      overrides: { specifications: { max_prop_size_inches: 5.1 } },
    });

    expect(draft.specifications.max_prop_size_inches).toEqual({
      status: "confirmed",
      source: "human",
      value: 5.1,
    });
    expect(draft.readiness.fieldsRequiringHumanConfirmation).not.toContain(
      "specifications.max_prop_size_inches",
    );
  });

  it("lists low-confidence extracted fields", () => {
    const draft = prepare({
      extraction: frameExtraction({
        supportedPropSizeIn: extracted(5, "low", "5 inch frame"),
        wheelbaseMm: extracted(225, "low", "225mm wheelbase"),
      }),
    });

    expect(draft.readiness.lowConfidenceFields).toEqual([
      "specifications.wheelbase_mm",
      "specifications.max_prop_size_inches",
    ]);
  });

  it("does not fabricate suggestions without extraction or invalid extracted values", () => {
    const draft = prepare({ extraction: null });

    expect(draft.specifications.wheelbase_mm).toEqual({
      status: "missing",
      source: "missing",
    });
    expect(draft.specifications.max_prop_size_inches).toEqual({
      status: "missing",
      source: "missing",
    });

    const invalidWheelbaseDraft = prepare({
      extraction: frameExtraction({
        wheelbaseMm: extracted(-225, "high", "-225mm wheelbase"),
      }),
    });
    const invalidPropSizeDraft = prepare({
      extraction: frameExtraction({
        supportedPropSizeIn: extracted(0, "high", "0 inch frame"),
      }),
    });

    expect(invalidWheelbaseDraft.specifications.wheelbase_mm).toEqual({
      status: "missing",
      source: "missing",
    });
    expect(invalidPropSizeDraft.specifications.max_prop_size_inches).toEqual({
      status: "missing",
      source: "missing",
    });
  });
});

describe("frame publication draft required specifications", () => {
  it("marks motor_mount_patterns_mm as missing without override", () => {
    const draft = prepare();

    expect(draft.readiness.missingFields).toContain(
      "specifications.motor_mount_patterns_mm",
    );
  });

  it("marks stack_mount_patterns_mm as missing without override", () => {
    const draft = prepare();

    expect(draft.readiness.missingFields).toContain(
      "specifications.stack_mount_patterns_mm",
    );
  });

  it("marks camera_widths_mm as missing without override", () => {
    const draft = prepare();

    expect(draft.readiness.missingFields).toContain(
      "specifications.camera_widths_mm",
    );
  });

  it("marks frame_weight_grams as missing without override", () => {
    const draft = prepare();

    expect(draft.readiness.missingFields).toContain(
      "specifications.frame_weight_grams",
    );
  });

  it("marks frame_format as missing without override", () => {
    const draft = prepare();

    expect(draft.readiness.missingFields).toContain("specifications.frame_format");
  });

  it("rejects empty mount pattern arrays", () => {
    expectDraftErrorCode(
      () =>
        prepare({
          overrides: {
            specifications: { motor_mount_patterns_mm: [] },
          },
        }),
      "invalid-input",
    );
    expectDraftErrorCode(
      () =>
        prepare({
          overrides: {
            specifications: {
              wheelbase_mm: 225,
              unsupported_field: "must-be-rejected",
            } as FramePublicationDraftOverrides["specifications"],
          },
        }),
      "invalid-input",
    );
  });

  it("rejects non-positive camera widths", () => {
    expectDraftErrorCode(
      () =>
        prepare({
          overrides: {
            specifications: { camera_widths_mm: [19, 0] },
          },
        }),
      "invalid-input",
    );
  });

  it("rejects non-positive frame weights", () => {
    expectDraftErrorCode(
      () =>
        prepare({
          overrides: {
            specifications: { frame_weight_grams: -1 },
          },
        }),
      "invalid-input",
    );
  });
});

describe("frame publication draft final shape", () => {
  it("publishes the reviewer's tinywhoop fields (ducts, frame class)", () => {
    const draft = prepare({
      extraction: null,
      overrides: completeOverrides({
        specifications: { duct_diameter_mm: 31, frame_class: "tinywhoop-65" },
      }),
    });

    expect(draft.readiness.status).toBe("ready-for-publication-validation");
    expect(validateReadyFrameDraftSpecifications(draft)).toMatchObject({
      duct_diameter_mm: 31,
      frame_class: "tinywhoop-65",
    });
  });

  it("becomes ready with all seven confirmed specifications", () => {
    const draft = prepare({
      extraction: null,
      overrides: completeOverrides(),
    });

    expect(draft.readiness.status).toBe("ready-for-publication-validation");
    expect(draft.readiness.fieldsRequiringHumanConfirmation).toEqual([]);
  });

  it("validates final specs exactly with FrameSpecificationsSchema", () => {
    const draft = prepare({
      extraction: null,
      overrides: completeOverrides(),
    });
    const specifications = validateReadyFrameDraftSpecifications(draft);

    expect(specifications).toEqual({
      wheelbase_mm: 225,
      max_prop_size_inches: 5,
      motor_mount_patterns_mm: ["16x16", "19x19"],
      stack_mount_patterns_mm: ["20x20", "30.5x30.5"],
      camera_widths_mm: [19, 20],
      frame_weight_grams: 118,
      frame_format: "freestyle-x",
      digital_vtx_mount_patterns_mm: null,
      // Tinywhoop fields, null unless the reviewer sets them.
      duct_diameter_mm: null,
      frame_class: null,
    });
    expect(FrameSpecificationsSchema.safeParse(specifications).success).toBe(true);

    expectDraftErrorCode(
      () =>
        validateReadyFrameDraftSpecifications({
          ...draft,
          specifications: {
            ...draft.specifications,
            unsupported_field: {
              status: "confirmed",
              source: "human",
              value: "must-be-rejected",
            },
          },
        } as unknown as Parameters<typeof validateReadyFrameDraftSpecifications>[0]),
      "invalid-input",
    );
  });

  it("keeps priceCents null and ignores provider price data", () => {
    const draft = prepareFramePublicationDraft({
      providerProduct: {
        ...providerProduct(),
        priceAmount: "999.99",
        priceCurrency: "EUR",
      } as PrepareFramePublicationDraftInput["providerProduct"],
      extraction: null,
      overrides: completeOverrides(),
    });

    expect(draft.price).toEqual({
      priceCents: null,
      source: "market-offer-not-global-price",
    });
  });

  it("keeps deterministic missing field order for incomplete drafts", () => {
    const draft = prepare({
      providerProduct: { title: null },
      extraction: null,
    });

    expect(draft.readiness.missingFields).toEqual([
      "identity.brand",
      "identity.model",
      "identity.slug",
      "specifications.wheelbase_mm",
      "specifications.max_prop_size_inches",
      "specifications.motor_mount_patterns_mm",
      "specifications.stack_mount_patterns_mm",
      "specifications.camera_widths_mm",
      "specifications.frame_weight_grams",
      "specifications.frame_format",
    ]);
    expect(draft.readiness.status).toBe("incomplete");
  });
});
