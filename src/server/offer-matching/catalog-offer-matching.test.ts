import { describe, expect, it } from "vitest";
import { ACCESSORY_SCORE_CAP, scoreCatalogListing, withListingContext, withPriceCheck } from "./catalog-offer-matching";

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

  describe("after the Advanced API test (real titles, 2026-10-12)", () => {
    const gnb = { category: "battery", brand: "GNB", model: "1300mAh 6S 120C LiHV" };
    const bz251 = { category: "gps-module", brand: "BZGNSS", model: "BZ-251 M10 QMC5883L" };

    it("reads a list of values sharing one unit as variants, not as another value", () => {
      const multi = scoreCatalogListing(gnb, "1/2Set GNB 4S 6S 1100/1300/1500/1850mAh 15.2V 22.8V 120C With XT60 for FPV");
      expect(multi.details.specs.mah).toMatch(/parmi 1100\/1300\/1500\/1850mAh/);
      expect(multi.details.rejection).toBeUndefined();
      expect(scoreCatalogListing(xing2, "T-MOTOR XING2 2207 1750/1855/2550KV Brushless Motor").details.specs.kv).toMatch(/multi-variantes/);
      expect(scoreCatalogListing(stack, "SoloGood F405 45/55A Stack").details.specs.amps).toMatch(/multi-variantes/);
      // a list without the item's value is still another value
      expect(scoreCatalogListing(gnb, "GNB 6S 850/1100/1500mAh 120C HV Lipo")).toMatchObject({ decision: "discarded", details: { rejection: "autre mAh (850/1100/1500)" } });
      // values written apart were already read one by one
      expect(scoreCatalogListing(gnb, "GNB 1100mAh 2S 3S 4S 6S 60C/120C HV Lipo Battery")).toMatchObject({ decision: "discarded", details: { rejection: "autre mAh (1100)" } });
    });

    it("spells a family word through the explicit equivalence list only", () => {
      expect(scoreCatalogListing(bz251, "BZGNSS BZ-251 M10 GPS Module with QMC5883 Compass NMEA UBX 5V for FPV Drone F405 F722")).toMatchObject({ score: 1, details: { missingFamilyWords: [] } });
      expect(scoreCatalogListing(gnb, "GNB 1300mAh 6S 22.8V 120C HV Lipo Battery XT60").details.missingFamilyWords).toEqual([]);
      // no general one-letter tolerance
      const f722 = { category: "flight-controller", brand: "HGLRC", model: "Zeus F722" };
      expect(scoreCatalogListing(f722, "HGLRC Zeus F722S Flight Controller").details.missingFamilyWords).toEqual(["f722"]);
      expect(scoreCatalogListing(f722, "HGLRC Zeus F722S Flight Controller").decision).not.toBe("auto");
      const v3 = { category: "flight-controller", brand: "SpeedyBee", model: "F7 V3" };
      expect(scoreCatalogListing(v3, "SpeedyBee F7 V3S Flight Controller").details.missingFamilyWords).toEqual(["v3"]);
      expect(scoreCatalogListing(bz251, "BZGNSS BZ-251S M10 GPS QMC5883L").details.missingFamilyWords).toEqual(["bz-251"]);
      const rp1 = { category: "radio-receiver", brand: "RadioMaster", model: "RP1 V2 ELRS 2.4GHz Nano" };
      expect(scoreCatalogListing(rp1, "Radiomaster RP1 RP2 RP3 V2 FCC 2.4ghz ExpressLRS ELRS Nano Receiver T Antenna")).toMatchObject({ decision: "to-validate", details: { otherModel: ["rp2", "rp3"] } });
      expect(scoreCatalogListing(rp1, "RadioMaster RP1 V2 ExpressLRS 2.4GHz Nano Receiver ELRS").decision).toBe("auto");
      const m100 = { category: "gps-module", brand: "HGLRC", model: "M100 Pro" };
      expect(scoreCatalogListing(m100, "HGLRC M80 /M80-Pro /M100-mini /M100-Pro/M100-5883 GPS Compatible With GPS GLONASS BDS")).toMatchObject({ decision: "to-validate", details: { otherEdition: ["mini"] } });
      expect(scoreCatalogListing(m100, "HGLRC M100 PRO GPS Module B101 10th Gen Chip Built-in QMC5883L Compass").decision).toBe("auto");
      expect(scoreCatalogListing({ category: "motor", brand: "T-Motor", model: "Velox V2306 V3 1950KV" }, "T-Motor Velox V2207 /V2306 V3 1950KV Brushless Motor").details).toMatchObject({ otherModel: ["v2207"] });
      // a sibling named without a numbered code: last character only
      const superPSibling = { category: "radio-receiver", brand: "BETAFPV", model: "SuperP Diversity ELRS 2.4GHz 14CH" };
      expect(scoreCatalogListing(superPSibling, "BETAFPV SuperP 14CH SuperD ELRS 915MHz 2.4GHz Diversity Receiver  Suitable for RC Multirotor")).toMatchObject({ decision: "to-validate", details: { otherModel: ["superd"] } });
      const evoque = { category: "frame", brand: "iFlight", model: "Nazgul Evoque F5 V2 F5D" };
      expect(scoreCatalogListing(evoque, "IFlight Nazgul Evoque F5 V2 FPV Frame Kit 5inch F5D / F5X HD / Analog").details.otherModel).toEqual(["f5x"]);
      expect(scoreCatalogListing(evoque, "iFlight Nazgul Evoque F5 V2 F5D Frame Kit 5inch").decision).toBe("auto");
      // F722 in a "SpeedyBee F7 V3" title is not a sibling of F7
      expect(scoreCatalogListing({ category: "fc-esc-stack", brand: "SpeedyBee", model: "F7 V3 BL32 50A Stack" }, "SpeedyBee F7 V3 BL32 50A 30x30 Stack – F722 FC & BLHeli_32 ESC").decision).toBe("auto");
      const crsf = { category: "radio-receiver", brand: "TBS", model: "Crossfire Nano RX SE 915MHz" };
      expect(scoreCatalogListing(crsf, "5/10/20pcs FPV Drone 915MHz 2.4G T-type Antenna IPEX 1 78/120/220mm for TBS CROSSFIRE FRSKY R9m").decision).toBe("discarded");
      expect(scoreCatalogListing(crsf, "2PCS 78/120/220mm 915MHz 2.4G T-type Antenna IPEX 1 IPEX1 for FPV Drone TBS CROSSFIRE FRSKY R9mm R9MX ELRS Nano EP1 RX Receiver").score).toBeLessThanOrEqual(ACCESSORY_SCORE_CAP);
      expect(scoreCatalogListing(crsf, "TBS Crossfire Nano RX SE 915MHz Receiver with Immortal T Antenna").decision).toBe("auto");
      const superP = { category: "radio-receiver", brand: "BETAFPV", model: "SuperP Diversity ELRS 2.4GHz 14CH" };
      expect(scoreCatalogListing(superP, "BETAFPV SuperP 14CH PWM Diversity Receiver ELRS 2.4Ghz/915MHz with Dual Antenna Dual Receiver").decision).toBe("auto");
      const unify = { category: "video-transmitter", brand: "TBS", model: "Unify Pro32 Nano" };
      expect(scoreCatalogListing(unify, "TBS UNIFY PRO32 NANO 5G8 32-bit Image Transmission V1.1 Version 500mw+")).toMatchObject({ decision: "to-validate", details: { otherGeneration: ["v1.1"] } });
    });

    it("keeps accessories and other parts for a video system low, and drops those made 'for' it", () => {
      for (const title of [
        "DeepSpace SEEKER3 3 Inch Carbon FPV Frame Kit, 139mm Wheelbase, 3.5mm Arm, for DJI O4 Air Unit Pro",
        "Servo Gimbal for DJI O4 Pro O3 Air Unit, 2-Axis FPV Camera Mount for Fixed Wing",
        "GEPRC GEP-DS16 Frame Kit, Compatible with DarkStar 16 FPV Quadcopter, Supports DJI O4 Air Unit Pro",
      ]) expect(scoreCatalogListing(o4Pro, title), title).toMatchObject({ decision: "discarded" });
      // without "for <brand>": below the review threshold for a video system
      for (const title of [
        "Aluminum Camera Mount O4 Air Unit Pro For Bee25 & Master 3X,7075 CNC Black Anodized",
        "QWE-DJI O4 Air Unit Camera Canopy For Meteor65 Pro/Meteor75 Pro Quadcopters",
        "Dji o4 air unit Aocoda-RC 4 in 1 brushless ESC 40A BLHeli-S Bluejay 3-6S 30 hole spacing",
        "DJI O4 Air Unit Pro Antenna omnidirectional antenna with strong anti-interference capabili",
        "Hot-Lightweight Aluminum Heat Sink For DJI O4 Air Unit FPV Racing Drone Video Transmission",
      ]) expect(scoreCatalogListing(o4Pro, title), title).toMatchObject({ decision: "discarded" });
      // elsewhere: capped, still shown to the reviewer
      const mark5 = { category: "frame", brand: "GEPRC", model: "Mark5 O4 Pro" };
      const frame = scoreCatalogListing(mark5, "GEPRC GEP-MK5 O4 Pro Mark5 Frame 5Inch Drone RC FPV Quadcopter Helicopter Replacement Accessories");
      expect(frame).toMatchObject({ score: ACCESSORY_SCORE_CAP, decision: "to-validate" });
      // the unit itself, sold by a reseller "for DJI": high, for the reviewer
      expect(scoreCatalogListing(o4Pro, "For DJI O4 Air Unit Pro Digital HD Video Transmission System 4K 60fps Super-wide")).toMatchObject({ score: 1, decision: "to-validate" });
      expect(scoreCatalogListing(o4Pro, "DJI O4 Air Unit Pro Video Transmitter 4K 60fps 155° FOV").decision).toBe("auto");
    });
  });

