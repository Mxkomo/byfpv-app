// Does one AliExpress VARIANT (its seller-written properties, from the SKU
// API: "RHCP MMCX 85mm", "4pcs 2400KV", "2 pcs anti-slip") match a catalog
// item? Read conservatively:
//   - an axis the item knows (connector, polarization, antenna length, KV,
//     stator, capacity, cells, battery plug, receiver band, ESC current, MCU,
//     VTX power, frame size) and the variant states with another value only →
//     "other" (another item of the family, or another product);
//   - a word that makes it another product or edition (angled, Y, Stubby,
//     Pro, Lite…) or an accessory (anti-slip, cable, mount…) the item's own
//     name does not carry → "excluded";
//   - otherwise "match": an axis the variant does not state never counts
//     against it (a colour-only variant matches).
// The axes come from the item's specifications AND its model name (a stack
// "F7 V3 50A" has no current in its bundle row). Lot size is not an axis
// here: offer-pack-unit-count.ts reads it, the caller compares.

import type { AliExpressSkuVariant } from "../aliexpress/aliexpress-sku";
import { normalizeQuote } from "../spec-quote-parsing/spec-quote-parsers";
import { PACK_UNIT_COUNT_CATEGORIES, parseOfferPackUnitCount } from "./offer-pack-unit-count";

export type VariantItem = Readonly<{
  category: string;
  brand: string;
  model: string;
  specifications: Readonly<Record<string, unknown>>;
}>;

export type VariantJudgement = Readonly<{
  verdict: "match" | "other" | "excluded";
  reasons: readonly string[];
}>;

type Axis = Readonly<{
  name: string;
  categories: readonly string[] | "all";
  /** Values stated in a text (variant label, or the item's model). */
  read: (text: string) => string[];
  /** Values the item's specifications give. */
  fromSpecs?: (specs: Readonly<Record<string, unknown>>) => string[];
  /** Two values are the same (default: equal). */
  same?: (a: string, b: string) => boolean;
}>;

function text(value: unknown) {
  return typeof value === "string" ? value : typeof value === "number" ? String(value) : "";
}

// Sellers glue words ("AngleMMCX", "MMCX90", "RPSMA"): the words the axes
// and editions read are set apart first.
function norm(value: string) {
  return normalizeQuote(value)
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/(angle[ds]?|rp-?sma|sma|mmcx|u\.?fl|ipex|ipx|lhcp|rhcp|stubby)/g, " $1 ")
    .replace(/\s+/g, " ")
    .trim();
}

function all(text: string, pattern: RegExp, map: (match: RegExpMatchArray) => string | null = (match) => match[1]!) {
  return [...new Set([...norm(text).matchAll(pattern)].map(map).filter((value): value is string => value !== null))];
}

function connectors(raw: string) {
  const value = norm(raw);
  const found = new Set<string>();
  if (/\brp[\s-]?sma\b/.test(value)) found.add("rp-sma");
  if (/(?<!rp[\s-]?)\bsma\b/.test(value)) found.add("sma");
  if (/\bmmcx\b/.test(value)) found.add("mmcx");
  if (/\bu\.?\s?fl\b|\bipex\b|\bipx\b/.test(value)) found.add("u.fl");
  // Sellers name the SMA family by its centre: "Stubby-LHCP hole" (a hole in
  // the middle: RP-SMA male) beside "Stubby-RHCP pin" / "Inner Needle" (SMA
  // male), 2026-11-18. Read only when no connector is written.
  if (found.size === 0 && /\bhole\b/.test(value)) found.add("rp-sma");
  if (found.size === 0 && /\b(?:pin|inner needle|needle)\b/.test(value)) found.add("sma");
  return [...found];
}

function powersMw(raw: string) {
  return all(raw, /\b(\d+(?:\.\d+)?)\s*(mw|w)\b/g, (match) => String(Math.round(Number(match[1]) * (match[2] === "w" ? 1000 : 1))));
}

