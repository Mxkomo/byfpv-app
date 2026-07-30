import { describe, expect, it } from "vitest";
import {
  parsePropellerPublicationExtractionSpecifications,
} from "./postgres-propeller-publication-mappers";

describe("Postgres Propeller publication mappers", () => {
  it("accepts the complete structured-source extraction", () => {
    const specifications = {
      diameterIn: {
        value: 5.1,
        confidence: "high",
        evidence: "Source structurée ByFPV",
      },
      pitchIn: {
        value: 4.66,
        confidence: "high",
        evidence: "Source structurée ByFPV",
      },
      bladeCount: {
        value: 3,
        confidence: "high",
        evidence: "Source structurée ByFPV",
      },
      shaftHoleMm: {
        value: 5,
        confidence: "high",
        evidence: "Source structurée ByFPV",
      },
      hubThicknessMm: {
        value: 6.2,
        confidence: "high",
        evidence: "Source structurée ByFPV",
      },
      material: {
        value: "polycarbonate",
        confidence: "high",
        evidence: "Source structurée ByFPV",
      },
      mountType: {
        value: "M5",
        confidence: "high",
        evidence: "Source structurée ByFPV",
      },
      propellerWeightGrams: {
        value: 4.4,
        confidence: "high",
        evidence: "Source structurée ByFPV",
      },
    } as const;

    expect(
      parsePropellerPublicationExtractionSpecifications(specifications),
    ).toEqual(specifications);
  });
});
