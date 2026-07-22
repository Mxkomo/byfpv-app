import { describe, expect, it } from "vitest";
import type { FlightControllerSpecifications } from "../../features/catalog/flight-controller-specifications";
import { FPV_PRODUCT_SPEC_EXTRACTOR_VERSION } from "../product-spec-extraction/product-spec-extractor";
import type {
  ExtractedSpecValue,
  FlightControllerSpecs,
} from "../product-spec-extraction/product-spec-types";
import {
  prepareFlightControllerPublicationDraft,
  type FlightControllerProviderProductPublicationDraft,
  type FlightControllerPublicationDraftOverrides,
} from "../provider-publication-readiness/flight-controller-publication-draft";
import type { HumanDraftField } from "../provider-publication-readiness/provider-publication-draft-types";
import { evaluateFlightControllerPublicationQuality } from "./evaluate-flight-controller-publication-quality";
import type {
  EvaluateFlightControllerPublicationQualityInput,
  FlightControllerPublicationQualityAcknowledgement,
} from "./flight-controller-publication-quality-types";

const BASE_TITLE = "SpeedyBee F405 V4 Flight Controller BMI270";

function extracted<T>(value: T): ExtractedSpecValue<T> {
  return { value, confidence: "high", evidence: String(value) };
}

function extraction(
  specifications: FlightControllerSpecs = {
    mcu: extracted("F405"),
    gyro: extracted("BMI270"),
    mountingPatternMm: extracted({ widthMm: 30.5, heightMm: 30.5 }),
    inputCellMin: extracted(3),
    inputCellMax: extracted(6),
  },
): NonNullable<EvaluateFlightControllerPublicationQualityInput["extraction"]> {
  return {
    extractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
    category: "flight-controller",
    specifications,
  };
}

