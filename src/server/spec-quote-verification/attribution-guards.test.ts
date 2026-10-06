import { describe, expect, it } from "vitest";
import { checkAttribution, pageValidity, type TargetIdentity } from "./attribution-guards";
import type { VerifiableDocument } from "./verifiable-document";
import type { EvalCategory } from "./fields";

function doc(text: string): VerifiableDocument {
  return {
    kind: "html",
    status: 200,
    title: "",
    text,
  };
}

function check(category: EvalCategory, field: string, value: unknown, quote: string, page: string, identity: TargetIdentity) {
  return checkAttribution({ category, field, value, quote, doc: doc(page), identity });
}

const PADDING = "\nGeneric product description line that makes the page long enough.";

describe("checkAttribution", () => {
  it("rejects a login page that only shows the site menu", () => {
    const page = `5" Frame\n7" Frame\nSource one\nPlease login... redirecting...${PADDING}`;
    expect(check("frame", "supportedPropSizeIn", 5, '5" Frame', page, { brand: "TBS", model: "Source One V5" })).toEqual({
      ok: false,
      reason: "page-invalid",
    });
  });

  it("rejects a page that never names the target model", () => {
    const page = `Mario 5 frame\nWheelbase: 227mm${PADDING}`;
    expect(check("frame", "wheelbaseMm", 227, "Wheelbase: 227mm", page, { brand: "SpeedyBee", model: "Master 5 V2" })).toMatchObject({
      reason: "page-invalid",
    });
  });

  it("accepts a model written with glued words (F405MINI)", () => {
    const page = `MAMBA MK4 F405MINI Flight Control 20mm/M2${PADDING}`;
    expect(
      check("flight-controller", "mcu", "F405", "MAMBA MK4 F405MINI Flight Control", page, {
        brand: "Diatone",
        model: "Mamba MK4 F405 Mini",
      }),
    ).toEqual({ ok: true });
  });

  it("rejects a value that contradicts the target's variant key", () => {
    const page = `Velox V2207 V3\n1950Kv / Green\n1750Kv / Purple${PADDING}`;
    expect(
      check("motor", "kv", 1950, "1950Kv / Green", page, { brand: "T-Motor", model: "Velox V2207 V3", variant: { kv: 1750 } }),
    ).toMatchObject({ reason: "contradicts-target" });
  });

  it("rejects a quote scoped to another board version", () => {
    const page = `Kakute H7\nIMU - MPU6000 (V1.3), ICM-42688-P (V1.5)${PADDING}`;
    expect(
      check("flight-controller", "gyro", "MPU6000", "IMU - MPU6000 (V1.3)", page, { brand: "Holybro", model: "Kakute H7", version: "V1.5" }),
    ).toMatchObject({ reason: "other-version" });
  });

  it("keeps a multi-product page to the target's section", () => {
    const page = [
      "SpeedyBee F405 V4 BLS 55A 30x30 FC&ESC Stack",
      "Product Name: SpeedyBee F405 V4 30x30 Flight Controller",
      "Power Input: 3S - 6S Lipo",
      "Product Name: SpeedyBee BLS 55A 30x30 4-in-1 ESC",
      "Continuous Current: 55A * 4",
      "Power Input: 3-6S LiPo",
    ].join("\n");
    const identity = { brand: "SpeedyBee", model: "BLS 55A ESC" };

    expect(check("esc", "inputCellMin", 3, "Power Input: 3S - 6S Lipo", page, identity)).toMatchObject({
      reason: "other-product-section",
    });
    expect(check("esc", "inputCellMin", 3, "Power Input: 3-6S LiPo", page, identity)).toEqual({ ok: true });
    expect(check("esc", "continuousCurrentA", 55, "Continuous Current: 55A * 4", page, identity)).toEqual({ ok: true });
  });

  it("resolves parallel specification sections by their heading", () => {
    const page = [
      "Example X5 Frame",
      "Freestyle Specifications",
      "Wheelbase: 236mm",
      "Race Specifications",
      "Wheelbase: 242mm",
    ].join("\n");
    const identity = { brand: "Example", model: "X5", configuration: "Race" };

    expect(check("frame", "wheelbaseMm", 236, "Wheelbase: 236mm", page, identity)).toMatchObject({ reason: "parallel-section" });
    expect(check("frame", "wheelbaseMm", 242, "Wheelbase: 242mm", page, identity)).toEqual({ ok: true });
  });

  it("rejects a value contradicted or left unresolved elsewhere on the page", () => {
    const page = [
      "TANK SOLO VTX",
      "Power: PIT/25/400/800/MAX mW",
      "1x Rush FPV Solo Tank 25-1000mW 5.8GHz VTX w/ Smart Audio - MMCX",
    ].join("\n");
    expect(
      check("video-transmitter", "outputPowerMw", 1000, "Rush FPV Solo Tank 25-1000mW 5.8GHz VTX", page, { brand: "RushFPV", model: "Tank Solo" }),
    ).toMatchObject({ reason: "page-conflict" });
  });

  it("ignores the parts of a line that are about another version when looking for conflicts", () => {
    const page = `Kakute H7\nMCU - STM32H743\nIMU - MPU6000 (V1.3), ICM-42688-P (V1.5)\nMCU: STM32H743${PADDING}`;
    expect(
      check("flight-controller", "mcu", "H743", "MCU: STM32H743", page, { brand: "Holybro", model: "Kakute H7", version: "V1.5" }),
    ).toEqual({ ok: true });
  });

  it("rejects a value quoted about another product of the page (kit sentence)", () => {
    const page = [
      "Walksnail Avatar HD Mini VTX V3 Module",
      "Walksnail Avatar HD Nano Kit V3 is suitable for more drones, with 3.1-13V voltage input and 500mw power output.",
      "Model: Avatar HD Mini VTX V3",
    ].join("\n");
    expect(
      check("video-transmitter", "outputPowerMw", 500, "500mw power output", page, { brand: "Walksnail", model: "Avatar HD Mini VTX V3" }),
    ).toMatchObject({ reason: "other-object" });
  });

  it("rejects a value read on an accessory in the box, keeps the target's own box line", () => {
    const page = [
      "TANK ULTIMATE MINI II VTX",
      "Power: PIT/25/200/500/800 mW",
      "Includes",
      "1 x Rush Tank Ultimate MINI2",
      "1 x MMCX Dipole Antenna",
    ].join("\n");
    const identity = { brand: "RushFPV", model: "Ultimate Mini II" };
    expect(check("video-transmitter", "connector", "mmcx", "1 x MMCX Dipole Antenna", page, identity)).toMatchObject({
      reason: "other-object",
    });

    const solo = ["MAX SOLO 5.8G VTX 2.5W", "Includes", "1x Rush FPV Max Solo 25-1000mW 5.8GHz VTX w/ Smart Audio - MMCX"].join("\n");
    expect(
      check("video-transmitter", "connector", "mmcx", "Smart Audio - MMCX", solo, { brand: "RushFPV", model: "Max Solo" }),
    ).toEqual({ ok: true });
  });

  it("does not take a spec line ending with 'x4' for box contents", () => {
    const page = ["Tekko32 F4 Metal 4in1 65A ESC (AM32)", "Specification:", "Continuous Current: 65A x4", "Burst Current: 75A x4"].join("\n");
    expect(
      check("esc", "continuousCurrentA", 65, "Continuous Current: 65A x4", page, { brand: "Holybro", model: "Tekko32 F4 Metal 65A" }),
    ).toEqual({ ok: true });
  });

  it("rejects a frame format the page contradicts elsewhere (XL10 V6 case)", () => {
    const page = [
      "iFlight Nazgul XL10 V6 10 inch Frame Kit",
      "Deadcat Design : Eliminates propeller obstruction in camera view for clean footage.",
      "The deadcat configuration of the frame eliminates propeller visibility in the camera view.",
      "Features",
      "Popular True-X configuration",
    ].join("\n");
    const identity = { brand: "iFlight", model: "XL10 V6" };

    expect(check("frame", "frameFormat", "true-x", "Popular True-X configuration", page, identity)).toMatchObject({
      reason: "page-conflict",
    });
    expect(check("frame", "frameFormat", "deadcat", "Deadcat Design", page, identity)).toMatchObject({
      reason: "page-conflict",
    });
  });

  it("does not treat the list of options of a switchable frame as a frame-format conflict", () => {
    const page = [
      "iFlight Nazgul Evoque F4X Frame Kit",
      "Geometry model: Squashed X/ Deadcat",
      "Featuring a Squashed X structure",
    ].join("\n");
    expect(
      check("frame", "frameFormat", "squashed-x", "Featuring a Squashed X structure", page, {
        brand: "iFlight",
        model: "Evoque F4X",
        configuration: "Squashed X",
      }),
    ).toEqual({ ok: true });
  });

  it("frequency range: a single frequency inside the stated band agrees, a title's point does not prove the band", () => {
    const page = `GEPRC Momoda2 4.9G Antenna\n4.9 GHz frequency for improved signal clarity\nCenter Frequency：5.1GHz\nBandwidth：4.9GHz~5.3GHz${PADDING}`;
    const identity = { brand: "GEPRC", model: "Momoda2" };
    expect(check("video-antenna", "frequencyRangeMhz", { minMhz: 4900, maxMhz: 5300 }, "Bandwidth：4.9GHz~5.3GHz", page, identity)).toEqual({ ok: true });
    expect(check("video-antenna", "frequencyRangeMhz", { minMhz: 4900, maxMhz: 4900 }, "GEPRC Momoda2 4.9G Antenna", page, identity)).toEqual({
      ok: false,
      reason: "page-conflict",
    });
  });
});