const AXES: readonly Axis[] = [
  {
    name: "connecteur",
    categories: ["video-antenna"],
    read: connectors,
    fromSpecs: (specs) => connectors(text(specs.connector_type)),
  },
  {
    name: "polarisation",
    categories: ["video-antenna"],
    // "right hand" / "left-handed" is how some sellers write it.
    read: (raw) => all(raw, /\b(lhcp|rhcp|left[\s-]?hand(?:ed)?|right[\s-]?hand(?:ed)?)\b/g, (match) => (match[1]!.startsWith("l") ? "lhcp" : "rhcp")),
    // "LHCP/RHCP": a fiche covering both.
    fromSpecs: (specs) => all(text(specs.polarization), /\b(lhcp|rhcp)\b/g),
  },
  {
    name: "longueur",
    categories: ["video-antenna"],
    read: (raw) => all(raw, /\b(\d{2,3})\s*mm\b/g),
    fromSpecs: (specs) => (typeof specs.antenna_length_mm === "number" ? [String(specs.antenna_length_mm)] : []),
    same: (a, b) => Math.abs(Number(a) - Number(b)) <= 1,
  },
  {
    name: "KV",
    categories: ["motor"],
    // "1750KV" or "KV1750" (« 1PCS KV1750 Green », 2026-11-30).
    read: (raw) => [...all(raw, /\b(\d{3,5})\s*kv\b/g), ...all(raw, /\bkv\s*(\d{3,5})\b/g)],
    fromSpecs: (specs) => (typeof specs.kv === "number" ? [String(specs.kv)] : []),
  },
  {
    name: "stator",
    categories: ["motor"],
    read: (raw) => all(raw, /\b((?:0[5-9]|1\d|2\d|3\d)(?:0\d|1\d|2\d))\b(?!\s*(?:kv|mah|mm))/g),
    fromSpecs: (specs) =>
      typeof specs.stator_width_mm === "number" && typeof specs.stator_height_mm === "number"
        ? [`${String(specs.stator_width_mm).padStart(2, "0")}${String(specs.stator_height_mm).padStart(2, "0")}`]
        : [],
  },
  {
    name: "capacité",
    categories: ["battery"],
    read: (raw) => all(raw, /\b(\d{3,5})\s*mah\b/g),
    fromSpecs: (specs) => (typeof specs.capacity_mah === "number" ? [String(specs.capacity_mah)] : []),
  },
  {
    name: "cellules",
    categories: ["battery"],
    read: (raw) => all(raw, /\b([1-8])\s*s\b/g),
    fromSpecs: (specs) => (typeof specs.cell_count === "number" ? [String(specs.cell_count)] : []),
  },
  {
    name: "prise",
    categories: ["battery"],
    read: (raw) => all(raw, /\b(xt30|xt60|xt90|bt2\.0|ph2\.0|a30|gnb27)\b/g),
    fromSpecs: (specs) => all(text(specs.connector_type), /\b(xt30|xt60|xt90|bt2\.0|ph2\.0|a30|gnb27)\b/g),
  },
  {
    name: "bande",
    categories: ["radio-receiver"],
    // Any band a seller writes, not only the item's two: an ELRS listing sells
    // 360 to 915 MHz receivers beside the 2.4 GHz one ("ELRS 530Mhz RX" is
    // not an RP1 V2, 2026-11-18).
    read: (raw) => [
      ...all(raw, /\b(2\.4|900|915|868)\s*(?:g|ghz|m|mhz)?(?![\d.])/g, (match) => (match[1] === "2.4" ? "2.4" : "900")),
      ...all(raw, /\b(2400|\d{3})\s*mhz\b/g, (match) => (match[1] === "2400" ? "2.4" : ["900", "915", "868"].includes(match[1]!) ? "900" : match[1]!)),
    ],
    fromSpecs: (specs) => all(text(specs.frequency_band), /\b(2\.4|900|915|868)\b/g, (match) => (match[1] === "2.4" ? "2.4" : "900")),
  },
  {
    name: "courant",
    categories: ["esc", "fc-esc-stack"],
    read: (raw) => all(raw, /\b(\d{2,3})\s*a\b/g),
    fromSpecs: (specs) => (typeof specs.continuous_current_amps === "number" ? [String(specs.continuous_current_amps)] : []),
  },
  {
    name: "MCU",
    categories: ["flight-controller", "fc-esc-stack"],
    read: (raw) => all(raw, /\b(f4(?:05|11)|f7(?:22|45)|h7(?:43)?|g473|at32f435)\b/g),
    fromSpecs: (specs) => all(text(specs.mcu), /\b(f4(?:05|11)|f7(?:22|45)|h7(?:43)?|g473|at32f435)\b/g),
  },
  {
    name: "puissance",
    categories: ["video-transmitter"],
    read: powersMw,
    fromSpecs: (specs) => (typeof specs.max_output_power_mw === "number" ? [String(specs.max_output_power_mw)] : []),
  },
  {
    // "F405 V4" is not "F405 V5": a version the item's name and the variant
    // both write must be the same.
    name: "génération",
    categories: "all",
    read: (raw) => all(raw, /\bv(\d{1,2}(?:\.\d{1,2})?)\b/g),
  },
  {
    name: "taille",
    categories: ["frame", "propeller"],
    read: (raw) => all(raw, /\b(\d{1,2}(?:\.\d)?)\s*(?:inch|inches|in|")(?![a-z])/g, (match) => String(Number(match[1]))),
    fromSpecs: (specs) =>
      typeof specs.max_prop_size_inches === "number"
        ? [String(specs.max_prop_size_inches)]
        : typeof specs.diameter_inches === "number"
          ? [String(specs.diameter_inches)]
          : [],
    same: (a, b) => Math.floor(Number(a)) === Math.floor(Number(b)),
  },
];

// Another product or edition, unless the item's own name says it.
const EDITION_WORDS: ReadonlyArray<readonly [string, RegExp]> = [
  // "Straight Angle" is the straight one; "MMCX90" a 90° plug.
  // Foxeer writes "MMCX-A" (angled) beside "MMCX-S" (straight).
  ["coudée", /^(?!.*\bstraight\b).*(?:\bangle[ds]?\b|\belbow\b|\b90\s*(?:°|deg|degree)|\b(?:mmcx|sma|u\.?fl|ipex) (?:90|-?a)\b)/],
  ["Y", /(?:^|[\s-])y(?=[\s-]|\d|type\b|$)/],
  ["Stubby", /\bstubby\b/],
  ["Pro", /\bpro\b/],
  ["Lite", /\blite\b/],
  ["Mini", /\bmini\b/],
  ["Nano", /\bnano\b/],
  ["Micro", /\bmicro\b/],
  ["Double", /\bdouble\b/],
  // A patch (directional, flat) or a diversity set is another antenna than an
  // omni of the same family ("Lumenier AXII Patch Antenna", 2026-11-30).
  ["Patch", /\bpatch\b/],
  ["Diversity", /\bdiversity\b/],
  ["Long", /\blong\b/],
  ["HD", /\bhd\b/],
];
// Sold alongside, not the item. A connector to another ("MMCX to RPSMA") is
// an adapter, however it's spelled ("Adpater").
const CONNECTOR = "(?:mmcx|rp-?sma|sma|u\\.?fl|ipex)";
const ACCESSORY = new RegExp(
  `\\b(?:${CONNECTOR}\\s*to\\s*${CONNECTOR}|anti[\\s-]?slip|silicone|sleeves?|cables?|adapters?|adpaters?|extension|screws?|nuts?|mounts?|holders?|brackets?|stands?|supports?|spacers?|standoffs?|pads?|case|bag|protectors?|covers?|stickers?|spare|replacement|accessor(?:y|ies)|tools?|charger|straps?|antenna only)\\b`,
);

export function itemAxisValues(item: VariantItem) {
  const values = new Map<string, string[]>();
  for (const axis of AXES) {
    if (axis.categories !== "all" && !axis.categories.includes(item.category)) continue;
    const found = [...new Set([...(axis.fromSpecs?.(item.specifications) ?? []), ...axis.read(item.model)])];
    if (found.length) values.set(axis.name, found);
  }
  return values;
}

// A variant that says it is FC + ESC.
const STACK_BOTH = /\bstack\b|\bfc\b.*\besc\b|\besc\b.*\bfc\b|\bcombo\b|\bset\b/;

export function judgeVariantForItem(item: VariantItem, label: string): VariantJudgement {
  const variant = norm(label);
  const name = norm(`${item.brand} ${item.model}`);
  const reasons: string[] = [];

  for (const [word, pattern] of EDITION_WORDS) {
    if (pattern.test(variant) && !pattern.test(name)) reasons.push(`« ${word} »`);
  }
  const accessory = variant.match(ACCESSORY);
  if (accessory && !ACCESSORY.test(name)) reasons.push(`accessoire (« ${accessory[0]} »)`);
  // A lens with no focal length is the lens alone ("Single Ratel Lens");
  // "2.1mm Lens" chooses the camera's focal length.
  if (/\blens(?:es)?\b/.test(variant) && !/\d(?:\.\d+)?\s*mm\b/.test(variant) && !/\blens/.test(name)) reasons.push("objectif seul");
  // A frame listing also sells its spare parts ("SE V2 Arm", "Top Plate",
  // "Front Lip", "Printed Component"): only a variant that says frame or kit,
  // or names no part, is the frame.
  if (
    item.category === "frame" &&
    /\b(?:arms?|plates?|lip|printed|mou?lded|parts?|power system|canopy)\b/.test(variant) &&
    !/\b(?:frame|kit)\b/.test(variant)
  ) {
    reasons.push("pièce du châssis");
  }
  // A VTX variant naming only an antenna sells the antenna.
  if (
    (item.category === "video-transmitter" || item.category === "digital-vtx-system") &&
    /\bantenn?as?\b/.test(variant) &&
    !/\b(?:vtx|transmitter|air unit|with|kit|set|combo)\b|\+/.test(variant)
  ) {
    reasons.push("antenne seule");
  }
  // A stack is FC + ESC: a variant selling one of them alone is not it.
  // An AIO is one board, FC and ESC together: "GHF405AIO-HD 40A" names its
  // ESC current, not an ESC sold alone (2026-11-30).
  if (item.category === "fc-esc-stack" && !/\baio\b|aio\b/.test(name)) {
    // "Singleflight control": glued, as sellers write it.
    const fc = /\bfc\b|flight\s*control/.test(variant);
    const esc = /\besc\b|\b\d{2,3}\s*a\b|\bbls\b/.test(variant);
    const both = STACK_BOTH.test(variant);
    if (/\b(?:only|alone|single)\b|\bfc board\b/.test(variant) || (!both && fc !== esc && (fc || esc))) reasons.push(`pièce seule (${fc ? "FC" : "ESC"})`);
  }
  if (reasons.length) return { verdict: "excluded", reasons };

  const itemValues = itemAxisValues(item);
  for (const axis of AXES) {
    const expected = itemValues.get(axis.name);
    if (!expected) continue;
    const stated = axis.read(label);
    if (!stated.length) continue;
    const same = axis.same ?? ((a: string, b: string) => a === b);
    if (!stated.some((value) => expected.some((wanted) => same(value, wanted)))) {
      reasons.push(`${axis.name} ${stated.join("/")} ≠ ${expected.join("/")}`);
    }
  }
  return reasons.length ? { verdict: "other", reasons } : { verdict: "match", reasons: [] };
}

/** Lot size a variant states: the pack parser for propellers and motors,
 * "N pcs" elsewhere. */
export function variantLotSize(category: string, label: string) {
  if (PACK_UNIT_COUNT_CATEGORIES.has(category)) return parseOfferPackUnitCount(category, label);
  const pieces = /\b(\d{1,2})\s*(?:pcs|pc|pieces|psc)\b/i.exec(label);
  return pieces ? Number(pieces[1]) : null;
}

/** judgeVariantForItem, plus the lot: the offer's own count when known, one
 * unit outside the pack categories (an antenna sold "2pcs" is another price). */
export function judgeVariantForOffer(item: VariantItem, label: string, packUnitCount: number | null): VariantJudgement {
  const judgement = judgeVariantForItem(item, label);
  if (judgement.verdict === "excluded") return judgement;
  const lot = variantLotSize(item.category, label);
  const expected = packUnitCount ?? (PACK_UNIT_COUNT_CATEGORIES.has(item.category) ? null : 1);
  return lot !== null && expected !== null && lot !== expected
    ? { verdict: "other", reasons: [...judgement.reasons, `lot de ${lot} ≠ ${expected}`] }
    : judgement;
}

/** The item's own variant to offer: the cheapest variant judged "match", with
 * a price. Null when none is identifiable (the offer then stays at listing
 * level, shown as a "from" price). */
export function pickItemVariant(item: VariantItem, variants: readonly AliExpressSkuVariant[], packUnitCount: number | null) {
  // A stack listing with several variants sells its parts apart: "Option 2",
  // "Speedybee F7 V3" beside "Speedybee Stack V3" can be the FC alone. Only a
  // variant that says FC + ESC is the stack there.
  const saysStack = (variant: AliExpressSkuVariant) => item.category !== "fc-esc-stack" || variants.length < 2 || STACK_BOTH.test(norm(variant.label));
  let candidates = variants
    .filter((variant) => variant.salePrice !== null && Number(variant.salePrice) > 0)
    .filter(saysStack)
    .filter((variant) => judgeVariantForOffer(item, variant.label, packUnitCount).verdict === "match")
    .sort((a, b) => Number(a.salePrice) - Number(b.salePrice));
  // "O4 Air Unit" beside "O4 Air Unit Pro" on one listing: for the Pro, the
  // variant that doesn't write « Pro » is the other edition, not the item.
  const name = norm(`${item.brand} ${item.model}`);
  for (const [, pattern] of EDITION_WORDS) {
    if (!pattern.test(name)) continue;
    const stating = candidates.filter((variant) => pattern.test(norm(variant.label)));
    if (stating.length) candidates = stating;
  }
  return candidates[0] ?? null;
}

/** The item's axes a variant label states with the item's value (empty: the
 * variant says nothing that ties it to the item — "A", "Red"). */
export function statedItemAxes(item: VariantItem, label: string) {
  const itemValues = itemAxisValues(item);
  return AXES.filter((axis) => {
    const expected = itemValues.get(axis.name);
    const stated = expected ? axis.read(label) : [];
    const same = axis.same ?? ((a: string, b: string) => a === b);
    return stated.some((value) => expected!.some((wanted) => same(value, wanted)));
  }).map((axis) => axis.name);
}

// Editions only a listing's TITLE may say (its variants then say nothing of
// it), read next to the item's family name: « Micro AXII 2 », « Double AXII 2 »,
// « Micro Lollipop », « AXII 2 Stubby » (decided 2026-11-05). Never alone:
// "Micro VTX", "Ratel 2 Micro Starlight" or "XM+ Micro" are sizes, not editions.
const TITLE_EDITIONS_BEFORE = ["micro", "double", "mini", "nano"] as const;
const TITLE_EDITIONS_AFTER = ["stubby"] as const;

// What the part is, never its family name ("TBS M10 GPS": the family is not "GPS").
const NOT_FAMILY = new Set(["gps", "vtx", "camera", "cam", "antenna", "receiver", "motor", "frame", "esc", "stack", "propeller", "props", "buzzer", "battery", "lipo", "aio", "whoop"]);

/** The family name: the model's first word of 3+ letters ("AXII", "Lollipop"). */
function familyWord(model: string) {
  return norm(model).split(/[^a-z0-9+]+/).find((word) => /^[a-z][a-z+]{2,}$/.test(word) && !NOT_FAMILY.has(word)) ?? null;
}

/** Editions a listing title names next to the item's family name, that the
 * item's own name does not carry. */
export function otherTitleEditions(item: VariantItem, title: string | null) {
  if (!title) return [];
  const text = norm(title);
  const name = norm(`${item.brand} ${item.model}`);
  // A generation: the title writes only others than the item's ("F405 V5
  // OX32 55A Stack" for the F405 V4); "Lollipop 3 V3 … Lollipop 4 V4" names
  // the item's too, and is kept.
  const generation = AXES.find((axis) => axis.name === "génération")!;
  const itemGenerations = generation.read(name);
  const titleGenerations = generation.read(text);
  const otherGenerations =
    itemGenerations.length && titleGenerations.length && !titleGenerations.some((value) => itemGenerations.includes(value))
      ? [...new Set(titleGenerations)].map((value) => `V${value}`)
      : [];
  const family = familyWord(item.model);
  if (!family) return otherGenerations;
  const escaped = family.replace(/[+]/g, "\\+");
  const found = [
    ...TITLE_EDITIONS_BEFORE.filter((word) => new RegExp(`\\b${word}\\s+${escaped}\\b`).test(text)),
    ...TITLE_EDITIONS_AFTER.filter((word) => new RegExp(`\\b${escaped}\\b(?:\\s+\\S+){0,2}\\s+${word}\\b`).test(text)),
  ];
  return [
    ...otherGenerations,
    ...found.filter((word) => !new RegExp(`\\b${word}\\b`).test(name)).map((word) => word[0]!.toUpperCase() + word.slice(1)),
  ];
}
