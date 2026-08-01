import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { MotorSpecificationsSchema } from "../../features/catalog/motor-specifications";
import { FPV_PRODUCT_SPEC_EXTRACTOR_VERSION } from "../product-spec-extraction/product-spec-extractor";
import type {
  ExtractedSpecConfidence,
  ExtractedSpecValue,
  MotorSpecs,
} from "../product-spec-extraction/product-spec-types";
import { ProviderPublicationDraftError } from "./provider-publication-draft-errors";
import {
  prepareMotorPublicationDraft,
  validateReadyMotorDraftSpecifications,
  type MotorPublicationDraftOverrides,
  type PrepareMotorPublicationDraftInput,
} from "./motor-publication-draft";

function extracted<T>(
  value: T,
  confidence: ExtractedSpecConfidence = "high",
  evidence = String(value),
): ExtractedSpecValue<T> {
  return { value, confidence, evidence };
}

function providerProduct(
  overrides: Partial<PrepareMotorPublicationDraftInput["providerProduct"]> = {},
): PrepareMotorPublicationDraftInput["providerProduct"] {
  return {
    providerProductId: "provider-product-1",
    reviewStatus: "approved",
    reviewedCategory: "motor",
    title: "2207 1950KV brushless motor",
    imageUrl: "https://example.test/motor.jpg",
    ...overrides,
  };
}

function motorExtraction(
  specifications: MotorSpecs = {
    kv: extracted(1950, "high", "1950KV"),
    statorDiameterMm: extracted(22, "high", "2207"),
    statorHeightMm: extracted(7, "high", "2207"),
  },
  overrides: Partial<NonNullable<PrepareMotorPublicationDraftInput["extraction"]>> = {},
): NonNullable<PrepareMotorPublicationDraftInput["extraction"]> {
  return {
    extractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
    category: "motor",
    specifications,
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
    specifications: {
      stator_width_mm: 22,
      stator_height_mm: 7,
      kv: 1950,
      mount_pattern_mm: "16x16",
      propeller_mount_type: "standard-shaft",
      shaft_diameter_mm: 5,
      motor_weight_grams: 33,
      min_battery_cells: 4,
      max_battery_cells: 6,
      ...specifications,
    },
    ...identityOverrides,
  };
}