function completeSpecifications(
  overrides: Partial<FlightControllerSpecifications> = {},
): FlightControllerSpecifications {
  return {
    controller_type: "standalone",
    mcu: "F405",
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

function draft(
  overrides: FlightControllerPublicationDraftOverrides = {},
): FlightControllerProviderProductPublicationDraft {
  return prepareFlightControllerPublicationDraft({
    providerProduct: {
      providerProductId: "provider-product-fc-1",
      reviewStatus: "approved",
      reviewedCategory: "flight-controller",
      title: BASE_TITLE,
      imageUrl: null,
    },
    extraction: null,
    overrides: completeOverrides(overrides),
  });
}

function evaluate(
  overrides: Partial<EvaluateFlightControllerPublicationQualityInput> = {},
) {
  return evaluateFlightControllerPublicationQuality({
    providerTitle: BASE_TITLE,
    classification: { category: "flight-controller", confidence: "high" },
    draft: draft(),
    extraction: extraction(),
    acknowledgedWarnings: [],
    ...overrides,
  });
}

function codes(result: ReturnType<typeof evaluateFlightControllerPublicationQuality>) {
  return {
    blockers: result.blockers.map((issue) => issue.code),
    warnings: result.warnings.map((issue) => issue.code),
  };
}

function confirmed<T>(value: T): HumanDraftField<T> {
  return { status: "confirmed", source: "human", value };
}

function replaceSpecifications(
  base: FlightControllerProviderProductPublicationDraft,
  specifications: Partial<
    FlightControllerProviderProductPublicationDraft["specifications"]
  >,
) {
  return { ...base, specifications: { ...base.specifications, ...specifications } };
}

function acknowledgement(
  result: ReturnType<typeof evaluateFlightControllerPublicationQuality>,
  code: FlightControllerPublicationQualityAcknowledgement["code"],
) {
  const current = result.warnings.find((warning) => warning.code === code);
  if (!current) throw new Error(`Missing warning ${code}`);
  return { code: current.code, fingerprint: current.fingerprint };
}

describe("flight controller publication quality", () => {
  it("accepts a coherent ready draft without issue", () => {
    const result = evaluate();

    expect(codes(result)).toEqual({ blockers: [], warnings: [] });
    expect(result.canProceedToPublicationValidation).toBe(true);
  });

  it("uses flight-controller-quality-v1 deterministic fingerprints", () => {
    const first = evaluate({ providerTitle: "Generic electronics board" });
    const second = evaluate({ providerTitle: "Generic electronics board" });

    expect(first.warnings[0]?.fingerprint).toMatch(
      /^flight-controller-quality-v1:[a-f0-9]{64}$/,
    );
    expect(first.warnings[0]?.fingerprint).toBe(second.warnings[0]?.fingerprint);
  });

  it("blocks a high-confidence category conflict", () => {
    expect(
      codes(
        evaluate({ classification: { category: "esc", confidence: "high" } }),
      ).blockers,
    ).toContain("category-title-conflict");
  });

  it.each([
    [{ brand: "unknown" }, "placeholder-brand"],
    [{ brand: "speedybee", slug: "speedybee" }, "brand-copies-slug"],
    [{ model: "fc" }, "placeholder-model"],
  ] as const)("applies identity blocker %s", (overrides, expectedCode) => {
    expect(codes(evaluate({ draft: draft(overrides) })).blockers).toContain(
      expectedCode,
    );
  });

  it.each([
    ["controller_type", "type", "placeholder-controller-type"],
    ["mcu", "mcu", "placeholder-mcu"],
    ["gyro", "gyro", "placeholder-gyro"],
    ["firmware", "firmware", "placeholder-firmware"],
    ["mount_pattern_mm", "mount", "placeholder-mount-pattern"],
  ] as const)(
    "blocks placeholder specification %s",
    (field, value, expectedCode) => {
      const result = evaluate({
        draft: draft({ specifications: { [field]: value } }),
      });
      expect(codes(result).blockers).toContain(expectedCode);
    },
  );

  it("blocks every missing required specification and a non-ready draft", () => {
    const incomplete = prepareFlightControllerPublicationDraft({
      providerProduct: {
        providerProductId: "provider-product-fc-1",
        reviewStatus: "approved",
        reviewedCategory: "flight-controller",
        title: BASE_TITLE,
        imageUrl: null,
      },
      extraction: null,
    });
    const result = evaluate({ draft: incomplete, extraction: null });

    expect(
      result.blockers.filter(
        (issue) => issue.code === "missing-required-specification",
      ),
    ).toHaveLength(13);
    expect(codes(result).blockers).toContain("draft-not-ready");
    expect(result.canProceedToPublicationValidation).toBe(false);
  });

  it.each([
    ["uart_count", 0],
    ["motor_output_count", 0],
    ["min_battery_cells", 0],
    ["max_battery_cells", 1.5],
    ["blackbox_storage_mb", 0],
    ["fc_weight_grams", 0],
  ] as const)("blocks invalid numeric specification %s", (field, value) => {
    const invalid = replaceSpecifications(draft(), {
      [field]: confirmed(value),
    });

    expect(codes(evaluate({ draft: invalid })).blockers).toContain(
      "invalid-numeric-specification",
    );
  });

  it("blocks an inverted battery cell range", () => {
    const invalid = replaceSpecifications(draft(), {
      min_battery_cells: confirmed(8),
      max_battery_cells: confirmed(6),
    });

    expect(codes(evaluate({ draft: invalid })).blockers).toContain(
      "invalid-battery-cell-range",
    );
  });

  it("warns for missing title signal and unknown classification", () => {
    expect(
      codes(evaluate({ providerTitle: "Generic electronics board" })).warnings,
    ).toContain("missing-flight-controller-title-signal");
    expect(
      codes(
        evaluate({
          classification: { category: "unknown", confidence: "high" },
        }),
      ).warnings,
    ).toContain("classification-unknown");
  });

  it.each([
    ["mcu", "unconfirmed-mcu"],
    ["gyro", "unconfirmed-gyro"],
    ["mount_pattern_mm", "unconfirmed-mount-pattern"],
  ] as const)("warns when extracted %s remains unconfirmed", (field, code) => {
    const specifications: Partial<FlightControllerSpecifications> =
      completeSpecifications();
    delete specifications[field];
    const suggested = prepareFlightControllerPublicationDraft({
      providerProduct: {
        providerProductId: "provider-product-fc-1",
        reviewStatus: "approved",
        reviewedCategory: "flight-controller",
        title: BASE_TITLE,
        imageUrl: null,
      },
      extraction: extraction(),
      overrides: {
        brand: "SpeedyBee",
        model: "F405 V4",
        slug: "speedybee-f405-v4",
        description: null,
        imageUrl: null,
        specifications,
      },
    });

    expect(codes(evaluate({ draft: suggested })).warnings).toContain(code);
  });

  it("warns when a confirmed extracted value differs", () => {
    const result = evaluate({
      extraction: extraction({ mcu: extracted("H743") }),
    });
    const difference = result.warnings.find(
      (issue) => issue.code === "confirmed-value-differs-from-extraction",
    );

    expect(difference?.fields).toEqual(["specifications.mcu"]);
    expect(difference?.details).toMatchObject({ field: "mcu" });
  });

  it("recognizes exact acknowledgements and rejects stale fingerprints", () => {
    const current = evaluate({ providerTitle: "Generic electronics board" });
    const exact = acknowledgement(current, "missing-flight-controller-title-signal");
    const acknowledged = evaluate({
      providerTitle: "Generic electronics board",
      acknowledgedWarnings: [exact],
    });
    const stale = evaluate({
      providerTitle: "Generic electronics board",
      draft: draft({ model: "F405 V5" }),
      acknowledgedWarnings: [{ ...exact, fingerprint: `${exact.fingerprint}-old` }],
    });

    expect(acknowledged.acknowledgedWarnings).toHaveLength(1);
    expect(acknowledged.unacknowledgedWarnings).toHaveLength(0);
    expect(acknowledged.staleAcknowledgements).toHaveLength(0);
    expect(acknowledged.canProceedToPublicationValidation).toBe(true);
    expect(stale.staleAcknowledgements).toHaveLength(1);
    expect(stale.canProceedToPublicationValidation).toBe(false);
  });

  it("changes a warning fingerprint when relevant data changes", () => {
    const first = evaluate({
      extraction: extraction({ mcu: extracted("H743") }),
    });
    const second = evaluate({
      extraction: extraction({ mcu: extracted("F411") }),
    });
    const fingerprint = (result: typeof first) =>
      result.warnings.find(
        (issue) => issue.code === "confirmed-value-differs-from-extraction",
      )?.fingerprint;

    expect(fingerprint(first)).not.toBe(fingerprint(second));
  });

  it("never allows acknowledgements to clear blockers", () => {
    const blocked = evaluate({
      draft: draft({ brand: "unknown" }),
      acknowledgedWarnings: [
        {
          code: "classification-unknown",
          fingerprint: "flight-controller-quality-v1:obsolete",
        },
      ],
    });

    expect(blocked.blockers).not.toHaveLength(0);
    expect(blocked.canProceedToPublicationValidation).toBe(false);
  });
});
