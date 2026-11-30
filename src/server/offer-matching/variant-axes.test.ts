import { describe, expect, it } from "vitest";
import type { AliExpressSkuVariant } from "../aliexpress/aliexpress-sku";
import { judgeVariantForItem, judgeVariantForOffer, otherTitleEditions, pickItemVariant, type VariantItem } from "./variant-axes";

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

  it("DJI O4 Air Unit Pro : la variante « O4 Air Unit » à côté de « O4 Air Unit Pro » est l'autre édition (2026-11-17)", () => {
    const o4Pro: VariantItem = { category: "digital-vtx-system", brand: "DJI", model: "O4 Air Unit Pro", specifications: {} };
    const o4: VariantItem = { ...o4Pro, model: "O4 Air Unit" };
    const variants = [variant("O4 Air Unit", "174.39"), variant("O4 Air Unit Pro", "363.39")];
    expect(pickItemVariant(o4Pro, variants, null)?.label).toBe("O4 Air Unit Pro");
    expect(pickItemVariant(o4, variants, null)?.label).toBe("O4 Air Unit");
    // Alone on its listing, a variant that names no edition stays the item's.
    expect(pickItemVariant(o4Pro, [variant("Standard", "363.39")], null)?.label).toBe("Standard");
  });

  it("le lot : celui de l'offre pour hélices et moteurs, une unité ailleurs", () => {
    expect(judgeVariantForOffer(ecoII, "4pcs 2400KV", 4).verdict).toBe("match");
    expect(judgeVariantForOffer(ecoII, "4pcs 2400KV", 1).verdict).toBe("other");
    expect(judgeVariantForOffer(ecoII, "4pcs 2400KV", null).verdict).toBe("match");
    expect(judgeVariantForOffer(cherryMmcx, "2PCS LHCP MMCX 85mm", null)).toEqual({ verdict: "other", reasons: ["lot de 2 ≠ 1"] });
  });

  it("un adaptateur d'un connecteur à l'autre n'est pas l'antenne", () => {
    const lollipop: VariantItem = { category: "video-antenna", brand: "Foxeer", model: "Lollipop 4 V4 MMCX", specifications: { connector_type: "MMCX", polarization: "RHCP" } };
    expect(verdict(lollipop, "1pcs MMCX to RPSMA")).toBe("excluded");
    expect(verdict(lollipop, "2pcs rpsma Adpater")).toBe("excluded");
    expect(verdict(lollipop, "1pcs Black MMCX S V4")).toBe("match");
    // Foxeer: A = angled, S = straight
    expect(verdict(lollipop, "V4 Black MMCX-A 59mm")).toBe("excluded");
    expect(verdict(lollipop, "1pcs Black MMCX A V4")).toBe("excluded");
    expect(verdict(lollipop, "V4 Black MMCX-S 59mm")).toBe("match");
    const variants = [variant("1pcs MMCX to RPSMA", "6.89"), variant("1pcs Black MMCX S V4", "13.59"), variant("2pcs MMCX Long 15cm", "19.99")];
    expect(pickItemVariant(lollipop, variants, null)?.label).toBe("1pcs Black MMCX S V4");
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
    // SpeedyBee F7 V3 listings, 2026-11-05
    expect(verdict({ ...speedybee, model: "F7 V3 BL32 50A Stack" }, "Singleflight control")).toBe("excluded");
  });

  it("dans une annonce de stack à plusieurs variantes, seule celle qui dit FC + ESC est la stack", () => {
    const f7: VariantItem = { ...speedybee, model: "F7 V3 BL32 50A Stack" };
    const parts = [variant("Speedybee 50A ESC", "126.99"), variant("Speedybee F7 V3", "88.99"), variant("Speedybee Stack V3", "201.39")];
    expect(pickItemVariant(f7, parts, null)?.label).toBe("Speedybee Stack V3");
    expect(pickItemVariant(f7, [variant("Option 1", "137.39"), variant("Option 2", "70.39")], null)).toBeNull();
    expect(pickItemVariant(f7, [variant("Category 1", "83.99")], null)?.label).toBe("Category 1");
  });

  it("une autre génération écrite n'est pas la fiche", () => {
    expect(judgeVariantForItem(speedybee, "F405 V5 55A Stack")).toEqual({ verdict: "other", reasons: ["génération 5 ≠ 4"] });
    expect(verdict(speedybee, "F405 V4 55A Stack")).toBe("match");
    expect(verdict(cherryMmcx, "22.2V 2Pcs")).toBe("match");
  });
});

