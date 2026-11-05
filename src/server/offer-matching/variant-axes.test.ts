import { describe, expect, it } from "vitest";
import type { AliExpressSkuVariant } from "../aliexpress/aliexpress-sku";
import { judgeVariantForItem, judgeVariantForOffer, pickItemVariant, type VariantItem } from "./variant-axes";

// Real variant labels (SKU API, 2026-11-05) against catalog items.
const cherryMmcx: VariantItem = {
  category: "video-antenna",
  brand: "RushFPV",
  model: "Cherry II MMCX",
  specifications: { connector_type: "MMCX", polarization: "LHCP/RHCP", antenna_length_mm: 85 },
};
const cherryUfl: VariantItem = { ...cherryMmcx, model: "Cherry II U.FL", specifications: { connector_type: "U.FL", polarization: "LHCP/RHCP", antenna_length_mm: 82 } };
const cherryYType: VariantItem = { ...cherryMmcx, model: "Cherry2 Y-Type 5.8G MMCX LHCP", specifications: { connector_type: "MMCX", polarization: "LHCP" } };
const mambaSmaRhcp: VariantItem = { category: "video-antenna", brand: "Diatone", model: "Mamba Ultras 5.8G SMA RHCP", specifications: { connector_type: "SMA", polarization: "RHCP" } };
const xing2: VariantItem = { category: "motor", brand: "iFlight", model: "XING2 2207 1855KV", specifications: { kv: 1855, stator_width_mm: 22, stator_height_mm: 7 } };
const receiver: VariantItem = { category: "radio-receiver", brand: "iFlight", model: "ELRS 2.4GHz 500mW Receiver", specifications: { frequency_band: "2.4GHz" } };
const ecoII: VariantItem = { category: "motor", brand: "Emax", model: "ECO II 2306 2400KV", specifications: { kv: 2400, stator_width_mm: 23, stator_height_mm: 6 } };

const verdict = (item: VariantItem, label: string) => judgeVariantForItem(item, label).verdict;

describe("variante ↔ fiche", () => {
  it("Cherry II : l'accessoire, les coudées, les Y et les Stubby ne sont pas la fiche", () => {
    expect(judgeVariantForItem(cherryMmcx, "2 pcs anti-slip")).toEqual({ verdict: "excluded", reasons: ["accessoire (« anti-slip »)"] });
    expect(verdict(cherryMmcx, "MMCX Angle RHCP83")).toBe("excluded");
    expect(verdict(cherryMmcx, "MMCX Angle LHCP Y")).toBe("excluded");
    expect(verdict(cherryUfl, "UFL LHCP Y87")).toBe("excluded");
    expect(verdict(cherryMmcx, "Stubby Black RHCP")).toBe("excluded");
    expect(verdict(cherryMmcx, "RHCP MMCX-Angle 83mm")).toBe("excluded");
  });

  it("Cherry II : le bon connecteur et la bonne longueur, les deux polarisations", () => {
    expect(verdict(cherryMmcx, "MMCX RHCP85mm")).toBe("match");
    expect(verdict(cherryMmcx, "LHCP MMCX 85mm")).toBe("match");
    expect(verdict(cherryUfl, "UFL LHCP82mm")).toBe("match");
    expect(verdict(cherryUfl, "RHCP cherry2 ipex")).toBe("match");
    expect(judgeVariantForItem(cherryMmcx, "SMA 123mm LHCP")).toEqual({ verdict: "other", reasons: ["connecteur sma ≠ mmcx", "longueur 123 ≠ 85"] });
    expect(verdict(cherryMmcx, "UFL RHCP")).toBe("other");
  });

  it("mots collés et coudées écrites autrement", () => {
    const lollipopMmcx: VariantItem = { category: "video-antenna", brand: "Foxeer", model: "Lollipop 4 Plus MMCX RHCP", specifications: { connector_type: "MMCX", polarization: "RHCP" } };
    expect(verdict(lollipopMmcx, "RHCP AngleMMCX")).toBe("excluded");
    expect(verdict(lollipopMmcx, "RHCP  MMCX90")).toBe("excluded");
    expect(verdict(lollipopMmcx, "RHCP RPSMA")).toBe("other");
    const axii: VariantItem = { category: "video-antenna", brand: "Lumenier", model: "AXII 2 5.8GHz RHCP MMCX", specifications: { connector_type: "MMCX", polarization: "RHCP" } };
    expect(verdict(axii, "Straight Angle")).toBe("match");
    expect(verdict(axii, "Right Angle")).toBe("excluded");
  });

  it("un Y est la fiche quand son nom le dit", () => {
    expect(verdict(cherryYType, "MMCX Angle LHCP Y")).toBe("excluded"); // coudée
    expect(verdict(cherryYType, "LHCP Y-MMCX 75")).toBe("match");
    expect(verdict(cherryYType, "RHCP Y-MMCX 75")).toBe("other");
  });

  it("Mamba Ultras : aucune variante SMA RHCP dans l'annonce", () => {
    expect(verdict(mambaSmaRhcp, "SMA LHCP Black")).toBe("other");
    expect(verdict(mambaSmaRhcp, "UFL RHCP White")).toBe("other");
  });

  it("moteurs : KV et stator", () => {
    expect(verdict(xing2, "2207 1855KV")).toBe("match");
    expect(judgeVariantForItem(xing2, "2306 1755KV")).toEqual({ verdict: "other", reasons: ["KV 1755 ≠ 1855", "stator 2306 ≠ 2207"] });
    expect(verdict(ecoII, "4pcs 2400KV")).toBe("match");
    expect(verdict(ecoII, "4pcs 1900KV")).toBe("other");
  });

  it("récepteur : la bande, et une variante sans axe lisible n'est jamais contre", () => {
    expect(verdict(receiver, "2.4G RX 70mm Antenna")).toBe("match");
    expect(verdict(receiver, "900MHzRX 220mmAntenn")).toBe("other");
    expect(verdict(receiver, "Black")).toBe("match");
  });

  it("une couleur de lot d'hélices n'exclut pas : « Yellow » n'est pas un Y", () => {
    const props: VariantItem = { category: "propeller", brand: "Gemfan", model: "Hurricane 51433", specifications: { diameter_inches: 5.1 } };
    expect(verdict(props, "4 pairs Yellow")).toBe("match");
    expect(verdict(props, "10Pairs Galaxy")).toBe("match");
  });
});

