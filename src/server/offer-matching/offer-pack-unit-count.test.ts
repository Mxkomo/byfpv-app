import { describe, expect, it } from "vitest";
import { parseOfferPackUnitCount } from "./offer-pack-unit-count";

describe("parseOfferPackUnitCount", () => {
  it("lit les paires d'hélices (titres réels du catalogue)", () => {
    expect(
      parseOfferPackUnitCount(
        "propeller",
        "2 paires (2CW+2CCW) d'hélices Gemfan Hurricane 51466 MCK V2 à 3 pales en PC pour drones FPV Freestyle 5 pouces, pièces DIY",
      ),
    ).toBe(4);
    expect(
      parseOfferPackUnitCount("propeller", "2 paires d'hélices HQPROP Ethix S3, accessoires FPV pastèque de 5 pouces"),
    ).toBe(4);
    expect(
      parseOfferPackUnitCount(
        "propeller",
        "(10CW + 10CCW) 10 paires DALPROP CYCLONE T5045C Pro 5045 5X4.5X3 hélice PC à 3 pales",
      ),
    ).toBe(20);
    expect(
      parseOfferPackUnitCount(
        "propeller",
        "12 paires/24 pièces DALPROP SpitFire T5147.5 5147 sans lavage PopO FPV hélice CW CCW",
      ),
    ).toBe(24);
  });

  it("lit les pièces en anglais", () => {
    expect(parseOfferPackUnitCount("motor", "T-Motor Velox V2207 V3 1750KV 4PCS")).toBe(4);
    expect(parseOfferPackUnitCount("propeller", "HQProp Ethix S5 2 pairs")).toBe(4);
    expect(parseOfferPackUnitCount("motor", "4 x motors XING2 2207 1855KV")).toBe(4);
  });

  it("ne devine jamais : titre muet, contenu de lot non précisé, lots multiples", () => {
    expect(
      parseOfferPackUnitCount(
        "propeller",
        "Ensemble d'hélices HQprop Ethix S5 5'' FPV - Hélices en polycarbonate à 3 pales",
      ),
    ).toBeNull();
    expect(
      parseOfferPackUnitCount(
        "propeller",
        "5 packs d'hélices vertes originales Azure Power SFP 5150, hélices puissantes et rapides de 5 pouces",
      ),
    ).toBeNull();
    expect(parseOfferPackUnitCount("propeller", "Gemfan 51466 2 paires / 5 paires / 10 paires")).toBeNull();
    expect(
      parseOfferPackUnitCount(
        "motor",
        "Moteur Brushless T-Motor New Velox V2207 / V2306 V3 1750KV 1950KV 2050KV 6S / 2550KV 4S pour Drones FPV",
      ),
    ).toBeNull();
    expect(parseOfferPackUnitCount("propeller", null)).toBeNull();
  });

  it("ne lit les KV, pouces, cellules ou dimensions comme une quantité", () => {
    expect(parseOfferPackUnitCount("motor", "Axisflying AE2207 V2 1960KV 4~6S Lipo 2207, axe de 5 mm, hélice de 5 pouces")).toBeNull();
  });

  it("ignore les catégories achetées à l'unité", () => {
    expect(parseOfferPackUnitCount("frame", "2PCS Frame Mark5")).toBeNull();
    expect(parseOfferPackUnitCount("battery", "2 pièces 6S 1300mAh")).toBeNull();
  });
});
