import { describe, expect, it } from "vitest";
import { normalizeMountPatternMm } from "./normalize-mount-pattern";

describe("normalizeMountPatternMm", () => {
  it("unifie 30x30 et 30.5x30.5", () => {
    expect(normalizeMountPatternMm("30x30")).toBe(
      normalizeMountPatternMm("30.5x30.5"),
    );
  });

  it("unifie 20x20 et 20.5x20.5", () => {
    expect(normalizeMountPatternMm("20x20")).toBe(
      normalizeMountPatternMm("20.5x20.5"),
    );
  });

  it("unifie 16x16 et 16.5x16.5", () => {
    expect(normalizeMountPatternMm("16x16")).toBe(
      normalizeMountPatternMm("16.5x16.5"),
    );
  });

  it("ignore une différence de casse et d'espacement", () => {
    expect(normalizeMountPatternMm("30.5X30.5")).toBe(
      normalizeMountPatternMm("30.5 x 30.5"),
    );
  });

  it("ignore le texte après les deux dimensions (précision de vis)", () => {
    expect(normalizeMountPatternMm("30.5x30.5mm (M3)")).toBe(
      normalizeMountPatternMm("30x30"),
    );
    expect(normalizeMountPatternMm("20x20mm (M2/M3)")).toBe(
      normalizeMountPatternMm("20.5x20.5"),
    );
    expect(normalizeMountPatternMm("30.5x30.5mm (Φ4mm)")).toBe(
      normalizeMountPatternMm("30x30"),
    );
  });

  it("ne confond pas deux montages réellement différents", () => {
    expect(normalizeMountPatternMm("20x20")).not.toBe(
      normalizeMountPatternMm("30.5x30.5"),
    );
    expect(normalizeMountPatternMm("16x16")).not.toBe(
      normalizeMountPatternMm("19x19"),
    );
    expect(normalizeMountPatternMm("25.5x25.5")).not.toBe(
      normalizeMountPatternMm("30x30"),
    );
  });

  it("retombe sur la normalisation générique si le format n'est pas reconnu", () => {
    expect(normalizeMountPatternMm("Non communiqué")).toBe("noncommuniqué");
  });
});