describe("pageValidity: writing of numbers and units in the target's name", () => {
  const page = (text: string) => doc(`${text}${PADDING}${PADDING}`);
  const core = { brand: "TrueRC", model: "Core 5.8GHz 85mm 90°" };

  it("reads 5.8 GHz / 5.8G / 5G8 / a bare 5.8 as 5.8GHz, 85 mm as 85mm, 90 degree as 90°", () => {
    for (const text of ["Antenne Core 5.8 GHz 85 mm 90 degree", "CORE 5G8 85mm 90 deg.", "Core 5.8 coudée 90° 85mm", "core 5.8g 85 mm 90-degree"]) {
      expect(pageValidity(page(text), core)).toBe(true);
    }
  });

  it("never takes a price or a bare integer for a number with a unit", () => {
    expect(pageValidity(page("Antenne Core 5.8 MMCX90 85mm\n16,90 €"), core)).toBe(false);
    expect(pageValidity(page("Antenne Core 5.8 85 90"), core)).toBe(false);
  });

  it("still requires connector writings that tell products apart", () => {
    expect(pageValidity(page("RushFPV Cherry Antenna MMCX-J Straight"), { brand: "RushFPV", model: "Cherry MMCX-JW" })).toBe(false);
    expect(pageValidity(page("RushFPV Cherry Antenna MMCX-JW LHCP"), { brand: "RushFPV", model: "Cherry MMCX-JW" })).toBe(true);
  });
});

