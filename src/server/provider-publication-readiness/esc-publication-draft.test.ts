import { describe, expect, it } from "vitest";
import type { EscSpecifications } from "../../features/catalog/esc-specifications";
import { FPV_PRODUCT_SPEC_EXTRACTOR_VERSION } from "../product-spec-extraction/product-spec-extractor";
import type {
  EscSpecs,
  ExtractedSpecConfidence,
  ExtractedSpecValue,
} from "../product-spec-extraction/product-spec-types";
import { ProviderPublicationDraftError } from "./provider-publication-draft-errors";
import {
  prepareEscPublicationDraft,
  type EscPublicationDraftOverrides,
  type PrepareEscPublicationDraftInput,
} from "./esc-publication-draft";

function extracted<T>(
  value: T,
  confidence: ExtractedSpecConfidence = "high",
  evidence = String(value),
): ExtractedSpecValue<T> {
  return { value, confidence, evidence };
}

function providerProduct(
  overrides: Partial<PrepareEscPublicationDraftInput["providerProduct"]> = {},
): PrepareEscPublicationDraftInput["providerProduct"] {
  return {
    providerProductId: "provider-product-esc-1",
    reviewStatus: "approved",
    reviewedCategory: "esc",
    title: "SpeedyBee BLHeli 4in1 60A ESC 3-6S",
    imageUrl: "https://example.test/esc.jpg",
    ...overrides,
  };
}

function escExtraction(
  specifications: EscSpecs = {
    architecture: extracted("4in1", "high", "4in1"),
    continuousCurrentA: extracted(60, "high", "60A"),
    burstCurrentA: extracted(80, "medium", "80A burst"),
    inputCellMin: extracted(3, "high", "3-6S"),
    inputCellMax: extracted(6, "high", "3-6S"),
  },
  overrides: Partial<NonNullable<PrepareEscPublicationDraftInput["extraction"]>> = {},
): NonNullable<PrepareEscPublicationDraftInput["extraction"]> {
  return {
    extractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
    category: "esc",
    specifications,
    ...overrides,
  };
}

function completeSpecifications(
  overrides: Partial<EscSpecifications> = {},
): EscSpecifications {
  return {
    esc_type: "4in1",
    motor_output_count: 4,
    continuous_current_amps: 60,
    burst_current_amps: 80,
    min_battery_cells: 3,
    max_battery_cells: 6,
    mount_pattern_mm: "30.5x30.5",
    firmware: "BLHeli_32",
    power_connector_type: "XT60",
    esc_weight_grams: 18.5,
    ...overrides,
  };
}

function completeOverrides(
  overrides: EscPublicationDraftOverrides = {},
): EscPublicationDraftOverrides {
  const { specifications, ...identityOverrides } = overrides;
  return {
    brand: "SpeedyBee",
    model: "BLHeli 4in1 60A",
    slug: "speedybee-4in1-60a",
    description: null,
    imageUrl: null,
    specifications: completeSpecifications(specifications),
    ...identityOverrides,
  };
}