describe("all-in-one flight controllers (real titles, 2026-10-13)", () => {
  const aio = { category: "flight-controller", brand: "JHEMCU", model: "GHF405AIO-HD" };

  it("reads the on-board ESC of an AIO as the item, not another part", () => {
    for (const title of [
      "JHEMCU GHF405AIO-HD 40A AIO Flight Controller F405 F4 Build-in OSD Blheli-S ESC 2-6S Lipo for RC FPV Toothpick Racing Drone",
      "JHEMCU GHF405AIO-HD 40A AIO Flight Controller F405 F4 Build-in OSD Blheli-S ESC 2-6S Lipo For RC FPV Toothpick Racing Drone",
      "JHEMCU New GHF405AIO-HD Betaflight F405 OSD Flight Controller With 40A ESC PWM Dshot600 2-6S for Toothpick RC FPV Racing Drone",
    ]) {
      const match = scoreCatalogListing(aio, title);
      expect(match.details.otherPart, title).toBeUndefined();
      expect(match, title).toMatchObject({ score: 1, decision: "auto" });
    }
  });

  it("still treats a stack as another part, for an AIO and for a separate FC", () => {
    expect(scoreCatalogListing(aio, "JHEMCU GHF405AIO-HD F405 FC 30x30 Stack with 50A 4in1 ESC")).toMatchObject({ score: ACCESSORY_SCORE_CAP, details: { otherPart: "stack" } });
    const fc = { category: "flight-controller", brand: "GEPRC", model: "GEP-F405-HD V2" };
    expect(scoreCatalogListing(fc, "GEPRC GEP-F405-HD V2 Flight Controller with 50A ESC")).toMatchObject({ score: ACCESSORY_SCORE_CAP, details: { otherPart: "esc" } });
  });
});

