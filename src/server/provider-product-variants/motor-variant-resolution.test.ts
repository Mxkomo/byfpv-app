import { describe, expect, it } from "vitest";
import { analyzeMotorProviderVariants } from "./motor-variant-resolution";

describe("Motor provider variant analysis", () => {
  it("considère un moteur 2207 1950KV comme une configuration unique", () => {
    expect(
      analyzeMotorProviderVariants({ category: "motor", title: "Motor 2207 1950KV" }),
    ).toMatchObject({
      status: "not-required",
      detectedKvValues: [1950],
      detectedMotorSizes: ["2207"],
    });
  });

  it("détecte le cas réel 2750KV 4S / 1750KV 6S comme ambigu", () => {
    expect(
      analyzeMotorProviderVariants({
        category: "motor",
        title:
          "IFlight-Moteur FPV Unibell XING2 2207, 2750KV 4S / 1750KV 6S, avec arbre en alliage de titane de 5mm",
      }),
    ).toMatchObject({
      status: "ambiguous",
      candidates: [
        { kv: 2750, batteryCells: 4, motorSize: "2207" },
        { kv: 1750, batteryCells: 6, motorSize: "2207" },
      ],
      detectedKvValues: [2750, 1750],
    });
  });

  it("déduplique une même valeur KV répétée", () => {
    expect(
      analyzeMotorProviderVariants({
        category: "motor",
        title: "Motor 2207 1950KV option noire / 1950KV option rouge",
      }),
    ).toMatchObject({ status: "not-required", detectedKvValues: [1950] });
  });

  it("détecte deux KV sans cellule comme ambigus", () => {
    expect(
      analyzeMotorProviderVariants({
        category: "motor",
        title: "Motor 2207 1950KV / 2450KV",
      }).status,
    ).toBe("ambiguous");
  });

  it("laisse un Motor sans KV indisponible pour une résolution automatique", () => {
    expect(
      analyzeMotorProviderVariants({ category: "motor", title: "Brushless motor 2207" }),
    ).toMatchObject({ status: "unavailable", detectedKvValues: [] });
  });

  it("n'applique aucune résolution Motor à un produit non Motor", () => {
    expect(
      analyzeMotorProviderVariants({ category: "unknown", title: "2207 1950KV" }),
    ).toEqual({
      status: "not-required",
      candidates: [],
      detectedKvValues: [],
      detectedMotorSizes: [],
    });
  });

  it("détecte plusieurs dimensions moteur incompatibles", () => {
    expect(
      analyzeMotorProviderVariants({
        category: "motor",
        title: "Motor 2207 / 2306 1950KV",
      }).status,
    ).toBe("ambiguous");
  });
});
