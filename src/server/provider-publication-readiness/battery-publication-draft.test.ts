import { describe, expect, it } from "vitest";
import type { BatterySpecifications } from "../../features/catalog/battery-specifications";
import { FPV_PRODUCT_SPEC_EXTRACTOR_VERSION } from "../product-spec-extraction/product-spec-extractor";
import type {
  BatterySpecs,
  ExtractedSpecConfidence,
  ExtractedSpecValue,
} from "../product-spec-extraction/product-spec-types";
import { ProviderPublicationDraftError } from "./provider-publication-draft-errors";
import {
  prepareBatteryPublicationDraft,
  type BatteryPublicationDraftOverrides,
  type PrepareBatteryPublicationDraftInput,
} from "./battery-publication-draft";

function extracted<T>(
  value: T,
  confidence: ExtractedSpecConfidence = "high",
  evidence = String(value),
): ExtractedSpecValue<T> {
  return { value, confidence, evidence };
}

function providerProduct(
  overrides: Partial<PrepareBatteryPublicationDraftInput["providerProduct"]> = {},
): PrepareBatteryPublicationDraftInput["providerProduct"] {
  return {
    providerProductId: "provider-product-battery-1",
    reviewStatus: "approved",
    reviewedCategory: "battery",
    title: "Tattu R-Line LiPo 6S 1300mAh battery",
    imageUrl: "https://example.test/battery.jpg",
    ...overrides,
  };
}

