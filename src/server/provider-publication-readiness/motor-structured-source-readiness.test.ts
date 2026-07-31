import { describe, expect, it } from "vitest";
import type { MotorStructuredSpecSourceDraft } from "../provider-product-structured-spec-source/provider-product-structured-spec-source-schema";
import {
  evaluateMotorStructuredSourcePublicationReadiness,
  motorStructuredSourceDraftFromUnknownExtraction,
} from "./motor-structured-source-readiness";

const COMPLETE_SPECS: MotorStructuredSpecSourceDraft = {
  stator_width_mm: 22,
  stator_height_mm: 7,
  kv: 1750,
  mount_pattern_mm: "16x16",
  propeller_mount_type: "M5",
  shaft_diameter_mm: 5,
  motor_weight_grams: 31,
  min_battery_cells: 6,
  max_battery_cells: 6,
};

function evaluate(
  overrides: Partial<
    Parameters<typeof evaluateMotorStructuredSourcePublicationReadiness>[0]
  > = {},
) {
  return evaluateMotorStructuredSourcePublicationReadiness({
    specifications: COMPLETE_SPECS,
    variantResolutionStatus: "resolved",
    reviewStatus: "approved",
    reviewedCategory: "motor",
    ...overrides,
  });
}

describe("Motor structured source publication readiness", () => {
  it("bloque une variante ambiguë", () => {
    const result = evaluate({ variantResolutionStatus: "ambiguous" });

    expect(result.status).toBe("blocked");
    expect(result.blockers).toContain("La variante fournisseur est ambiguë.");
  });

  it("retourne la liste exacte des champs techniques manquants", () => {
    const result = evaluate({
      specifications: {
        stator_width_mm: 22,
        stator_height_mm: 7,
        kv: 1750,
        min_battery_cells: 6,
        max_battery_cells: 6,
      },
    });

    expect(result.technicalStatus).toBe("incomplete");
    expect(result.missingFields).toEqual([
      "specifications.mount_pattern_mm",
      "specifications.propeller_mount_type",
      "specifications.shaft_diameter_mm",
      "specifications.motor_weight_grams",
    ]);
  });

  it("présente une suggestion déterministe sans la compter comme satisfaite", () => {
    const result = evaluate({
      specifications: { kv: 1750 },
      automaticSuggestions: { shaft_diameter_mm: 5 },
    });

    expect(result.fields.find((field) => field.name === "shaft_diameter_mm"))
      .toMatchObject({
        status: "missing",
        value: null,
        suggestedValue: "5 mm",
      });
    expect(result.missingFields).toContain(
      "specifications.shaft_diameter_mm",
    );
  });

  it("reste bloqué quand les specs sont complètes mais Review pending", () => {
    const result = evaluate({ reviewStatus: "pending", reviewedCategory: null });

    expect(result.technicalStatus).toBe("complete");
    expect(result.status).toBe("blocked");
    expect(result.blockers).toEqual([
      "La revue humaine n’est pas approuvée.",
      "La catégorie revue doit être motor.",
    ]);
  });

  it("autorise la préparation pour une variante résolue, complète et approuvée", () => {
    const result = evaluate();

    expect(result.status).toBe("ready-for-publication-preparation");
    expect(result.blockers).toEqual([]);
  });

  it("refuse une plage batterie incohérente", () => {
    const result = evaluate({
      specifications: {
        ...COMPLETE_SPECS,
        min_battery_cells: 6,
        max_battery_cells: 4,
      },
    });

    expect(result.technicalStatus).toBe("invalid");
    expect(result.invalidFields).toEqual([
      "specifications.max_battery_cells",
    ]);
  });

  it("bloque une source existante qui contredit le candidat résolu", () => {
    const result = evaluate({
      specifications: { ...COMPLETE_SPECS, kv: 2750 },
      resolvedCandidate: {
        kv: 1750,
        batteryCells: 6,
        motorSize: "2207",
      },
    });

    expect(result.technicalStatus).toBe("invalid");
    expect(result.invalidFields).toContain("specifications.kv");
    expect(result.blockers).toContain(
      "Le KV de la source structurée ne correspond pas à la variante résolue.",
    );
    expect(result.status).toBe("blocked");
  });

  it("lit la source structurée courante sans inventer de valeurs", () => {
    expect(
      motorStructuredSourceDraftFromUnknownExtraction({
        kv: { value: 1750, confidence: "high", evidence: "source" },
        inputCellMin: { value: 6, confidence: "high", evidence: "source" },
      }),
    ).toEqual({ kv: 1750, min_battery_cells: 6 });
  });
});
