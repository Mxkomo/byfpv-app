import { describe, expect, it } from "vitest";
import { normalizeCompatibilityString } from "./normalize-compatibility-string";

describe("normalizeCompatibilityString", () => {
  it("met en minuscules", () => {
    expect(normalizeCompatibilityString("U.FL")).toBe("u.fl");
  });

  it("supprime un espace interne entre deux mots", () => {
    expect(normalizeCompatibilityString("5.8 GHz")).toBe("5.8ghz");
  });

  it("laisse identique une valeur déjà sans espace", () => {
    expect(normalizeCompatibilityString("5.8GHz")).toBe("5.8ghz");
  });

  it("supprime les espaces en début et fin", () => {
    expect(normalizeCompatibilityString("  MMCX  ")).toBe("mmcx");
  });

  it("unifie u.FL et U.FL", () => {
    expect(normalizeCompatibilityString("u.FL")).toBe(
      normalizeCompatibilityString("U.FL"),
    );
  });

  it("unifie 5.8GHz et 5.8 GHz", () => {
    expect(normalizeCompatibilityString("5.8GHz")).toBe(
      normalizeCompatibilityString("5.8 GHz"),
    );
  });

  it("ne confond pas deux valeurs réellement différentes", () => {
    expect(normalizeCompatibilityString("MMCX")).not.toBe(
      normalizeCompatibilityString("SMA"),
    );
    expect(normalizeCompatibilityString("5.8GHz")).not.toBe(
      normalizeCompatibilityString("1.3GHz"),
    );
  });
});