function batteryExtraction(
  specifications: BatterySpecs = {
    cellCount: extracted(6, "high", "6S"),
    capacityMah: extracted(1300, "medium", "1300mAh"),
    chemistry: extracted("lipo", "high", "LiPo"),
  },
  overrides: Partial<
    NonNullable<PrepareBatteryPublicationDraftInput["extraction"]>
  > = {},
): NonNullable<PrepareBatteryPublicationDraftInput["extraction"]> {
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

function prepare(
  overrides: {
    providerProduct?: Partial<
      PrepareBatteryPublicationDraftInput["providerProduct"]
    >;
    extraction?: PrepareBatteryPublicationDraftInput["extraction"];
    overrides?: BatteryPublicationDraftOverrides;
  } = {},
) {
  return prepareBatteryPublicationDraft({
    providerProduct: providerProduct(overrides.providerProduct),
    extraction:
      overrides.extraction === undefined
        ? batteryExtraction()
        : overrides.extraction,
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

    if (error instanceof ProviderPublicationDraftError) {
      expect(error.code).toBe(code);
    }
  }
}

describe("battery publication draft and extraction mapping", () => {
  it("keeps the battery category and exact provider product id", () => {
    const draft = prepare();

    expect(draft.category).toBe("battery");
    expect(draft.providerProductId).toBe("provider-product-battery-1");
  });

  it("keeps battery as the reviewed category", () => {
    expect(prepare().reviewedCategory).toBe("battery");
  });

  it("maps extracted cellCount to cell_count", () => {
    expect(prepare().specifications.cell_count).toMatchObject({
      status: "suggested",
      source: "extracted",
      value: 6,
    });
  });

  it("maps extracted capacityMah to capacity_mah", () => {
    expect(prepare().specifications.capacity_mah).toMatchObject({
      status: "suggested",
      source: "extracted",
      value: 1300,
    });
  });

  it("normalizes extracted lipo chemistry to LiPo", () => {
    expect(prepare().specifications.chemistry).toMatchObject({
      status: "suggested",
      value: "LiPo",
    });
  });

  it("normalizes extracted lihv chemistry to LiHV", () => {
    const draft = prepare({
      extraction: batteryExtraction({
        chemistry: extracted("lihv", "high", "LiHV"),
      }),
    });

    expect(draft.specifications.chemistry).toMatchObject({
      status: "suggested",
      value: "LiHV",
    });
  });

  it("preserves extraction confidence", () => {
    const draft = prepare({
      extraction: batteryExtraction({
        cellCount: extracted(4, "low", "4S"),
      }),
    });

    expect(draft.specifications.cell_count).toMatchObject({
      confidence: "low",
    });
  });

  it("preserves extraction evidence", () => {
    const evidence = "Pack specification: 850mAh";
    const draft = prepare({
      extraction: batteryExtraction({
        capacityMah: extracted(850, "medium", evidence),
      }),
    });

    expect(draft.specifications.capacity_mah).toMatchObject({ evidence });
  });

  it("marks the three extracted battery fields as variant sensitive", () => {
    const specifications = prepare().specifications;

    expect([
      specifications.chemistry,
      specifications.cell_count,
      specifications.capacity_mah,
    ]).toEqual([
      expect.objectContaining({ variantSensitive: true }),
      expect.objectContaining({ variantSensitive: true }),
      expect.objectContaining({ variantSensitive: true }),
    ]);
  });

  it("leaves the four non-extracted fields missing", () => {
    const specifications = prepare().specifications;

    expect({
      continuous_discharge_c: specifications.continuous_discharge_c,
      burst_discharge_c: specifications.burst_discharge_c,
      connector_type: specifications.connector_type,
      battery_weight_grams: specifications.battery_weight_grams,
    }).toEqual({
      continuous_discharge_c: { status: "missing", source: "missing" },
      burst_discharge_c: { status: "missing", source: "missing" },
      connector_type: { status: "missing", source: "missing" },
      battery_weight_grams: { status: "missing", source: "missing" },
    });
  });

  it("turns a numeric override into a confirmed field", () => {
    const draft = prepare({
      overrides: {
        specifications: { continuous_discharge_c: 100 },
      },
    });

    expect(draft.specifications.continuous_discharge_c).toEqual({
      status: "confirmed",
      source: "human",
      value: 100,
    });
  });

  it("turns a text override into a confirmed field", () => {
    const draft = prepare({
      overrides: {
        specifications: { connector_type: "XT30" },
      },
    });

    expect(draft.specifications.connector_type).toEqual({
      status: "confirmed",
      source: "human",
      value: "XT30",
    });
  });

  it("gives an override priority over extraction", () => {
    const draft = prepare({
      overrides: {
        specifications: { capacity_mah: 1500 },
      },
    });

    expect(draft.specifications.capacity_mah).toEqual({
      status: "confirmed",
      source: "human",
      value: 1500,
    });
  });

  it("keeps description and image optional", () => {
    const overrides = completeOverrides();
    delete overrides.description;
    delete overrides.imageUrl;
    const draft = prepare({
      providerProduct: { imageUrl: null },
      overrides,
    });

    expect(draft.identity.description).toEqual({
      status: "missing",
      source: "missing",
    });
    expect(draft.identity.imageUrl).toEqual({
      status: "missing",
      source: "missing",
    });
  });

  it("neutralizes the legacy global price", () => {
    expect(prepare().price).toEqual({
      priceCents: null,
      source: "market-offer-not-global-price",
    });
  });

  it("rejects extraction from another category", () => {
    expectDraftErrorCode(
      () =>
        prepare({
          extraction: batteryExtraction({}, { category: "motor" }),
        }),
      "unsupported-category",
    );
  });
});

describe("battery publication readiness", () => {
  it("uses brand model and slug as the exact required identity", () => {
    const readiness = prepare({
      providerProduct: { title: null, imageUrl: null },
      extraction: null,
    }).readiness;

    expect(readiness.missingFields.slice(0, 3)).toEqual([
      "identity.brand",
      "identity.model",
      "identity.slug",
    ]);
  });

  it("requires exactly the seven canonical battery specifications", () => {
    const readiness = prepare({
      extraction: null,
      overrides: {
        brand: "Tattu",
        model: "R-Line",
        slug: "tattu-r-line",
      },
    }).readiness;

    expect(readiness.missingFields).toEqual([
      "specifications.chemistry",
      "specifications.cell_count",
      "specifications.capacity_mah",
      "specifications.continuous_discharge_c",
      "specifications.burst_discharge_c",
      "specifications.connector_type",
      "specifications.battery_weight_grams",
    ]);
  });

  it("does not require description", () => {
    const overrides = completeOverrides();
    delete overrides.description;
    const draft = prepare({
      providerProduct: { imageUrl: null },
      overrides,
    });

    expect(draft.readiness.missingFields).not.toContain("identity.description");
  });

  it("does not require imageUrl", () => {
    const overrides = completeOverrides();
    delete overrides.imageUrl;
    const draft = prepare({
      providerProduct: { imageUrl: null },
      overrides,
    });

    expect(draft.readiness.missingFields).not.toContain("identity.imageUrl");
  });

  it("reports exact missing field paths", () => {
    const readiness = prepare({
      providerProduct: { title: null, imageUrl: null },
      extraction: null,
    }).readiness;

    expect(readiness.missingFields).toEqual([
      "identity.brand",
      "identity.model",
      "identity.slug",
      "specifications.chemistry",
      "specifications.cell_count",
      "specifications.capacity_mah",
      "specifications.continuous_discharge_c",
      "specifications.burst_discharge_c",
      "specifications.connector_type",
      "specifications.battery_weight_grams",
    ]);
  });

  it("reports exact human confirmation paths", () => {
    const readiness = prepare({
      overrides: {
        brand: "Tattu",
        model: "R-Line",
        slug: "tattu-r-line",
      },
    }).readiness;

    expect(readiness.fieldsRequiringHumanConfirmation).toEqual([
      "specifications.chemistry",
      "specifications.cell_count",
      "specifications.capacity_mah",
    ]);
  });

  it("reports exact low-confidence paths", () => {
    const readiness = prepare({
      extraction: batteryExtraction({
        cellCount: extracted(6, "low", "6S"),
        capacityMah: extracted(1300, "high", "1300mAh"),
        chemistry: extracted("lipo", "medium", "LiPo"),
      }),
    }).readiness;

    expect(readiness.lowConfidenceFields).toEqual([
      "specifications.cell_count",
    ]);
  });

  it("reports exact variant-sensitive paths", () => {
    expect(prepare().readiness.variantSensitiveFields).toEqual([
      "specifications.chemistry",
      "specifications.cell_count",
      "specifications.capacity_mah",
    ]);
  });

  it("stays incomplete while a required field is missing", () => {
    const overrides = completeOverrides();
    delete overrides.specifications?.connector_type;

    expect(prepare({ extraction: null, overrides }).readiness.status).toBe(
      "incomplete",
    );
  });

  it("stays incomplete while an extracted suggestion is unconfirmed", () => {
    const overrides = completeOverrides();
    delete overrides.specifications?.cell_count;

    expect(prepare({ overrides }).readiness.status).toBe("incomplete");
  });

  it("becomes ready when every required field is confirmed", () => {
    expect(
      prepare({
        extraction: null,
        overrides: completeOverrides(),
      }).readiness.status,
    ).toBe("ready-for-publication-validation");
  });

  it("always requires a slug uniqueness check", () => {
    expect(
      prepare({
        extraction: null,
        overrides: completeOverrides(),
      }).readiness.slugUniquenessCheckRequired,
    ).toBe(true);
  });

  it("keeps readiness paths in deterministic order", () => {
    const first = prepare({
      providerProduct: { title: null, imageUrl: null },
      extraction: null,
    }).readiness;
    const second = prepare({
      providerProduct: { title: null, imageUrl: null },
      extraction: null,
    }).readiness;

    expect(second).toEqual(first);
  });

  it("rejects a reviewed category incompatible with battery", () => {
    expectDraftErrorCode(
      () => prepare({ providerProduct: { reviewedCategory: "frame" } }),
      "unsupported-category",
    );
  });

  it("uses the four manual-only fields to complete the battery draft", () => {
    const draft = prepare({
      extraction: null,
      overrides: completeOverrides(),
    });

    expect([
      draft.specifications.continuous_discharge_c,
      draft.specifications.burst_discharge_c,
      draft.specifications.connector_type,
      draft.specifications.battery_weight_grams,
    ]).toEqual([
      expect.objectContaining({ status: "confirmed", value: 120 }),
      expect.objectContaining({ status: "confirmed", value: 240 }),
      expect.objectContaining({ status: "confirmed", value: "XT60" }),
      expect.objectContaining({ status: "confirmed", value: 198 }),
    ]);
    expect(draft.readiness.status).toBe("ready-for-publication-validation");
  });

  it("keeps readiness independent from supplier price", () => {
    const draft = prepare({
      extraction: null,
      overrides: completeOverrides(),
    });

    expect(draft.price.priceCents).toBeNull();
    expect(draft.readiness.status).toBe("ready-for-publication-validation");
  });
});