const variant = (label: string, salePrice: string): AliExpressSkuVariant => ({
  skuId: String(label.length) + salePrice.replace(".", ""),
  properties: { Color: label },
  label,
  salePrice,
  originalPrice: null,
  currency: "EUR",
  taxRate: "0.200000",
  imageUrl: null,
});

describe("variante à proposer", () => {
  it("Cherry II MMCX : la moins chère des variantes de la fiche, jamais l'accessoire", () => {
    const variants = [variant("2 pcs anti-slip", "7.29"), variant("MMCX Angle RHCP83", "22.79"), variant("MMCX LHCP85mm", "22.79"), variant("SMA 123mm LHCP", "20.59")];
    expect(pickItemVariant(cherryMmcx, variants, null)?.label).toBe("MMCX LHCP85mm");
    expect(pickItemVariant(cherryMmcx, [variant("2 pcs anti-slip", "7.29")], null)).toBeNull();
  });

  it("le lot : celui de l'offre pour hélices et moteurs, une unité ailleurs", () => {
    expect(judgeVariantForOffer(ecoII, "4pcs 2400KV", 4).verdict).toBe("match");
    expect(judgeVariantForOffer(ecoII, "4pcs 2400KV", 1).verdict).toBe("other");
    expect(judgeVariantForOffer(ecoII, "4pcs 2400KV", null).verdict).toBe("match");
    expect(judgeVariantForOffer(cherryMmcx, "2PCS LHCP MMCX 85mm", null)).toEqual({ verdict: "other", reasons: ["lot de 2 ≠ 1"] });
  });

  it("coudé écrit « elbow », éditions Micro et Double", () => {
    const axii: VariantItem = { category: "video-antenna", brand: "Lumenier", model: "AXII 2 5.8GHz RHCP MMCX", specifications: { connector_type: "MMCX", polarization: "RHCP" } };
    expect(verdict(axii, "RHCP elbow")).toBe("excluded");
    expect(verdict(axii, "RHCP straight head")).toBe("match");
    expect(verdict(axii, "Micro AXII 2 RHCP")).toBe("excluded");
    expect(verdict(axii, "Double RHCP")).toBe("excluded");
  });
});

describe("stacks et générations", () => {
  const taker: VariantItem = { category: "fc-esc-stack", brand: "GEPRC", model: "Taker F405 BLS 50A Stack", specifications: {} };
  const speedybee: VariantItem = { category: "fc-esc-stack", brand: "SpeedyBee", model: "F405 V4 BLS 55A Stack", specifications: {} };

  it("une FC ou un ESC seul n'est pas la stack", () => {
    expect(verdict(taker, "GEP-F405-HD V2 Only")).toBe("excluded");
    expect(verdict(taker, "BLS 50A Only")).toBe("excluded");
    expect(verdict(speedybee, "FPV SB-BLS-55A")).toBe("excluded");
    expect(verdict({ ...taker, model: "Blitz F7 Stack E55" }, "F7 Flight Controller")).toBe("excluded");
    expect(verdict(speedybee, "FC and ESC")).toBe("match");
    expect(verdict(speedybee, "Standard Version")).toBe("match");
  });

  it("une autre génération écrite n'est pas la fiche", () => {
    expect(judgeVariantForItem(speedybee, "F405 V5 55A Stack")).toEqual({ verdict: "other", reasons: ["génération 5 ≠ 4"] });
    expect(verdict(speedybee, "F405 V4 55A Stack")).toBe("match");
    expect(verdict(cherryMmcx, "22.2V 2Pcs")).toBe("match");
  });
});