function prepare(
  options: {
    providerProduct?: Partial<PrepareEscPublicationDraftInput["providerProduct"]>;
    extraction?: PrepareEscPublicationDraftInput["extraction"];
    overrides?: EscPublicationDraftOverrides;
  } = {},
) {
  return prepareEscPublicationDraft({
    providerProduct: providerProduct(options.providerProduct),
    extraction:
      options.extraction === undefined ? escExtraction() : options.extraction,
    overrides: options.overrides,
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

describe("ESC publication draft", () => {
  it("maps exactly the five extracted ESC fields with their metadata", () => {
    const draft = prepare();

    expect(draft).toMatchObject({
      providerProductId: "provider-product-esc-1",
      category: "esc",
      reviewedCategory: "esc",
      specifications: {
        esc_type: {
          status: "suggested",
          source: "extracted",
          value: "4in1",
          evidence: "4in1",
          confidence: "high",
          requiresHumanConfirmation: true,
          variantSensitive: true,
        },
        continuous_current_amps: { value: 60, evidence: "60A" },
        burst_current_amps: {
          value: 80,
          evidence: "80A burst",
          confidence: "medium",
        },
        min_battery_cells: { value: 3, evidence: "3-6S" },
        max_battery_cells: { value: 6, evidence: "3-6S" },
      },
    });
  });

  it("leaves every non-extracted ESC field missing", () => {
    const specifications = prepare().specifications;

    expect({
      motor_output_count: specifications.motor_output_count,
      mount_pattern_mm: specifications.mount_pattern_mm,
      firmware: specifications.firmware,
      power_connector_type: specifications.power_connector_type,
      esc_weight_grams: specifications.esc_weight_grams,
    }).toEqual({
      motor_output_count: { status: "missing", source: "missing" },
      mount_pattern_mm: { status: "missing", source: "missing" },
      firmware: { status: "missing", source: "missing" },
      power_connector_type: { status: "missing", source: "missing" },
      esc_weight_grams: { status: "missing", source: "missing" },
    });
  });

  it("turns human overrides into confirmed fields and prioritizes them", () => {
    const draft = prepare({
      overrides: {
        brand: "  SpeedyBee  ",
        specifications: {
          esc_type: "single",
          motor_output_count: 1,
        },
      },
    });

    expect(draft.identity.brand).toEqual({
      status: "confirmed",
      source: "human",
      value: "SpeedyBee",
    });
    expect(draft.specifications.esc_type).toEqual({
      status: "confirmed",
      source: "human",
      value: "single",
    });
    expect(draft.specifications.motor_output_count).toEqual({
      status: "confirmed",
      source: "human",
      value: 1,
    });
  });

  it("derives only optional identity suggestions from provider data", () => {
    const draft = prepare({ extraction: null });

    expect(draft.identity.brand).toEqual({ status: "missing", source: "missing" });
    expect(draft.identity.slug).toEqual({ status: "missing", source: "missing" });
    expect(draft.identity.model).toMatchObject({
      status: "suggested",
      source: "derived",
      requiresHumanConfirmation: true,
    });
    expect(draft.identity.imageUrl).toMatchObject({
      status: "suggested",
      source: "derived",
      requiresHumanConfirmation: true,
    });
  });

  it("neutralizes global price and contains no market offer data", () => {
    const draft = prepare();

    expect(draft.price).toEqual({
      priceCents: null,
      source: "market-offer-not-global-price",
    });
    expect(Object.keys(draft)).not.toContain("marketOffer");
  });

  it("rejects an extraction from another category", () => {
    expectDraftErrorCode(
      () => prepare({ extraction: escExtraction({}, { category: "motor" }) }),
      "unsupported-category",
    );
  });

  it("rejects an incompatible review category and extraction version", () => {
    expectDraftErrorCode(
      () => prepare({ providerProduct: { reviewedCategory: "frame" } }),
      "unsupported-category",
    );
    expectDraftErrorCode(
      () =>
        prepare({
          extraction: escExtraction({}, { extractorVersion: "unsupported" }),
        }),
      "unsupported-version",
    );
  });
});

describe("ESC publication readiness", () => {
  it("reports all required identity and canonical specification paths", () => {
    const readiness = prepare({
      providerProduct: { title: null, imageUrl: null },
      extraction: null,
    }).readiness;

    expect(readiness.missingFields).toEqual([
      "identity.brand",
      "identity.model",
      "identity.slug",
      "specifications.esc_type",
      "specifications.motor_output_count",
      "specifications.continuous_current_amps",
      "specifications.burst_current_amps",
      "specifications.min_battery_cells",
      "specifications.max_battery_cells",
      "specifications.mount_pattern_mm",
      "specifications.firmware",
      "specifications.power_connector_type",
      "specifications.esc_weight_grams",
    ]);
    expect(readiness.status).toBe("incomplete");
  });

  it("tracks confirmations, confidence, and variant sensitivity", () => {
    const draft = prepare({
      extraction: escExtraction({
        architecture: extracted("4in1"),
        continuousCurrentA: extracted(60, "low"),
        burstCurrentA: extracted(80),
        inputCellMin: extracted(3),
        inputCellMax: extracted(6),
      }),
    });

    expect(draft.readiness.fieldsRequiringHumanConfirmation).toEqual([
      "identity.model",
      "specifications.esc_type",
      "specifications.continuous_current_amps",
      "specifications.burst_current_amps",
      "specifications.min_battery_cells",
      "specifications.max_battery_cells",
    ]);
    expect(draft.readiness.lowConfidenceFields).toEqual([
      "specifications.continuous_current_amps",
    ]);
    expect(draft.readiness.variantSensitiveFields).toEqual([
      "specifications.esc_type",
      "specifications.continuous_current_amps",
      "specifications.burst_current_amps",
      "specifications.min_battery_cells",
      "specifications.max_battery_cells",
    ]);
  });

  it("becomes ready only after all required values are confirmed", () => {
    const incomplete = completeOverrides();
    delete incomplete.specifications?.firmware;

    expect(prepare({ extraction: null, overrides: incomplete }).readiness.status).toBe(
      "incomplete",
    );
    expect(
      prepare({ extraction: null, overrides: completeOverrides() }).readiness,
    ).toMatchObject({
      status: "ready-for-publication-validation",
      missingFields: [],
      fieldsRequiringHumanConfirmation: [],
      blockingIssues: [],
      slugUniquenessCheckRequired: true,
    });
  });

  it.each([
    ["esc_type", ""],
    ["motor_output_count", 0],
    ["continuous_current_amps", 0],
    ["burst_current_amps", 0],
    ["min_battery_cells", 0],
    ["max_battery_cells", 1.5],
    ["mount_pattern_mm", ""],
    ["firmware", ""],
    ["power_connector_type", ""],
    ["esc_weight_grams", 0],
  ] as const)("validates required ESC field %s", (field, invalidValue) => {
    const specifications = {
      ...completeSpecifications(),
      [field]: invalidValue,
    };

    expectDraftErrorCode(
      () =>
        prepare({
          extraction: null,
          overrides: completeOverrides({ specifications }),
        }),
      "invalid-input",
    );
  });

  it("validates current and battery-cell relationships", () => {
    expectDraftErrorCode(
      () =>
        prepare({
          extraction: null,
          overrides: completeOverrides({
            specifications: {
              continuous_current_amps: 90,
              burst_current_amps: 80,
            },
          }),
        }),
      "invalid-input",
    );
    expectDraftErrorCode(
      () =>
        prepare({
          extraction: null,
          overrides: completeOverrides({
            specifications: { min_battery_cells: 8, max_battery_cells: 6 },
          }),
        }),
      "invalid-input",
    );
  });
});
