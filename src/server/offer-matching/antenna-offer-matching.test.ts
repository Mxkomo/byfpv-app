import { describe, expect, it } from "vitest";
import { scoreAntennaListing } from "./antenna-offer-matching";

const axii = { brand: "XILO", model: "AXII 5.8GHz MMCX RHCP", connector: "mmcx", polarization: "rhcp" };
const core = { brand: "TrueRC", model: "CORE 5.8GHz 90° 85mm MMCX LHCP", connector: "mmcx", polarization: "lhcp" };

describe("scoreAntennaListing", () => {
  it("attaches automatically a listing naming brand, family, connector and polarization", () => {
    expect(scoreAntennaListing(axii, "XILO AXII 5.8GHz FPV Antenna MMCX RHCP for DJI O3")).toMatchObject({ score: 1, decision: "auto" });
    expect(scoreAntennaListing(core, "TrueRC CORE 5.8GHz 85mm 90 Degree MMCX LHCP Antenna")).toMatchObject({ decision: "auto" });
  });

  it("asks for validation when the listing covers several variants", () => {
    const match = scoreAntennaListing(axii, "XILO AXII 5.8GHz Antenna SMA/MMCX/UFL LHCP/RHCP");
    expect(match.decision).toBe("to-validate");
    expect(match.details.connector).toMatch(/multi-variantes/);
  });

  it("discards another brand, another connector or another polarization only", () => {
    expect(scoreAntennaListing(axii, "Foxeer Lollipop 4 5.8GHz MMCX RHCP")).toMatchObject({ decision: "discarded", details: { rejection: "marque absente du titre" } });
    expect(scoreAntennaListing(axii, "XILO AXII 5.8GHz SMA RHCP")).toMatchObject({ decision: "discarded", details: { rejection: "autre connecteur" } });
    expect(scoreAntennaListing(axii, "XILO AXII 5.8GHz MMCX LHCP")).toMatchObject({ decision: "discarded", details: { rejection: "autre polarisation" } });
  });

  it("does not attach a sibling product missing the family's distinctive words", () => {
    const match = scoreAntennaListing(core, "TrueRC X-AIR 5.8GHz MMCX LHCP Antenna");
    expect(match.decision).not.toBe("auto");
    expect(match.details.missingFamilyWords).toEqual(expect.arrayContaining(["core", "85mm", "90deg"]));
  });

  it("discards another band, and never attaches automatically another generation or a multi-variant listing", () => {
    const cherry = { brand: "RushFPV", model: "Cherry MMCX-JW MMCX RHCP", connector: "mmcx", polarization: "rhcp", band: { minMhz: 5600, maxMhz: 6000 } };
    expect(scoreAntennaListing(cherry, "RUSHFPV Cherry 2 II 4.9G FPV Antenna SMA RHCP MMCX-JW")).toMatchObject({ decision: "discarded", details: { rejection: "autre bande" } });
    expect(scoreAntennaListing(cherry, "RUSHFPV Cherry II 5.8G FPV Antenna MMCX-JW RHCP").decision).not.toBe("auto");
    const hammer = { brand: "HGLRC", model: "5.8G Hammer Dual SMA LHCP", connector: "sma", polarization: "lhcp", band: { minMhz: 5350, maxMhz: 6000 } };
    expect(scoreAntennaListing(hammer, "HGLRC 5.8G Hammer Dual Antenna RHCP LHCP SMA 170mm")).toMatchObject({ decision: "to-validate" });
    expect(scoreAntennaListing(hammer, "HGLRC 5.8G Hammer Dual Antenna LHCP SMA 170mm")).toMatchObject({ decision: "auto" });
  });

  it("discards a transmitter or a kit naming the antenna, and another product glued to a digit", () => {
    const cherry = { brand: "RushFPV", model: "CHERRY RP-SMA LHCP", connector: "rp-sma", polarization: "lhcp", band: { minMhz: 5600, maxMhz: 6000 } };
    expect(scoreAntennaListing(cherry, "RUSH MAX SOLO 5.8GHz 2.5W VTX Built-in Cooling Fan Cherry Antenna RUSHFPV RP-SMA LHCP").details.rejection).toMatch(/émetteur/);
    expect(scoreAntennaListing(cherry, "RushFPV Cherry RP-SMA LHCP Antenna Combo with VTX").details.rejection).toMatch(/kit/);
    expect(scoreAntennaListing(cherry, "RUSHFPV Cherry2 II 5.8GHz FPV Antenna LHCP RP-SMA").details.missingFamilyWords).toEqual(["cherry"]);
    const cherry2 = { brand: "RushFPV", model: "CHERRY2 Y-Type 5.8G U.FL LHCP", connector: "u.fl", polarization: "lhcp", band: { minMhz: 5800, maxMhz: 5800 } };
    expect(scoreAntennaListing(cherry2, "RUSHFPV Cherry 2 II 5.8G Y-Type FPV Antenna LHCP UFL").details.missingFamilyWords).toEqual([]);
  });

  it("never attaches automatically another edition of the family (real title, 2026-10-08)", () => {
    const axii2 = { brand: "Lumenier", model: "AXII 2 5.8GHz RHCP SMA", connector: "sma", polarization: "rhcp" };
    expect(scoreAntennaListing(axii2, "Lumenier AXII 2 5.8GHz 2.2dBi Gain FPV Antenna RHCP SMA For RC FPV Racer Drone").decision).toBe("auto");
    expect(scoreAntennaListing(axii2, "Lumenier AXII 2 Stubby Antenna 5.8GHz RHCP SMA Inner Pin FPV Goggle Antenna")).toMatchObject({ decision: "to-validate", details: { otherEdition: ["stubby"] } });
  });
});