describe("transmitter power (real titles, 2026-10-13)", () => {
  const reaper = { category: "video-transmitter", brand: "Foxeer", model: "Reaper Extreme 2.5W" };

  it("reads output levels as one transmitter, and a power list as variants", () => {
    // levels of one transmitter, rated 2.5W
    expect(scoreCatalogListing(reaper, "RoRuSFOXEER Reaper Extreme 5.8G 2.5W 80CH FPV 4.9G~6G VTX 25mW 200mW 500mW 1.5W 2.5WAdjustable 2-8S 20X20mm")).toMatchObject({ details: { specs: { power: "seul" } } });
    expect(scoreCatalogListing(reaper, "Foxeer Reaper Extreme 2.5W 5.8G 72CH VTX Pitmode 25mW/200mW/500mW/1.5W/2.5W Adjustable")).toMatchObject({ decision: "auto", details: { specs: { power: "seul" } } });
    // two transmitters in one listing: the price may be the 1.8W one
    const multi = scoreCatalogListing(reaper, "FOXEER Reaper Extreme 5.8G 1.8W/2.5W 72CH FPV VTX 25mW 200mW 500mW Adjustable 2-8S 20X20mm for RC FPV Parts");
    expect(multi).toMatchObject({ decision: "to-validate", details: { specs: { power: "parmi 1800/2500mW (annonce multi-variantes)" } } });
    // another rated power only
    expect(scoreCatalogListing(reaper, "RoRuSFoxeer 5.8G Reaper Extreme 3W 72CH Anti-Interference Adjustable VTX With Mic")).toMatchObject({ decision: "discarded", details: { rejection: "autre mW (3000)" } });
  });

  it("leaves a transmitter whose model names no power as before", () => {
    const tx800 = { category: "video-transmitter", brand: "SpeedyBee", model: "TX800" };
    expect(scoreCatalogListing(tx800, "SpeedyBee TX800 5.8GHz VTX PIT/25mW/200mW/400mW/800mW FPV Transmitter").details.specs).toEqual({});
  });
});

