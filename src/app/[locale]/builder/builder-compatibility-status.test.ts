import { describe, expect, it } from "vitest";
import {
  aggregateCompatibilityStatuses,
  classifyCompatibilityResult,
  collectCompatibilityMessages,
} from "./builder-compatibility-status";

describe("classifyCompatibilityResult", () => {
  it("classifies a migrated compatible verdict as compatible", () => {
    expect(
      classifyCompatibilityResult({ compatible: true, verdict: "compatible" }),
    ).toBe("compatible");
  });

  it("classifies a migrated warning verdict as warning, not compatible", () => {
    expect(
      classifyCompatibilityResult({ compatible: true, verdict: "warning" }),
    ).toBe("warning");
  });

  it("classifies a migrated unknown verdict as compatible", () => {
    expect(
      classifyCompatibilityResult({ compatible: false, verdict: "unknown" }),
    ).toBe("compatible");
  });

  it("classifies a migrated missing-data verdict as missing-data", () => {
    expect(
      classifyCompatibilityResult({
        compatible: false,
        verdict: "missing-data",
      }),
    ).toBe("missing-data");
  });

  it("classifies a migrated incompatible verdict as incompatible", () => {
    expect(
      classifyCompatibilityResult({
        compatible: false,
        verdict: "incompatible",
      }),
    ).toBe("incompatible");
  });

  it("falls back to the boolean for unmigrated results (no verdict field)", () => {
    expect(classifyCompatibilityResult({ compatible: true })).toBe(
      "compatible",
    );
    expect(classifyCompatibilityResult({ compatible: false })).toBe(
      "incompatible",
    );
  });
});

describe("aggregateCompatibilityStatuses", () => {
  it("returns compatible when every status is compatible", () => {
    expect(
      aggregateCompatibilityStatuses(["compatible", "compatible"]),
    ).toBe("compatible");
  });

  it("returns missing-data when one check is missing-data and the rest are compatible", () => {
    expect(
      aggregateCompatibilityStatuses(["missing-data", "compatible"]),
    ).toBe("missing-data");
  });

  it("returns incompatible when one check is incompatible even alongside a missing-data check", () => {
    expect(
      aggregateCompatibilityStatuses(["incompatible", "missing-data"]),
    ).toBe("incompatible");
  });

  it("returns missing-data when every check is missing-data", () => {
    expect(
      aggregateCompatibilityStatuses(["missing-data", "missing-data"]),
    ).toBe("missing-data");
  });

  it("returns compatible for an empty list", () => {
    expect(aggregateCompatibilityStatuses([])).toBe("compatible");
  });

  it("never lets missing-data mask a real incompatible regardless of order", () => {
    expect(
      aggregateCompatibilityStatuses([
        "compatible",
        "missing-data",
        "incompatible",
        "missing-data",
      ]),
    ).toBe("incompatible");
  });

  it("returns warning when one check is a warning and the rest are compatible", () => {
    expect(
      aggregateCompatibilityStatuses(["warning", "compatible"]),
    ).toBe("warning");
  });

  it("lets missing-data outrank a warning (less is known)", () => {
    expect(
      aggregateCompatibilityStatuses(["warning", "missing-data"]),
    ).toBe("missing-data");
  });

  it("never lets a warning mask a real incompatible", () => {
    expect(
      aggregateCompatibilityStatuses(["warning", "incompatible"]),
    ).toBe("incompatible");
  });
});

describe("collectCompatibilityMessages", () => {
  it("returns no messages for a compatible status", () => {
    expect(
      collectCompatibilityMessages(
        { message: "Compatible", incompatibilityMessages: [] },
        "compatible",
      ),
    ).toEqual([]);
  });

  it("prefers incompatibilityMessages when populated", () => {
    expect(
      collectCompatibilityMessages(
        {
          message: "fallback",
          incompatibilityMessages: ["reason one", "reason two"],
        },
        "incompatible",
      ),
    ).toEqual(["reason one", "reason two"]);
  });

  it("falls back to message when incompatibilityMessages is empty (missing-data branch)", () => {
    expect(
      collectCompatibilityMessages(
        {
          message: "Le champ n'est pas renseigné.",
          incompatibilityMessages: [],
        },
        "missing-data",
      ),
    ).toEqual(["Le champ n'est pas renseigné."]);
  });

  it("falls back to message when incompatibilityMessages is absent entirely", () => {
    expect(
      collectCompatibilityMessages({ message: "Incompatible." }, "incompatible"),
    ).toEqual(["Incompatible."]);
  });
});