function prepare(
  overrides: {
    providerProduct?: Partial<PrepareMotorPublicationDraftInput["providerProduct"]>;
    extraction?: PrepareMotorPublicationDraftInput["extraction"];
    overrides?: MotorPublicationDraftOverrides;
  } = {},
) {
  return prepareMotorPublicationDraft({
    providerProduct: providerProduct(overrides.providerProduct),
    extraction:
      overrides.extraction === undefined ? motorExtraction() : overrides.extraction,
    overrides: overrides.overrides,
    confirmations: { identity: true },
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

function captureDraftError(action: () => unknown) {
  try {
    action();
  } catch (error) {
    expect(error).toBeInstanceOf(ProviderPublicationDraftError);

    return error as ProviderPublicationDraftError;
  }

  throw new Error("Expected ProviderPublicationDraftError.");
}

describe("motor publication draft preconditions", () => {
  it("accepts an approved provider product reviewed as motor", () => {
    const draft = prepare({ overrides: completeOverrides() });

    expect(draft.category).toBe("motor");
    expect(draft.providerProductId).toBe("provider-product-1");
  });

  it("rejects pending provider products", () => {
    expectDraftErrorCode(
      () => prepare({ providerProduct: { reviewStatus: "pending" } }),
      "invalid-input",
    );
  });

  it("rejects rejected provider products", () => {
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

  it("rejects a non-motor reviewedCategory", () => {
    expectDraftErrorCode(
      () => prepare({ providerProduct: { reviewedCategory: "propeller" } }),
      "unsupported-category",
    );
  });

  it("rejects an empty providerProductId", () => {
    expectDraftErrorCode(
      () => prepare({ providerProduct: { providerProductId: "  " } }),
      "invalid-input",
    );
  });

  it("ignores high-confidence non-motor classification as a readiness precondition", () => {
    const draft = prepare({
      providerProduct: {
        classification: { category: "frame", confidence: "high" },
      },
      overrides: completeOverrides(),
    });

    expect(draft.readiness.status).toBe("ready-for-publication-validation");
  });
});

describe("motor publication draft extraction", () => {
  it("creates an incomplete draft when extraction is absent", () => {
    const draft = prepare({ extraction: null });

    expect(draft.readiness.status).toBe("incomplete");
    expect(draft.readiness.missingFields).toContain("specifications.kv");
  });

  it("accepts current motor extraction", () => {
    const draft = prepare();
    const source = readFileSync(
      new URL("./motor-publication-draft.ts", import.meta.url),
      "utf8",
    );

    expect(draft.specifications.kv.status).toBe("suggested");
    expect(draft.specifications.stator_width_mm.status).toBe("suggested");
    expect(source).not.toContain("MOTOR_VALIDATION_BASELINE");
  });

  it("rejects incompatible extraction categories", () => {
    expectDraftErrorCode(
      () => prepare({ extraction: motorExtraction({}, { category: "propeller" }) }),
      "unsupported-category",
    );
  });

  it("rejects unsupported extractor versions", () => {
    expectDraftErrorCode(
      () => prepare({ extraction: motorExtraction({}, { extractorVersion: "spec-rules-v1" }) }),
      "unsupported-version",
    );
  });

  it("maps KV with value, confidence, and evidence", () => {
    const draft = prepare({
      extraction: motorExtraction({
        kv: extracted(1750, "medium", "1750KV"),
      }),
    });

    expect(draft.specifications.kv).toMatchObject({
      status: "suggested",
      source: "extracted",
      value: 1750,
      confidence: "medium",
      evidence: "1750KV",
    });
  });

  it("maps statorDiameterMm to stator_width_mm", () => {
    const draft = prepare({
      extraction: motorExtraction({
        statorDiameterMm: extracted(23, "high", "2306"),
      }),
    });

    expect(draft.specifications.stator_width_mm).toMatchObject({
      value: 23,
      evidence: "2306",
    });
  });

  it("maps statorHeightMm to stator_height_mm", () => {
    const draft = prepare({
      extraction: motorExtraction({
        statorHeightMm: extracted(6, "high", "2306"),
      }),
    });

    expect(draft.specifications.stator_height_mm).toMatchObject({
      value: 6,
      evidence: "2306",
    });
  });

  it("marks only absent extracted fields as missing for a partial extraction", () => {
    const draft = prepare({
      extraction: motorExtraction({ kv: extracted(1950) }),
      overrides: { brand: "T-Motor", model: "F60", slug: "t-motor-f60" },
    });

    expect(draft.readiness.missingFields).not.toContain("specifications.kv");
    expect(draft.readiness.missingFields).toContain("specifications.stator_width_mm");
    expect(draft.readiness.missingFields).toContain("specifications.stator_height_mm");
  });

  it("lists low-confidence extracted fields", () => {
    const draft = prepare({
      extraction: motorExtraction({
        kv: extracted(1950, "low", "1950KV"),
      }),
    });

    expect(draft.readiness.lowConfidenceFields).toEqual(["specifications.kv"]);
  });
});

describe("motor publication draft variant-sensitive confirmations", () => {
  it("keeps high-confidence KV requiring human confirmation", () => {
    const draft = prepare();

    expect(draft.readiness.fieldsRequiringHumanConfirmation).toContain(
      "specifications.kv",
    );
  });

  it("keeps high-confidence stator width requiring human confirmation", () => {
    const draft = prepare();

    expect(draft.readiness.fieldsRequiringHumanConfirmation).toContain(
      "specifications.stator_width_mm",
    );
  });

  it("keeps high-confidence stator height requiring human confirmation", () => {
    const draft = prepare();

    expect(draft.readiness.fieldsRequiringHumanConfirmation).toContain(
      "specifications.stator_height_mm",
    );
  });

  it("does not become ready with only the three extracted motor fields", () => {
    const draft = prepare({
      overrides: { brand: "T-Motor", model: "F60", slug: "t-motor-f60" },
    });

    expect(draft.readiness.status).toBe("incomplete");
  });

  it("replaces extraction with a human override and removes that confirmation", () => {
    const draft = prepare({
      overrides: {
        brand: "T-Motor",
        model: "F60",
        slug: "t-motor-f60",
        specifications: { kv: 1750 },
      },
    });

    expect(draft.specifications.kv).toEqual({
      status: "confirmed",
      source: "human",
      value: 1750,
    });
    expect(draft.readiness.fieldsRequiringHumanConfirmation).not.toContain(
      "specifications.kv",
    );
  });
});

describe("motor publication draft identity and media", () => {
  it("keeps submitted identity values visible without marking them human-confirmed", () => {
    const draft = prepareMotorPublicationDraft({
      providerProduct: providerProduct(),
      extraction: motorExtraction(),
      overrides: {
        brand: " iFlight ",
        model: " XING2 2207 1750KV ",
        slug: "iflight-xing2-2207-1750kv",
        description: "Moteur 6S",
        imageUrl: "https://example.test/xing2.jpg",
      },
    });

    expect(draft.identity.brand).toMatchObject({
      status: "suggested",
      source: "proposed",
      value: "iFlight",
      requiresHumanConfirmation: true,
    });
    expect(draft.identity.model).toMatchObject({
      status: "suggested",
      source: "proposed",
      value: "XING2 2207 1750KV",
    });
    expect(draft.identity.slug).toMatchObject({
      status: "suggested",
      source: "proposed",
      value: "iflight-xing2-2207-1750kv",
    });
    expect(draft.identity.description).toMatchObject({
      status: "suggested",
      source: "proposed",
      value: "Moteur 6S",
      requiresHumanConfirmation: true,
    });
    expect(draft.identity.imageUrl).toMatchObject({
      status: "suggested",
      source: "proposed",
      value: "https://example.test/xing2.jpg",
      requiresHumanConfirmation: true,
    });
    expect(draft.readiness.fieldsRequiringHumanConfirmation).toEqual(
      expect.arrayContaining([
        "identity.brand",
        "identity.model",
        "identity.slug",
      ]),
    );
  });

  it("requires a new identity decision after description or image changes", () => {
    const overrides = {
      brand: "iFlight",
      model: "XING2 2207 1750KV",
      slug: "iflight-xing2-2207-1750kv",
      description: "Description mise à jour",
      imageUrl: "https://example.test/xing2-new.jpg",
    };
    const confirmed = prepareMotorPublicationDraft({
      providerProduct: providerProduct(),
      extraction: motorExtraction(),
      overrides,
      confirmations: { identity: true },
    });
    const changedWithoutNewDecision = prepareMotorPublicationDraft({
      providerProduct: providerProduct(),
      extraction: motorExtraction(),
      overrides,
    });

    expect(confirmed.identity.description.source).toBe("human");
    expect(confirmed.identity.imageUrl.source).toBe("human");
    expect(changedWithoutNewDecision.identity.description).toMatchObject({
      source: "proposed",
      requiresHumanConfirmation: true,
    });
    expect(changedWithoutNewDecision.identity.imageUrl).toMatchObject({
      source: "proposed",
      requiresHumanConfirmation: true,
    });
  });

  it("marks brand as missing without override", () => {
    const draft = prepare();

    expect(draft.identity.brand).toEqual({ status: "missing", source: "missing" });
  });

  it("accepts a human brand override", () => {
    const draft = prepare({ overrides: { brand: " T-Motor " } });

    expect(draft.identity.brand).toEqual({
      status: "confirmed",
      source: "human",
      value: "T-Motor",
    });
  });

  it("turns provider title into a model suggestion without confirmation", () => {
    const draft = prepare();

    expect(draft.identity.model).toMatchObject({
      status: "suggested",
      source: "derived",
      value: "2207 1950KV brushless motor",
      requiresHumanConfirmation: true,
    });
  });

  it("accepts a human model override", () => {
    const draft = prepare({ overrides: { model: " F60 Pro V " } });

    expect(draft.identity.model).toEqual({
      status: "confirmed",
      source: "human",
      value: "F60 Pro V",
    });
  });

  it("marks slug as missing without override", () => {
    const draft = prepare();

    expect(draft.identity.slug).toEqual({ status: "missing", source: "missing" });
  });

  it("accepts a valid human slug and rejects non-http final image URLs", () => {
    const draft = prepare({ overrides: { slug: "t-motor-f60-pro-v" } });
    const { imageUrl, ...confirmedOverridesWithoutImage } = completeOverrides();
    const readyDraftWithSuggestedImage = prepare({
      overrides: confirmedOverridesWithoutImage,
    });

    expect(draft.identity.slug).toEqual({
      status: "confirmed",
      source: "human",
      value: "t-motor-f60-pro-v",
    });
    expect(imageUrl).toBeNull();
    expect(readyDraftWithSuggestedImage.identity.imageUrl).toMatchObject({
      status: "suggested",
      source: "derived",
      requiresHumanConfirmation: true,
    });
    expect(
      readyDraftWithSuggestedImage.readiness.fieldsRequiringHumanConfirmation,
    ).not.toContain("identity.imageUrl");
    expect(readyDraftWithSuggestedImage.readiness.status).toBe(
      "ready-for-publication-validation",
    );
    expectDraftErrorCode(
      () => prepare({ overrides: { imageUrl: "ftp://example.test/motor.jpg" } }),
      "invalid-input",
    );
  });
});

describe("motor publication draft human specifications and schema", () => {
  it("marks the six non-extracted motor specs as missing without overrides", () => {
    const draft = prepare({
      overrides: { brand: "T-Motor", model: "F60", slug: "t-motor-f60" },
    });

    expect(draft.readiness.missingFields).toEqual([
      "specifications.mount_pattern_mm",
      "specifications.propeller_mount_type",
      "specifications.shaft_diameter_mm",
      "specifications.motor_weight_grams",
      "specifications.min_battery_cells",
      "specifications.max_battery_cells",
    ]);
  });

  it("fills the six non-extracted specs with valid human overrides", () => {
    const draft = prepare({
      overrides: {
        specifications: {
          mount_pattern_mm: "16x16",
          propeller_mount_type: "standard-shaft",
          shaft_diameter_mm: 5,
          motor_weight_grams: 33,
          min_battery_cells: 4,
          max_battery_cells: 6,
        },
      },
    });

    expect(draft.specifications.mount_pattern_mm).toMatchObject({
      status: "confirmed",
      value: "16x16",
    });
    expect(draft.specifications.max_battery_cells).toMatchObject({
      status: "confirmed",
      value: 6,
    });

    const minOnlyDraft = prepare({
      extraction: null,
      overrides: { specifications: { min_battery_cells: 4 } },
    });
    const maxOnlyDraft = prepare({
      extraction: null,
      overrides: { specifications: { max_battery_cells: 6 } },
    });

    expect(minOnlyDraft.specifications.min_battery_cells).toMatchObject({
      status: "confirmed",
      value: 4,
    });
    expect(minOnlyDraft.specifications.max_battery_cells).toEqual({
      status: "missing",
      source: "missing",
    });
    expect(maxOnlyDraft.specifications.max_battery_cells).toMatchObject({
      status: "confirmed",
      value: 6,
    });
    expect(maxOnlyDraft.specifications.min_battery_cells).toEqual({
      status: "missing",
      source: "missing",
    });
  });

  it("rejects zero or negative numeric overrides", () => {
    expectDraftErrorCode(
      () => prepare({ overrides: { specifications: { shaft_diameter_mm: 0 } } }),
      "invalid-input",
    );
    expectDraftErrorCode(
      () => prepare({ overrides: { specifications: { motor_weight_grams: -1 } } }),
      "invalid-input",
    );

    const error = captureDraftError(() =>
      prepare({
        overrides: {
          specifications: {
            stator_width_mm: 22,
            max_battery_cells: 0,
          },
        },
      }),
    );

    expect(error.message).toContain("max_battery_cells");
    expect(error.message).not.toContain("stator_width_mm");
  });

  it("rejects non-integer overrides for integer fields", () => {
    expectDraftErrorCode(
      () => prepare({ overrides: { specifications: { kv: 1950.5 } } }),
      "invalid-input",
    );
  });

  it("rejects empty required string overrides", () => {
    expectDraftErrorCode(
      () => prepare({ overrides: { specifications: { mount_pattern_mm: "   " } } }),
      "invalid-input",
    );
  });

  it("rejects max_battery_cells lower than min_battery_cells", () => {
    expectDraftErrorCode(
      () =>
        prepare({
          overrides: {
            specifications: {
              min_battery_cells: 6,
              max_battery_cells: 4,
            },
          },
        }),
      "invalid-input",
    );
  });
});

describe("motor publication draft readiness and price", () => {
  it("keeps deterministic missing field order for incomplete drafts", () => {
    const draft = prepare({
      providerProduct: { title: null },
      extraction: null,
    });

    expect(draft.readiness.missingFields).toEqual([
      "identity.brand",
      "identity.model",
      "identity.slug",
      "specifications.stator_width_mm",
      "specifications.stator_height_mm",
      "specifications.kv",
      "specifications.mount_pattern_mm",
      "specifications.propeller_mount_type",
      "specifications.shaft_diameter_mm",
      "specifications.motor_weight_grams",
      "specifications.min_battery_cells",
      "specifications.max_battery_cells",
    ]);
    expect(draft.readiness.status).toBe("incomplete");
  });

  it("becomes ready with complete human input and validates against MotorSpecificationsSchema", () => {
    const draft = prepare({
      extraction: null,
      overrides: completeOverrides(),
    });
    const specifications = validateReadyMotorDraftSpecifications(draft);

    expect(draft.readiness.status).toBe("ready-for-publication-validation");
    expect(MotorSpecificationsSchema.safeParse(specifications).success).toBe(true);
  });

  it("keeps priceCents null and ignores provider price data", () => {
    const draft = prepareMotorPublicationDraft({
      providerProduct: {
        ...providerProduct(),
        priceAmount: "999.99",
        priceCurrency: "EUR",
      } as PrepareMotorPublicationDraftInput["providerProduct"],
      extraction: null,
      overrides: completeOverrides(),
      confirmations: { identity: true },
    });

    expect(draft.price).toEqual({
      priceCents: null,
      source: "market-offer-not-global-price",
    });
  });
});
