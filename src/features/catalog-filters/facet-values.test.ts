import { describe, expect, it } from "vitest";
import {
  antennaLengthBin,
  batteryCellsInRange,
  normalizeConnector,
  normalizeFcConnection,
  normalizeFrequencyBands,
  normalizeGyros,
  normalizeMcu,
  normalizeMountPattern,
  normalizePolarizations,
  normalizePropellerMaterial,
  normalizeVideoResolution,
  normalizeVideoSystems,
  toFacetKey,
} from "./facet-values";

describe("bandes de fréquence (valeurs réelles du catalogue)", () => {
  it("ramène toutes les écritures de 5,8 GHz à une seule valeur", () => {
    for (const raw of ["5.8GHz", "5.8 GHz", "5.8G", "5.3-6.2 GHz", "5.3–6.2 GHz", "5.5-6.0 GHz", "5.35-6 GHz", "5.6-5.95 GHz"]) {
      expect(normalizeFrequencyBands(raw), raw).toEqual(["5.8ghz"]);
    }
  });

  it("une plage large compte pour chaque bande couverte", () => {
    expect(normalizeFrequencyBands("4.9-6.1 GHz")).toEqual(["4.9ghz", "5.8ghz"]);
    expect(normalizeFrequencyBands("4.9 GHz")).toEqual(["4.9ghz"]);
    expect(normalizeFrequencyBands("1.3 GHz")).toEqual(["1.3ghz"]);
  });

  it("lit les récepteurs bibande et les bandes en MHz", () => {
    expect(normalizeFrequencyBands("2.4 GHz / 915 MHz")).toEqual(["915mhz", "2.4ghz"]);
    expect(normalizeFrequencyBands("868 MHz")).toEqual(["868mhz"]);
    expect(normalizeFrequencyBands("915MHz")).toEqual(["915mhz"]);
  });

  it("une valeur illisible ou absente ne donne aucune bande (Non renseigné)", () => {
    expect(normalizeFrequencyBands("bande X")).toEqual([]);
    expect(normalizeFrequencyBands(null)).toEqual([]);
  });
});

describe("autres normalisations", () => {
  it("« LHCP/RHCP » compte pour LHCP et pour RHCP", () => {
    expect(normalizePolarizations("LHCP/RHCP")).toEqual(["LHCP", "RHCP"]);
    expect(normalizePolarizations("Linear")).toEqual(["Linear"]);
    expect(normalizePolarizations(null)).toEqual([]);
  });

  it("unifie la casse des connecteurs", () => {
    expect(normalizeConnector("u.FL")).toEqual(["U.FL"]);
    expect(normalizeConnector("RP-SMA")).toEqual(["RP-SMA"]);
    expect(normalizeConnector(null)).toEqual([]);
  });

  it("extrait l'entraxe", () => {
    expect(normalizeMountPattern("30.5x30.5mm (Φ4mm)")).toEqual(["30.5x30.5"]);
    expect(normalizeMountPattern("20x20mm (M2/M3)")).toEqual(["20x20"]);
    expect(normalizeMountPattern("16x16")).toEqual(["16x16"]);
  });

  it("garde la famille du processeur et le nom du gyro", () => {
    expect(normalizeMcu("STM32F405RGT6")).toEqual(["F405"]);
    expect(normalizeMcu("STM32F405 (480MHz)")).toEqual(["F405"]);
    expect(normalizeMcu("H743")).toEqual(["H743"]);
    for (const raw of ["ICM-42688-P", "ICM42688P", "ICM42688-P", "ICM42688"]) {
      expect(normalizeGyros(raw), raw).toEqual(["ICM42688"]);
    }
    expect(normalizeGyros("ICM42688P & ICM42605")).toEqual(["ICM42688", "ICM42605"]);
  });

  it("caméra, système vidéo, matière, liaison", () => {
    expect(normalizeVideoResolution("1200TVL")).toEqual(["1200 TVL"]);
    expect(normalizeVideoResolution("1280x720")).toEqual(["1280x720"]);
    expect(normalizeVideoSystems("PAL/NTSC")).toEqual(["PAL", "NTSC"]);
    expect(normalizeVideoSystems("Walksnail Avatar")).toEqual(["Walksnail Avatar"]);
    expect(normalizePropellerMaterial("polycarbonate")).toEqual(["PC"]);
    expect(normalizeFcConnection("UART (TTL)")).toEqual(["UART"]);
  });

  it("plage de cellules et tranches de longueur d'antenne", () => {
    expect(batteryCellsInRange(3, 6)).toEqual(["3", "4", "5", "6"]);
    expect(batteryCellsInRange(null, 6)).toEqual([]);
    expect([20, 35, 60].map(antennaLengthBin).flat()).toEqual(["short", "short", "short"]);
    expect([77, 87].map(antennaLengthBin).flat()).toEqual(["medium", "medium"]);
    expect([123, 200].map(antennaLengthBin).flat()).toEqual(["long", "long"]);
    expect(antennaLengthBin(null)).toEqual([]);
  });

  it("clé d'URL stable, identique pour une valeur brute d'ancien lien", () => {
    expect(toFacetKey("Flyfish RC")).toBe("flyfish-rc");
    expect(toFacetKey("U.FL")).toBe(toFacetKey("u.fl"));
    expect(toFacetKey("MMCX")).toBe("mmcx");
    expect(toFacetKey("Linéaire")).toBe("lineaire");
  });
});