describe("titres d'annonce", () => {
  const axii: VariantItem = { category: "video-antenna", brand: "Lumenier", model: "AXII 2 5.8GHz RHCP MMCX", specifications: { connector_type: "MMCX", polarization: "RHCP" } };
  const lollipop: VariantItem = { category: "video-antenna", brand: "Foxeer", model: "Lollipop 4 V4 MMCX", specifications: { connector_type: "MMCX" } };
  const stubby: VariantItem = { category: "video-antenna", brand: "RushFPV", model: "Cherry Stubby 5.8GHz LHCP SMA", specifications: { connector_type: "SMA" } };

  it("un titre qui n'écrit qu'une autre génération", () => {
    const f405: VariantItem = { category: "fc-esc-stack", brand: "SpeedyBee", model: "F405 V4 BLS 55A Stack", specifications: {} };
    expect(otherTitleEditions(f405, "VoidFlySpeedyBee F405 V5 OX32 55A Stack Standard/Pro Version3-6s 4in1 FC And ESC")).toEqual(["V5"]);
    expect(otherTitleEditions(f405, "For Speedybee F405 V4 Stack BLS 55A 4-in-1 ESC&FC")).toEqual([]);
    const lollipop: VariantItem = { category: "video-antenna", brand: "Foxeer", model: "Lollipop 4 V4 MMCX", specifications: {} };
    expect(otherTitleEditions(lollipop, "Foxeer Lollipop 3 V3 Antenna 5.8G 2.3Dbi Lollipop 4 V4 Antenna 2.6Dbi RHCP")).toEqual([]);
  });

  it("une édition écrite à côté du nom de famille", () => {
    expect(otherTitleEditions(axii, "Lumenier Double AXII 2 Long Range 5.8GHz FPV Antenna RHCP LHCP Patch SMA")).toEqual(["Double"]);
    expect(otherTitleEditions(axii, "Lumenier Micro AXII 2 UFL 5.8GHz (RHCP)")).toEqual(["Micro"]);
    expect(otherTitleEditions(axii, "Lumenier AXII 2 Stubby 5.8GHz 2.2dBi Gain FPV Antenna RHCP")).toEqual(["Stubby"]);
    expect(otherTitleEditions(lollipop, "RoRuS2pcs FOXEER Micro Lollipop V4 High Gain Antenna")).toEqual(["Micro"]);
    expect(otherTitleEditions(axii, "Lumenier AXII 2 Long Range 5.8GHz 2.2dBi Gain FPV Antenna RHCP")).toEqual([]);
  });

  it("jamais un mot de taille seul, ni l'édition de la fiche elle-même", () => {
    const ratel: VariantItem = { category: "fpv-camera", brand: "Caddx", model: "Ratel 2", specifications: {} };
    expect(otherTitleEditions(ratel, "Caddx Ratel 2 Micro Starlight 1200TVL Low Latency FPV Camera")).toEqual([]);
    expect(otherTitleEditions({ ...ratel, brand: "TBS", model: "Unify Pro32 Nano" }, "TBS Unify Pro32 Nano 5G8 Micro VTX")).toEqual([]);
    expect(otherTitleEditions(stubby, "RUSHFPV Cherry Stubby 5.8G LHCP SMA")).toEqual([]);
    const m10: VariantItem = { category: "gps-module", brand: "TBS", model: "M10 GPS", specifications: {} };
    expect(otherTitleEditions(m10, "TBS M10 GPS GLONASS 18Hz Fast Lock Mini GPS for FPV Racing Drones")).toEqual([]);
  });

  it("« right hand » est une polarisation", () => {
    const cherryLhcp: VariantItem = { category: "video-antenna", brand: "RushFPV", model: "Cherry RP-SMA LHCP", specifications: { connector_type: "RP-SMA", polarization: "LHCP" } };
    expect(judgeVariantForItem(cherryLhcp, "right hand")).toEqual({ verdict: "other", reasons: ["polarisation rhcp ≠ lhcp"] });
    expect(verdict(cherryLhcp, "left-handed")).toBe("match");
  });
});

