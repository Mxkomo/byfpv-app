import { describe, expect, it } from "vitest";
import type { FlightControllerSpecifications } from "../../features/catalog/flight-controller-specifications";
import { FPV_PRODUCT_SPEC_EXTRACTOR_VERSION } from "../product-spec-extraction/product-spec-extractor";
import type {
  ExtractedSpecConfidence,
  ExtractedSpecValue,
  FlightControllerSpecs,
} from "../product-spec-extraction/product-spec-types";
import { ProviderPublicationDraftError } from "./provider-publication-draft-errors";
import {
  FLIGHT_CONTROLLER_SPECIFICATION_FIELDS,
  prepareFlightControllerPublicationDraft,
  validateReadyFlightControllerDraftSpecifications,
  type FlightControllerPublicationDraftOverrides,
  type PrepareFlightControllerPublicationDraftInput,
} from "./flight-controller-publication-draft";

function extracted<T>(
  value: T,
  confidence: ExtractedSpecConfidence = "high",
  evidence = String(value),
): ExtractedSpecValue<T> {
  return { value, confidence, evidence };
}

function providerProduct(
  overrides: Partial<
    PrepareFlightControllerPublicationDraftInput["providerProduct"]
  > = {},
): PrepareFlightControllerPublicationDraftInput["providerProduct"] {
  return {
    providerProductId: "provider-product-fc-1",
    reviewStatus: "approved",
    reviewedCategory: "flight-controller",
    title: "SpeedyBee F405 V4 Flight Controller",
    imageUrl: "https://example.test/fc.jpg",
    ...overrides,
  };
}

function flightControllerExtraction(
  specifications: FlightControllerSpecs = {
    mcu: extracted("F405", "high", "F405"),
    gyro: extracted("BMI270", "medium", "BMI270 gyro"),
    mountingPatternMm: extracted(
      { widthMm: 30.5, heightMm: 30.5 },
      "high",
      "30.5 x 30.5 mm",
    ),
    inputCellMin: extracted(3, "high", "3-6S"),
    inputCellMax: extracted(6, "high", "3-6S"),
  },
  overrides: Partial<
    NonNullable<PrepareFlightControllerPublicationDraftInput["extraction"]>
  > = {},
): NonNullable<PrepareFlightControllerPublicationDraftInput["extraction"]> {
  return {
    extractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
    category: "flight-controller",
    specifications,
    ...overrides,
  };
}

function completeSpecifications(
  overrides: Partial<FlightControllerSpecifications> = {},
): FlightControllerSpecifications {
  return {
    controller_type: "standalone",
    mcu: "STM32F405",
    gyro: "BMI270",
    uart_count: 5,
    motor_output_count: 8,
    min_battery_cells: 3,
    max_battery_cells: 6,
    mount_pattern_mm: "30.5x30.5",
    firmware: "Betaflight",
    has_osd: true,
    blackbox_storage_mb: 16,
    has_barometer: true,
    fc_weight_grams: 8.2,
    ...overrides,
  };
}

function completeOverrides(
  overrides: FlightControllerPublicationDraftOverrides = {},
): FlightControllerPublicationDraftOverrides {
  const { specifications, ...identityOverrides } = overrides;
  return {
    brand: "SpeedyBee",
    model: "F405 V4",
    slug: "speedybee-f405-v4",
    description: null,
    imageUrl: null,
    specifications: completeSpecifications(specifications),
    ...identityOverrides,
  };
}

function prepare(
  options: {
    providerProduct?: Partial<
      PrepareFlightControllerPublicationDraftInput["providerProduct"]
    >;
    extraction?: PrepareFlightControllerPublicationDraftInput["extraction"];
    overrides?: FlightControllerPublicationDraftOverrides;
  } = {},
) {
  return prepareFlightControllerPublicationDraft({
    providerProduct: providerProduct(options.providerProduct),
    extraction:
      options.extraction === undefined
        ? flightControllerExtraction()
        : options.extraction,
    overrides: options.overrides,
  });
}

function expectDraftError(
  action: () => unknown,
  code: ProviderPublicationDraftError["code"],
) {
  expect(action).toThrow(ProviderPublicationDraftError);
  try {
    action();
  } catch (error) {
    expect(error).toBeInstanceOf(ProviderPublicationDraftError);
    if (error instanceof ProviderPublicationDraftError) expect(error.code).toBe(code);
  }
}

