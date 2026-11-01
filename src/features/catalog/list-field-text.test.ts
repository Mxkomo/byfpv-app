import { describe, expect, it } from "vitest";
import { DigitalVtxSystemSpecificationsSchema } from "./digital-vtx-system-specifications";
import { formatListFieldValue, parseListFieldText } from "./list-field-text";

describe("champ liste saisi dans un seul texte", () => {
  it("sépare sur « ; », une nouvelle ligne ou « , » suivi d'un espace", () => {
    expect(parseListFieldText("20x20; 25.5x25.5")).toEqual(["20x20", "25.5x25.5"]);
    expect(parseListFieldText("20x20, 25.5x25.5")).toEqual(["20x20", "25.5x25.5"]);
    expect(parseListFieldText("20x20\n25.5x25.5")).toEqual(["20x20", "25.5x25.5"]);
  });

  it("ne coupe pas une décimale à virgule", () => {
    expect(parseListFieldText("25,5x25,5")).toEqual(["25,5x25,5"]);
  });

  it("vide → null, et réaffiche une liste jointe par « , »", () => {
    expect(parseListFieldText("  ;  ")).toBeNull();
    expect(formatListFieldValue(["20x20", "25.5x25.5"])).toBe("20x20, 25.5x25.5");
    expect(parseListFieldText(formatListFieldValue(["20x20", "25.5x25.5"]))).toEqual([
      "20x20",
      "25.5x25.5",
    ]);
    expect(formatListFieldValue(null)).toBe("");
  });
});

describe("entraxes de fixation d'un système vidéo numérique", () => {
  const base = {
    system_brand: "DJI",
    system_generation: "O4",
    includes_air_unit: true,
    includes_goggles: false,
    includes_antenna: true,
    max_resolution: "4K",
    latency_ms: null,
    weight_grams: null,
    compatible_goggles: null,
  };

  it("accepte la liste, l'ancien champ seul (ligne non migrée) ou aucun des deux", () => {
    expect(
      DigitalVtxSystemSpecificationsSchema.safeParse({ ...base, mount_patterns_mm: ["20x20", "25.5x25.5"] })
        .success,
    ).toBe(true);
    expect(DigitalVtxSystemSpecificationsSchema.safeParse({ ...base, mount_pattern_mm: null }).success).toBe(
      true,
    );
    expect(DigitalVtxSystemSpecificationsSchema.safeParse(base).success).toBe(true);
  });

  it("refuse une liste vide", () => {
    expect(DigitalVtxSystemSpecificationsSchema.safeParse({ ...base, mount_patterns_mm: [] }).success).toBe(
      false,
    );
  });
});
