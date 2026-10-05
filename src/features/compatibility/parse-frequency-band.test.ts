import { describe, expect, it } from "vitest";
import {
  formatFrequencyBandFromMhz,
  frequencyBandRangesOverlap,
  parseFrequencyBandGhz,
} from "./parse-frequency-band";

describe("parseFrequencyBandGhz", () => {
  it.each([
    ["5.8GHz", 5.8, 5.8],
    ["5.8 GHz", 5.8, 5.8],
    ["5.8G", 5.8, 5.8],
    ["5.8 ghz", 5.8, 5.8],
    ["5.75 GHz", 5.75, 5.75],
    ["1.3 GHz", 1.3, 1.3],
    ["5800 MHz", 5.8, 5.8],
    ["5.5-6.0 GHz", 5.5, 6.0],
    ["5.5–6.0 GHz", 5.5, 6.0],
    ["5.3–6.2 GHz", 5.3, 6.2],
    ["5.5GHz - 6.0GHz", 5.5, 6.0],
    ["5500-6000MHz", 5.5, 6.0],
  ])("parse %s en [%d, %d] GHz", (value, minGhz, maxGhz) => {
    expect(parseFrequencyBandGhz(value)).toEqual({ minGhz, maxGhz });
  });

  it.each([
    "5.8",
    "",
    "Unknown",
    "2.4 GHz / 915 MHz",
    "6.0-5.5 GHz",
    "5.5-6.0",
    "5.5-6.0-6.5 GHz",
    "0 GHz",
  ])("retourne null pour le format non reconnu %j", (value) => {
    expect(parseFrequencyBandGhz(value)).toBeNull();
  });
});

describe("frequencyBandRangesOverlap", () => {
  it("détecte un chevauchement partiel", () => {
    expect(
      frequencyBandRangesOverlap(
        { minGhz: 5.3, maxGhz: 5.9 },
        { minGhz: 5.5, maxGhz: 6.2 },
      ),
    ).toBe(true);
  });

  it("détecte une valeur ponctuelle contenue dans une plage", () => {
    expect(
      frequencyBandRangesOverlap(
        { minGhz: 5.8, maxGhz: 5.8 },
        { minGhz: 5.5, maxGhz: 6.0 },
      ),
    ).toBe(true);
  });

  it("refuse deux plages disjointes", () => {
    expect(
      frequencyBandRangesOverlap(
        { minGhz: 1.2, maxGhz: 1.3 },
        { minGhz: 5.5, maxGhz: 6.0 },
      ),
    ).toBe(false);
  });
});

describe("formatFrequencyBandFromMhz", () => {
  it.each([
    [{ minMhz: 5800, maxMhz: 5800 }, "5.8 GHz", { minGhz: 5.8, maxGhz: 5.8 }],
    [{ minMhz: 5725, maxMhz: 5850 }, "5.725-5.85 GHz", { minGhz: 5.725, maxGhz: 5.85 }],
    [{ minMhz: 4900, maxMhz: 5300 }, "4.9-5.3 GHz", { minGhz: 4.9, maxGhz: 5.3 }],
    [{ minMhz: 1200, maxMhz: 1300 }, "1.2-1.3 GHz", { minGhz: 1.2, maxGhz: 1.3 }],
  ])("%j → %s, read back unchanged by the compatibility engine", (range, band, ghz) => {
    expect(formatFrequencyBandFromMhz(range)).toBe(band);
    expect(parseFrequencyBandGhz(band)).toEqual(ghz);
  });

  it("keeps a 4.9 GHz antenna apart from a 5.8 GHz VTX", () => {
    const antenna = parseFrequencyBandGhz(formatFrequencyBandFromMhz({ minMhz: 4900, maxMhz: 5300 }))!;
    expect(frequencyBandRangesOverlap(antenna, parseFrequencyBandGhz("5.8 GHz")!)).toBe(false);
    expect(frequencyBandRangesOverlap(antenna, parseFrequencyBandGhz("5.1 GHz")!)).toBe(true);
  });
});
