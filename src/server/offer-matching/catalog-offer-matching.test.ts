import { describe, expect, it } from "vitest";
import { scoreCatalogListing, withPriceCheck } from "./catalog-offer-matching";

const xing2 = { category: "motor", brand: "iFlight", model: "XING2 2207 1855KV" };
const velox = { category: "motor", brand: "T-Motor", model: "Velox V2207 V3 1750KV" };
const gensAce = { category: "battery", brand: "Gens Ace", model: "1300mAh 6S 75C" };
const roma = { category: "frame", brand: "DIATONE", model: "Roma F5 V2" };
const o4Pro = { category: "digital-vtx-system", brand: "DJI", model: "O4 Air Unit Pro" };
const stack = { category: "fc-esc-stack", brand: "SoloGood", model: "F405 55A Stack" };

describe("scoreCatalogListing", () => {
  it("attaches automatically a listing naming brand, family and every spec alone", () => {
    expect(scoreCatalogListing(xing2, "iFlight XING2 2207 1855KV 6S Brushless Motor for FPV")).toMatchObject({ score: 1, decision: "auto" });
    expect(scoreCatalogListing(velox, "T-MOTOR VELOX V2207 V3 1750KV FPV Motor")).toMatchObject({ decision: "auto" });
    expect(scoreCatalogListing(roma, "DIATONE Roma F5 V2 5inch FPV Frame Kit")).toMatchObject({ decision: "auto" });
    expect(scoreCatalogListing(gensAce, "Gens ACE 1300mAh 75C 22.2V Lipo Battery 6S XT60")).toMatchObject({ score: 1, decision: "auto" });
  });

  it("reads a family word written in pieces, never as the start of another one", () => {
    expect(scoreCatalogListing(xing2, "iFlight XING 2 2207 1855KV motor").details.missingFamilyWords).toEqual([]);
    expect(scoreCatalogListing({ category: "flight-controller", brand: "GEPRC", model: "GEP-F405-HD V2" }, "GEPRC GEP F405 HD V2 Flight Controller").details.missingFamilyWords).toEqual([]);
    expect(scoreCatalogListing({ category: "camera", brand: "Caddx", model: "Ratel 2" }, "Caddx Ratel2 1/1.8 Starlight").details.missingFamilyWords).toEqual([]);
    expect(scoreCatalogListing({ category: "camera", brand: "Caddx", model: "Ratel 2" }, "Caddx Ratel Pro").details.missingFamilyWords).toEqual(["ratel2"]);
  });

  it("discards another KV, capacity or amperage only, another brand, a complete drone", () => {
    expect(scoreCatalogListing(xing2, "iFlight XING2 2207 2755KV motor")).toMatchObject({ decision: "discarded", details: { rejection: "autre KV (2755)" } });
    expect(scoreCatalogListing(gensAce, "Gens ACE 1550mAh 6S 75C Lipo")).toMatchObject({ decision: "discarded" });
    expect(scoreCatalogListing(stack, "SoloGood F405 60A Stack")).toMatchObject({ decision: "discarded" });
    expect(scoreCatalogListing(xing2, "Emax ECOII 2207 1855KV")).toMatchObject({ decision: "discarded", details: { rejection: "marque absente du titre" } });
    expect(scoreCatalogListing(roma, "DIATONE Roma F5 V2 PNP O4 Pro")).toMatchObject({ decision: "discarded" });
  });

  it("asks for validation for a multi-variant listing, another edition or generation, or a lot", () => {
    const multi = scoreCatalogListing(xing2, "iFlight XING2 2207 1855KV/2755KV FPV Motor");
    expect(multi.decision).toBe("to-validate");
    expect(multi.details.specs.kv).toMatch(/multi-variantes/);
    expect(scoreCatalogListing(o4Pro, "DJI O4 Air Unit Lite")).toMatchObject({ details: { missingFamilyWords: ["pro"], otherEdition: ["lite"] } });
    expect(scoreCatalogListing(o4Pro, "DJI O4 Air Unit Lite").decision).not.toBe("auto");
    expect(scoreCatalogListing(roma, "DIATONE Roma F5 V3 Frame").decision).not.toBe("auto");
    expect(scoreCatalogListing(xing2, "4PCS iFlight XING2 2207 1855KV motor")).toMatchObject({ decision: "to-validate", details: { quantity: 4 } });
  });

  it("accepts a combo for a stack only, and never attaches a generic part automatically", () => {
    expect(scoreCatalogListing(stack, "SoloGood F405 55A FC ESC Stack Combo").decision).toBe("auto");
    expect(scoreCatalogListing(xing2, "iFlight XING2 2207 1855KV motor combo").decision).toBe("discarded");
    const buzzer = { category: "buzzer", brand: "Générique", model: "Buzzer 5V" };
    expect(scoreCatalogListing(buzzer, "5V Active Buzzer Alarm for FPV drone")).toMatchObject({ decision: "to-validate", details: { brand: "générique" } });
  });

  it("never attaches an accessory, another part sold with it, a drone kit or another frame size (real titles, 2026-10-08)", () => {
    expect(scoreCatalogListing(o4Pro, "FPV Drone Lens Filter DJI O4 Pro Air Unit Anti-loss Protector compatible with most filters").decision).not.toBe("auto");
    expect(scoreCatalogListing(o4Pro, "Flywoo O4 Lite Lens Coaxial Connector Cable PCB Adapter Replacement for DJI O4 Air Unit O4")).toMatchObject({ decision: "discarded" });
    expect(scoreCatalogListing(roma, "DIATONE ROMA F5 V2 DJI Arm/Motor Arm for Diatone Roma F5 / F5 DJI FPV Racing Car Spare Par")).toMatchObject({ decision: "discarded" });
    expect(scoreCatalogListing(roma, "DIATONE Roma F5 V2 5inch Frame Kit with 6mm Arm").decision).toBe("auto");
    expect(scoreCatalogListing(stack, "UniFly Mark 4 7inch FPV Drone Kit FLASHHOBBY A28071300KV Motor HQProp 7X4X3 Prop SoloGood F405 55A")).toMatchObject({ decision: "discarded" });
    const fc = { category: "flight-controller", brand: "GEPRC", model: "GEP-F405-HD V2" };
    expect(scoreCatalogListing(fc, "GEPRC TAKER F405 BLS 50A Stack 3-6S GEP-F405-HD v2 Flight Controller / GEP-BLS50A-4IN1 ESC")).toMatchObject({ decision: "to-validate", details: { otherPart: "stack" } });
    expect(scoreCatalogListing(fc, "GEPRC GEP-F405-HD V2 STM32F405 Flight Controller Type-C USB 3-6S LiPo 5-9V BEC 7.7g").decision).toBe("auto");
    const ratel = { category: "fpv-camera", brand: "Caddx", model: "Ratel 2" };
    expect(scoreCatalogListing(ratel, "CADDX Baby Ratel 2 FPV Camera 1200TVL 165° Wide Angle Starlight Camera")).toMatchObject({ decision: "to-validate", details: { otherEdition: ["baby"] } });
    expect(scoreCatalogListing(ratel, "Long Range 5.8Ghz 2W FPV Wireless Transmitter 2000MW and Caddx Ratel 2 V2 FPV Camera")).toMatchObject({ decision: "discarded" });
    const sourceOne = { category: "frame", brand: "TBS", model: "Source One V5", maxPropSizeInches: 5 };
    expect(scoreCatalogListing(sourceOne, "AeroPartsTBS SOURCE ONE V5 7 inch DC FPV Frame Kit For FPV Freestyle Racing Drone")).toMatchObject({ decision: "discarded", details: { rejection: "autre taille (7″ pour 5″)" } });
    expect(scoreCatalogListing(sourceOne, "(HKFPV) Black Sheep TBS SOURCE ONE V5 5 inch, cross machine, competitive rack FREESTYLE").decision).toBe("auto");
  });

  it("never attaches automatically a listing phrased 'for <brand>' or 'compatible with <brand>'", () => {
    expect(scoreCatalogListing(stack, "1pcs for SoloGood F405 55A Stack ICM42688P F405 Flight Controller BLHELI_S 55A 4in1 ESC").decision).toBe("to-validate");
    expect(scoreCatalogListing(o4Pro, "1PCS FPV Drone Video Transmitter Mount Hollowed-Out Design Bracket Compatible with DJI O4 Air Unit Pro").decision).toBe("discarded");
  });

  it("sends an automatic match far from the last known price to the reviewer", () => {
    const ratel = { category: "fpv-camera", brand: "Caddx", model: "Ratel 2" };
    const board = scoreCatalogListing(ratel, "2026 CADDX RATEL 2 - 2.1MM (RED) Development Tools Evaluation Boards");
    expect(board.decision).toBe("auto");
    expect(withPriceCheck(board, 155.39, 30.79)).toMatchObject({ decision: "to-validate", details: { priceCheck: expect.stringMatching(/×5\.05/) } });
    expect(withPriceCheck(board, 33.5, 30.79).decision).toBe("auto");
    expect(withPriceCheck(board, 33.5, null).decision).toBe("auto");
    const pending = scoreCatalogListing(xing2, "4PCS iFlight XING2 2207 1855KV motor");
    expect(withPriceCheck(pending, 300, 20)).toBe(pending);
  });
});
