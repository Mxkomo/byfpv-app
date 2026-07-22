import { describe, expect, it } from "vitest";
import type { EscSpecifications } from "../../features/catalog/esc-specifications";
import { FPV_PRODUCT_SPEC_EXTRACTOR_VERSION } from "../product-spec-extraction/product-spec-extractor";
import type {
  EscSpecs,
  ExtractedSpecValue,
} from "../product-spec-extraction/product-spec-types";
import {
  prepareEscPublicationDraft,
  type EscProviderProductPublicationDraft,
  type EscPublicationDraftOverrides,
} from "../provider-publication-readiness/esc-publication-draft";
import type { HumanDraftField } from "../provider-publication-readiness/provider-publication-draft-types";
import { evaluateEscPublicationQuality } from "./evaluate-esc-publication-quality";
import type {
  EscPublicationQualityAcknowledgement,
  EvaluateEscPublicationQualityInput,
} from "./esc-publication-quality-types";

const BASE_TITLE = "SpeedyBee BLHeli 4in1 60A ESC 3-6S";

function extracted<T>(
  value: T,
  confidence: ExtractedSpecValue<T>["confidence"] = "high",
  evidence = String(value),
): ExtractedSpecValue<T> {
  return { value, confidence, evidence };
}

function extraction(
  specifications: EscSpecs = {
    architecture: extracted("4in1"),
    continuousCurrentA: extracted(60),
    burstCurrentA: extracted(80),
    inputCellMin: extracted(3),
    inputCellMax: extracted(6),
  },
): NonNullable<EvaluateEscPublicationQualityInput["extraction"]> {
  return {
    extractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
    category: "esc",
    specifications,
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

function draft(
  overrides: EscPublicationDraftOverrides = {},
): EscProviderProductPublicationDraft {
  return prepareEscPublicationDraft({
    providerProduct: {
      providerProductId: "provider-product-esc-1",
      reviewStatus: "approved",
      reviewedCategory: "esc",
      title: BASE_TITLE,
      imageUrl: null,
    },
    extraction: null,
    overrides: completeOverrides(overrides),
  });
}

function evaluate(overrides: Partial<EvaluateEscPublicationQualityInput> = {}) {
  return evaluateEscPublicationQuality({
    providerTitle: BASE_TITLE,
    classification: { category: "esc", confidence: "high" },
    draft: draft(),
    extraction: extraction(),
    acknowledgedWarnings: [],
    ...overrides,
  });
}

function codes(result: ReturnType<typeof evaluateEscPublicationQuality>) {
  return {
    blockers: result.blockers.map((issue) => issue.code),
    warnings: result.warnings.map((issue) => issue.code),
  };
}

function confirmed<T>(value: T): HumanDraftField<T> {
  return { status: "confirmed", source: "human", value };
}

function replaceSpecifications(
  base: EscProviderProductPublicationDraft,
  specifications: Partial<EscProviderProductPublicationDraft["specifications"]>,
) {
  return { ...base, specifications: { ...base.specifications, ...specifications } };
}

function acknowledgement(
  result: ReturnType<typeof evaluateEscPublicationQuality>,
  code: EscPublicationQualityAcknowledgement["code"],
) {
  const current = result.warnings.find((warning) => warning.code === code);
  if (!current) throw new Error(`Missing warning ${code}`);
  return { code: current.code, fingerprint: current.fingerprint };
}

describe("ESC publication quality", () => {
  it("accepts a coherent ready ESC draft without issue", () => {
    const result = evaluate();

    expect(codes(result)).toEqual({ blockers: [], warnings: [] });
    expect(result.canProceedToPublicationValidation).toBe(true);
  });

  it("blocks a high-confidence category conflict", () => {
    expect(
      codes(evaluate({ classification: { category: "motor", confidence: "high" } }))
        .blockers,
    ).toContain("category-title-conflict");
  });

  it.each([
    [{ brand: "unknown" }, "placeholder-brand"],
    [{ brand: "speedybee", slug: "speedybee" }, "brand-copies-slug"],
    [{ model: "esc" }, "placeholder-model"],
  ] as const)("applies shared identity blocker %s", (overrides, expectedCode) => {
    expect(codes(evaluate({ draft: draft(overrides) })).blockers).toContain(
      expectedCode,
    );
  });

  it.each([
    ["esc_type", "esc", "placeholder-esc-type"],
    ["mount_pattern_mm", "mount", "placeholder-mount-pattern"],
    ["firmware", "firmware", "placeholder-firmware"],
    ["power_connector_type", "connector", "placeholder-power-connector-type"],
  ] as const)(
    "blocks placeholder specification %s",
    (field, value, expectedCode) => {
      const result = evaluate({
        draft: draft({ specifications: { [field]: value } }),
      });
      expect(codes(result).blockers).toContain(expectedCode);
    },
  );

  it("uses the canonical schema to reject an invalid ready draft", () => {
    const invalidCurrent = replaceSpecifications(draft(), {
      continuous_current_amps: confirmed(0),
    });
    const invalidRange = replaceSpecifications(draft(), {
      min_battery_cells: confirmed(8),
      max_battery_cells: confirmed(6),
    });

    expect(codes(evaluate({ draft: invalidCurrent })).blockers).toContain(
      "invalid-ready-draft",
    );
    expect(codes(evaluate({ draft: invalidRange })).blockers).toContain(
      "invalid-ready-draft",
    );
  });

  it("warns only when ESC title or classification signals are insufficient", () => {
    expect(codes(evaluate({ providerTitle: "SpeedyBee power board" })).warnings).toContain(
      "missing-esc-title-signal",
    );
    expect(
      codes(
        evaluate({
          classification: { category: "unknown", confidence: "high" },
        }),
      ).warnings,
    ).toContain("classification-unknown");
  });

  it.each([
    [
      "esc_type",
      { architecture: extracted<"single" | "4in1">("single") },
      "single",
    ],
    ["continuous_current_amps", { continuousCurrentA: extracted(50) }, 50],
    ["burst_current_amps", { burstCurrentA: extracted(70) }, 70],
    ["min_battery_cells", { inputCellMin: extracted(2) }, 2],
    ["max_battery_cells", { inputCellMax: extracted(8) }, 8],
  ] as const)(
    "warns when confirmed extracted field %s differs",
    (field, extractedSpecifications, extractedValue) => {
      const result = evaluate({ extraction: extraction(extractedSpecifications) });
      const warning = result.warnings.find(
        (issue) => issue.code === "confirmed-value-differs-from-extraction",
      );

      expect(warning).toMatchObject({
        fields: [`specifications.${field}`],
        details: { field, extractedValue: String(extractedValue) },
      });
    },
  );

  it("does not warn for normalized equivalent ESC architecture", () => {
    const result = evaluate({
      draft: draft({ specifications: { esc_type: "4-in-1" } }),
      extraction: extraction({ architecture: extracted("4in1") }),
    });

    expect(codes(result).warnings).not.toContain(
      "confirmed-value-differs-from-extraction",
    );
  });

  it("creates stable fingerprints that change with relevant data", () => {
    const first = evaluate({
      extraction: extraction({ continuousCurrentA: extracted(50) }),
    });
    const repeated = evaluate({
      extraction: extraction({ continuousCurrentA: extracted(50) }),
    });
    const changed = evaluate({
      extraction: extraction({ continuousCurrentA: extracted(40) }),
    });
    const fingerprint = first.warnings[0]?.fingerprint;

    expect(fingerprint).toMatch(/^esc-quality-v1:[a-f0-9]{64}$/);
    expect(repeated.warnings[0]?.fingerprint).toBe(fingerprint);
    expect(changed.warnings[0]?.fingerprint).not.toBe(fingerprint);
  });

  it("distinguishes exact acknowledgements from stale fingerprints", () => {
    const initial = evaluate({ providerTitle: "SpeedyBee power board" });
    const current = acknowledgement(initial, "missing-esc-title-signal");
    const stale = {
      code: current.code,
      fingerprint: `esc-quality-v1:${"f".repeat(64)}`,
    } satisfies EscPublicationQualityAcknowledgement;
    const result = evaluate({
      providerTitle: "SpeedyBee power board",
      acknowledgedWarnings: [current, stale],
    });

    expect(result.acknowledgedWarnings).toHaveLength(1);
    expect(result.unacknowledgedWarnings).toHaveLength(0);
    expect(result.staleAcknowledgements).toEqual([stale]);
    expect(result.canProceedToPublicationValidation).toBe(false);
  });

  it("allows validation only for a ready draft with all current warnings acknowledged", () => {
    const warningResult = evaluate({ providerTitle: "SpeedyBee power board" });
    const current = acknowledgement(warningResult, "missing-esc-title-signal");
    const acknowledged = evaluate({
      providerTitle: "SpeedyBee power board",
      acknowledgedWarnings: [current],
    });
    const incomplete = prepareEscPublicationDraft({
      providerProduct: {
        providerProductId: "provider-product-esc-1",
        reviewStatus: "approved",
        reviewedCategory: "esc",
        title: BASE_TITLE,
        imageUrl: null,
      },
      extraction: extraction().specifications
        ? {
            extractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
            category: "esc",
            specifications: extraction().specifications,
          }
        : null,
    });

    expect(warningResult.canProceedToPublicationValidation).toBe(false);
    expect(acknowledged.canProceedToPublicationValidation).toBe(true);
    expect(evaluate({ draft: incomplete }).canProceedToPublicationValidation).toBe(
      false,
    );
  });
});