describe("une variante qui nomme une autre pièce ou un accessoire n'est jamais la fiche (audit des prix, 2026-11-18)", () => {
  const manta: VariantItem = { category: "frame", brand: "Axisflying", model: "Manta 5 SE V2 Squashed X", specifications: {} };
  const ratel: VariantItem = { category: "fpv-camera", brand: "Caddx", model: "Ratel 2", specifications: {} };
  const rp1: VariantItem = { category: "radio-receiver", brand: "RadioMaster", model: "RP1 V2 ELRS 2.4GHz Nano", specifications: { frequency_band: "2.4GHz" } };
  const tx800: VariantItem = { category: "video-transmitter", brand: "SpeedyBee", model: "TX800", specifications: {} };
  const f7Stack: VariantItem = { category: "fc-esc-stack", brand: "SpeedyBee", model: "F7 V3 BL32 50A Stack", specifications: {} };
  const verdict = (item: VariantItem, label: string) => judgeVariantForItem(item, label).verdict;

  it("entretoise, patin, support, vis, câble : accessoires", () => {
    expect(verdict(manta, "Camera Spacer")).toBe("excluded");
    expect(verdict(manta, "Anti-Slip Pad")).toBe("excluded");
    expect(verdict(manta, "SE V2 O4 Screw Kit")).toBe("excluded");
    expect(verdict(ratel, "Camera Mount")).toBe("excluded");
    expect(verdict(ratel, "Camera Bracket Support")).toBe("excluded");
    expect(verdict(tx800, "MMCX to SMA Cable")).toBe("excluded");
    expect(verdict(manta, "SE V2 Frame")).toBe("match");
  });

  it("l'objectif seul n'est pas la caméra ; une focale écrite reste un choix de la caméra", () => {
    expect(verdict(ratel, "Single Ratel Lens")).toBe("excluded");
    expect(verdict(ratel, "Spare Lens")).toBe("excluded");
    expect(verdict(ratel, "2.1mm Lens")).toBe("match");
    expect(verdict(ratel, "Ratel 2 Black")).toBe("match");
  });

  it("une autre bande que celle du récepteur : ELRS 530 MHz, 915 MHz, 868 MHz ne sont pas un 2.4 GHz", () => {
    expect(verdict(rp1, "ELRS 530Mhz RX")).toBe("other");
    expect(verdict(rp1, "ELRS 433Mhz RX")).toBe("other");
    expect(verdict(rp1, "ELRS 915Mhz RX")).toBe("other");
    expect(verdict(rp1, "ELRS 868Mhz RX")).toBe("other");
    expect(verdict(rp1, "ELRS 2.4G RX")).toBe("match");
    expect(verdict(rp1, "2400MHz")).toBe("match");
  });

  it("l'antenne seule n'est pas le VTX ; « VTX + antenna » l'est", () => {
    expect(verdict(tx800, "Antenna")).toBe("excluded");
    expect(verdict(tx800, "RHCP Antenna")).toBe("excluded");
    expect(verdict(tx800, "TX800 With Antenna")).toBe("match");
    expect(verdict(tx800, "VTX + Antenna")).toBe("match");
  });

  it("une stack : FC seul ou ESC seul n'est pas la stack", () => {
    expect(verdict(f7Stack, "FC only")).toBe("excluded");
    expect(verdict(f7Stack, "ESC only")).toBe("excluded");
    expect(verdict(f7Stack, "Speedybee 50A ESC")).toBe("excluded");
    expect(verdict(f7Stack, "F7 FC alone")).toBe("excluded");
    expect(verdict(f7Stack, "Speedybee Stack V3")).toBe("match");
  });

  it("pickItemVariant : la variante la moins chère de l'annonce Manta est l'entretoise, jamais retenue", () => {
    // The listing 1005007661182924 as the SKU API served it on 2026-11-18.
    const variants = [
      ["SE V2 Frame", "59.69"], ["Camera Spacer", "7.29"], ["Anti-Slip Pad", "7.29"], ["SE V2 O4 Screw Kit", "7.29"], ["O3 Screw Kit", "7.99"],
      ["Printed Component", "8.69"], ["Injection Moulded", "12.49"], ["Front Lip", "7.29"], ["Aluminum parts", "13.69"], ["analog O4 LITE Screw", "9.49"],
      ["SE V2 Power System", "222.99"], ["Top Plate", "13.69"], ["SE V2 Arm", "8.49"], ["Bottom Plate", "12.49"], ["Middle Plate", "12.19"],
    ].map(([label, price]) => variant(label!, price!));
    expect(pickItemVariant(manta, variants, null)?.label).toBe("SE V2 Frame");
  });
});