describe("withListingContext (shops and categories of the listings, 2026-10-13)", () => {
  const sourceOne = { category: "frame", brand: "TBS", model: "Source One V5", maxPropSizeInches: 5 };
  const exact = scoreCatalogListing(sourceOne, "(HKFPV) Black Sheep TBS SOURCE ONE V5 5 inch, cross machine, competitive rack FREESTYLE");

  it("keeps a listing under an incoherent category for the reviewer", () => {
    expect(exact.decision).toBe("auto");
    expect(withListingContext(exact, { shopName: "3D-Accessories Store", categoryId: "1537", categoryName: "Measurement & Analysis Instruments" }, "TBS"))
      .toMatchObject({ decision: "to-validate", details: { listingCheck: "catégorie d'annonce incohérente (Measurement & Analysis Instruments)" } });
  });

  it("keeps a shop of another trade for the reviewer, never an FPV or unnamed shop", () => {
    expect(withListingContext(exact, { shopName: "Doiou Golf Store", categoryId: "200001385" }, "TBS")).toMatchObject({ decision: "to-validate", details: { listingCheck: "boutique sans rapport avec le FPV (Doiou Golf Store)" } });
    expect(withListingContext(exact, { shopName: "Goodhome RC Store Store", categoryId: "200001385" }, "TBS").decision).toBe("auto");
    expect(withListingContext(exact, { shopName: "Shop1105219637 Store", categoryId: "200001385" }, "TBS").decision).toBe("auto");
    expect(withListingContext(exact, {}, "TBS").decision).toBe("auto");
  });

  it("marks a shop named after the brand, without changing the score or the decision", () => {
    const diatone = { category: "frame", brand: "DIATONE", model: "Roma F5 V2" };
    const match = scoreCatalogListing(diatone, "DIATONE Roma F5 V2 5inch FPV Frame Kit");
    const withShop = withListingContext(match, { shopName: "DIATONE Official Store", shopId: "1102", categoryId: "200001385" }, "DIATONE");
    expect(withShop).toMatchObject({ score: match.score, decision: "auto", details: { shop: { name: "DIATONE Official Store", id: "1102", brandStore: true } } });
    expect(withListingContext(match, { shopName: "Teranty Official Store", categoryId: "200001385" }, "DIATONE").details).not.toHaveProperty("shop.brandStore");
  });

  it("never turns a discarded or reviewed match into an automatic one", () => {
    const discarded = scoreCatalogListing(sourceOne, "TBS SOURCE ONE V5 7 inch Frame");
    expect(withListingContext(discarded, { shopName: "TBS Official Store", categoryId: "200001385" }, "TBS")).toBe(discarded);
    const lot = scoreCatalogListing(sourceOne, "4PCS TBS Source One V5 frame");
    expect(withListingContext(lot, { shopName: "TBS Store", categoryId: "200001385" }, "TBS").decision).toBe("to-validate");
  });
});
});