describe("flight controller publication draft", () => {
  it("builds the exact flight-controller identity and category", () => {
    const draft = prepare();

    expect(draft).toMatchObject({
      providerProductId: "provider-product-fc-1",
      category: "flight-controller",
      reviewedCategory: "flight-controller",
      identity: {
        brand: { status: "missing", source: "missing" },
        model: {
          status: "suggested",
          source: "derived",
          value: "SpeedyBee F405 V4 Flight Controller",
        },
        slug: { status: "missing", source: "missing" },
      },
    });
  });

  it("maps exactly the five extracted specifications with provenance", () => {
    const specifications = prepare().specifications;

    expect(specifications).toMatchObject({
      mcu: {
        status: "suggested",
        source: "extracted",
        value: "F405",
        confidence: "high",
        evidence: "F405",
        requiresHumanConfirmation: true,
        variantSensitive: true,
      },
      gyro: { value: "BMI270", confidence: "medium", evidence: "BMI270 gyro" },
      mount_pattern_mm: {
        value: "30.5x30.5",
        evidence: "30.5 x 30.5 mm",
      },
      min_battery_cells: { value: 3, evidence: "3-6S" },
      max_battery_cells: { value: 6, evidence: "3-6S" },
    });
  });

  it("leaves all eight non-extracted canonical specifications missing", () => {
    const specifications = prepare().specifications;
    const manualFields = [
      "controller_type",
      "uart_count",
      "motor_output_count",
      "firmware",
      "has_osd",
      "blackbox_storage_mb",
      "has_barometer",
      "fc_weight_grams",
    ] as const;

    expect(manualFields.map((field) => [field, specifications[field]])).toEqual(
      manualFields.map((field) => [
        field,
        { status: "missing", source: "missing" },
      ]),
    );
  });

  it("prioritizes human overrides and marks them confirmed", () => {
    const draft = prepare({
      overrides: {
        brand: "  SpeedyBee ",
        specifications: {
          mcu: "STM32H743",
          has_osd: false,
          uart_count: 7,
        },
      },
    });

    expect(draft.identity.brand).toEqual({
      status: "confirmed",
      source: "human",
      value: "SpeedyBee",
    });
    expect(draft.specifications.mcu).toEqual({
      status: "confirmed",
      source: "human",
      value: "STM32H743",
    });
    expect(draft.specifications.has_osd).toEqual({
      status: "confirmed",
      source: "human",
      value: false,
    });
  });

  it("publishes the reviewer's battery plug (whoop AIO)", () => {
    const draft = prepare({
      overrides: completeOverrides({ specifications: { battery_connector: "BT2.0" } }),
    });

    expect(draft.readiness.status).toBe("ready-for-publication-validation");
    expect(validateReadyFlightControllerDraftSpecifications(draft).battery_connector).toBe("BT2.0");
  });

  it("keeps a draft incomplete without extraction and invents no specification", () => {
    const draft = prepare({ extraction: null });

    expect(draft.readiness.status).toBe("incomplete");
    // battery_connector is human-only and optional: confirmed null, never
    // missing (a 5" FC is powered by its ESC).
    const requiredFields = FLIGHT_CONTROLLER_SPECIFICATION_FIELDS.filter(
      (field) => field !== "battery_connector",
    );
    expect(draft.readiness.missingFields).toEqual([
      "identity.brand",
      "identity.slug",
      ...requiredFields.map((field) => `specifications.${field}`),
    ]);
    expect(
      requiredFields.every((field) => draft.specifications[field].status === "missing"),
    ).toBe(true);
    expect(draft.specifications.battery_connector).toMatchObject({
      status: "confirmed",
      value: null,
    });
  });

  it("tracks confirmations, confidence and variant sensitivity deterministically", () => {
    const draft = prepare({
      extraction: flightControllerExtraction({
        mcu: extracted("F405", "low"),
        gyro: extracted("BMI270", "high"),
      }),
    });

    expect(draft.readiness.fieldsRequiringHumanConfirmation).toEqual([
      "identity.model",
      "specifications.mcu",
      "specifications.gyro",
    ]);
    expect(draft.readiness.lowConfidenceFields).toEqual([
      "specifications.mcu",
    ]);
    expect(draft.readiness.variantSensitiveFields).toEqual([
      "specifications.mcu",
      "specifications.gyro",
    ]);
  });

  it("becomes ready only with complete confirmed identity and 13 specifications", () => {
    const draft = prepare({ overrides: completeOverrides() });

    expect(Object.keys(draft.specifications)).toEqual([
      ...FLIGHT_CONTROLLER_SPECIFICATION_FIELDS,
    ]);
    expect(draft.readiness).toEqual({
      status: "ready-for-publication-validation",
      missingFields: [],
      fieldsRequiringHumanConfirmation: [],
      lowConfidenceFields: [],
      variantSensitiveFields: [],
      blockingIssues: [],
      slugUniquenessCheckRequired: true,
    });
  });

  it.each([
    ["uart_count", 0],
    ["motor_output_count", 0],
    ["min_battery_cells", 0],
    ["max_battery_cells", 1.5],
    ["blackbox_storage_mb", 0],
    ["fc_weight_grams", 0],
  ] as const)("rejects invalid canonical numeric field %s", (field, value) => {
    expectDraftError(
      () =>
        prepare({
          overrides: { specifications: { [field]: value } },
        }),
      "invalid-input",
    );
  });

  it("rejects a maximum battery cell count below the minimum", () => {
    expectDraftError(
      () =>
        prepare({
          overrides: {
            specifications: { min_battery_cells: 6, max_battery_cells: 4 },
          },
        }),
      "invalid-input",
    );
  });

  it("rejects non-approved reviews and a different reviewed category", () => {
    expectDraftError(
      () => prepare({ providerProduct: { reviewStatus: "pending" } }),
      "invalid-input",
    );
    expectDraftError(
      () => prepare({ providerProduct: { reviewedCategory: "esc" } }),
      "unsupported-category",
    );
  });

  it("rejects incompatible extraction category and version", () => {
    expectDraftError(
      () =>
        prepare({
          extraction: flightControllerExtraction({}, { category: "esc" }),
        }),
      "unsupported-category",
    );
    expectDraftError(
      () =>
        prepare({
          extraction: flightControllerExtraction(
            {},
            { extractorVersion: "unsupported" },
          ),
        }),
      "unsupported-version",
    );
  });

  it("neutralizes global price and rejects unknown overrides", () => {
    expect(prepare().price).toEqual({
      priceCents: null,
      source: "market-offer-not-global-price",
    });
    expectDraftError(
      () =>
        prepare({
          overrides: { specifications: { voltage: 5 } } as never,
        }),
      "invalid-input",
    );
  });
});