describe("Cherry Stubby : « hole » est un RP-SMA, « pin » / « Inner Needle » un SMA (2026-11-18)", () => {
  const stubbySma: VariantItem = { category: "video-antenna", brand: "RushFPV", model: "Cherry Stubby 5.8GHz LHCP SMA", specifications: { connector_type: "SMA", polarization: "LHCP" } };
  it("la variante « hole » n'est pas la fiche SMA ; « pin » et « Inner Needle » le sont", () => {
    expect(judgeVariantForItem(stubbySma, "Stubby-LHCP hole W").verdict).toBe("other");
    expect(judgeVariantForItem(stubbySma, "Stubby-LHCP hole B").verdict).toBe("other");
    expect(judgeVariantForItem(stubbySma, "Stubby-LHCP pin").verdict).toBe("match");
    expect(judgeVariantForItem(stubbySma, "LHCP(Inner Needle)").verdict).toBe("match");
    expect(judgeVariantForItem(stubbySma, "Stubby-RHCP pin").verdict).toBe("other");
  });
});

describe("une antenne patch ou un lot diversity n'est pas l'omni de la fiche (2026-11-30)", () => {
  const axiiMmcx: VariantItem = { category: "video-antenna", brand: "Lumenier", model: "AXII 2 5.8GHz RHCP MMCX", specifications: { connector_type: "MMCX", polarization: "RHCP" } };
  it("« Patch Antenna », « Long Diversity RHCP » : exclues", () => {
    expect(judgeVariantForItem(axiiMmcx, "Patch Antenna").verdict).toBe("excluded");
    expect(judgeVariantForItem(axiiMmcx, "Long Diversity RHCP").verdict).toBe("excluded");
    expect(judgeVariantForItem(axiiMmcx, "RHCP MMCX").verdict).toBe("match");
  });
});

describe("une stack AIO est une seule carte : « 40A » y nomme le courant de son ESC (2026-11-30)", () => {
  const ghf: VariantItem = { category: "fc-esc-stack", brand: "JHEMCU", model: "GHF405AIO-HD", specifications: {} };
  const f7Stack: VariantItem = { category: "fc-esc-stack", brand: "SpeedyBee", model: "F7 V3 BL32 50A Stack", specifications: {} };
  it("les variantes des annonces GHF405AIO-HD sont la fiche", () => {
    for (const label of ["GHF405AIO-HD 40A", "1PC F405 40A AIO", "F405AIO-HD 40A", "GHF405AIO", "GHF405AI0-HD"]) {
      expect(judgeVariantForItem(ghf, label).verdict).toBe("match");
    }
  });
  it("une stack à deux cartes refuse toujours l'ESC seul", () => {
    expect(judgeVariantForItem(f7Stack, "Speedybee 50A ESC").verdict).toBe("excluded");
  });
});

describe("le KV écrit avant le nombre (« KV1750 ») compte comme « 1750KV » (2026-11-30)", () => {
  const velox: VariantItem = { category: "motor", brand: "T-Motor", model: "Velox V2207 V2 1750KV", specifications: { kv: 1750 } };
  it("« 1PCS KV2550 Blue » n'est pas un 1750KV ; « 1PCS KV1750 Green » l'est", () => {
    expect(judgeVariantForItem(velox, "1PCS KV2550 Blue").verdict).toBe("other");
    expect(judgeVariantForItem(velox, "1PCS KV1750 Green").verdict).toBe("match");
    expect(pickItemVariant(velox, [variant("1PCS KV2550 Blue", "19.19"), variant("1PCS KV1750 Green", "19.19")], null)?.label).toBe("1PCS KV1750 Green");
  });
});
