// Matching an AliExpress LISTING to any catalog item (component or FC+ESC
// stack), with the same confidence score as the antennas
// (antenna-offer-matching.ts, which video antennas still use): the listing
// title is read, the SKU is unknown, the offer is attached at the listing
// level and shown as "prix de l'annonce".
//
// Score (0–1), from the listing title only:
//   brand    required — except for a generic part ("Générique"), which is
//            never attached automatically;
//   family   share of the model's family words written in the title (0.5);
//   specs    the numbers the model names with a unit — KV, mAh, cells (S),
//            C rating, amps (A) — share the other 0.5: the item's value
//            alone in the title scores the axis in full, among other values
//            (a multi-variant listing, values written apart or as one list:
//            "1100/1300/1500mAh") or absent 40 %, other values only: no
//            match. A model without such numbers puts the whole 1.0 on
//            the family words, and a model made only of such numbers
//            ("1300mAh 6S 75C") the whole 1.0 on the specs.
// Family words are spelled as written, except for the explicit equivalences
// of FAMILY_EQUIVALENTS (never a general one-letter tolerance: F722 is not
// F722S). An accessory word, or another part in the listing, caps the score
// at ACCESSORY_SCORE_CAP: still shown to the reviewer, never high — sellers
// write "Replacement Accessories" after a real frame. For a video system the
// cap is below the review threshold: an antenna, frame or heat sink "for DJI
// O4" is never the air unit.
// Decision: automatic only when the listing names exactly this item — brand,
// every family word, every spec alone — with no other generation ("V3"), no
// other edition ("Pro", "Lite", "Baby"…), no sibling model ("RP1 RP2 RP3"), no quantity ("4PCS": the price
// would be the lot's), no accessory word ("lens filter", "spare arm") and no
// other part sold with it (a stack for a flight controller), and scores
// ≥ 0.85; to be validated from 0.55; discarded below, and always for:
//   - a complete drone (PNP/BNF/RTF, "drone kit");
//   - a combo, except for stacks;
//   - a transmitter power (W/mW) outside the video systems;
//   - an accessory or another part made "for <brand>" ("Lens Filter for DJI
//     O4…", "Frame Kit… for DJI O4 Air Unit Pro");
//   - a frame of another size than the catalog's ("7 inch" for a 5").

import { normalizeQuote } from "../spec-quote-parsing/spec-quote-parsers";
import { AUTO_ATTACH_SCORE, VALIDATION_SCORE, type OfferMatch } from "./antenna-offer-matching";

export type CatalogItemForMatching = Readonly<{
  /** Catalog category slug, or "fc-esc-stack" for a bundle. */
  category: string;
  brand: string;
  model: string;
  /** Frames: the catalog's max propeller size, checked against the title. */
  maxPropSizeInches?: number | null;
}>;

export type CatalogOfferMatch = Readonly<{
  score: number;
  decision: OfferMatch["decision"];
  details: Readonly<{
    brand: boolean | "générique";
    familyCoverage: number;
    missingFamilyWords: string[];
    specs: Record<string, string>;
    otherGeneration: string[];
    otherEdition: string[];
    otherModel?: string[];
    quantity?: number;
    accessory?: string[];
    otherPart?: string;
    rejection?: string;
  }>;
}>;

const GENERIC_BRANDS = new Set(["generique", "generic"]);
// Another name the brand is sold under on AliExpress.
const BRAND_ALIASES: Record<string, string[]> = {
  gnb: ["gaoneng"],
  tbs: ["teamblacksheep"],
};

// A value with its unit, or a list of values sharing one unit ("1100/1300/
// 1500mAh", "45/60A"): every value of the list is a variant of the listing.
function specPattern(digits: string, unit: string) {
  return new RegExp(`\\b(\\d{${digits}}(?:\\s*[/,]\\s*\\d{${digits}})*)\\s*${unit}\\b`, "g");
}

const SPEC_UNITS = [
  { key: "kv", label: "KV", pattern: specPattern("3,5", "kv") },
  { key: "mah", label: "mAh", pattern: specPattern("3,5", "mah") },
  { key: "cells", label: "cellules", pattern: specPattern("1,2", "s") },
  { key: "c", label: "C", pattern: specPattern("2,3", "c") },
  { key: "amps", label: "A", pattern: specPattern("2,3", "a") },
] as const;

// The same family word under another spelling, by explicit list only.
const FAMILY_EQUIVALENTS: Record<string, string[]> = {
  // the QMC5883L compass, written without its suffix by GPS sellers;
  qmc5883l: ["qmc5883"],
  // "HV" is how battery listings say LiHV.
  lihv: ["hv"],
};

// Words that say what the part is, not which one it is.
const NOT_FAMILY = new Set(["stack", "frame", "motor", "esc", "gps", "fpv", "drone", "the", "and", "for", "with"]);
// "V1.1" is a hardware revision too.
const GENERATION = /^(?:ii|iii|iv|v\d{1,2}(?:\.\d{1,2})?|mk\d|gen\d)$/;
const EDITIONS = new Set(["pro", "lite", "mini", "nano", "micro", "plus", "max", "ultra", "hd", "se", "long", "lr", "analog", "digital", "baby", "stubby", "double", "duo"]);
// A listing for something made for the item, not the item itself.
const ACCESSORY = /\b(?:spare|replacement|accessor(?:y|ies)|mounts?|mount(?:ing)? base|gimbal|canopy|heat ?sinks?|cooling fans?|bracket|holder|cover|case|protector|protective|filter|lens|guard|screws?|bell|rotor|cable|adapter|sticker|decal|strap|(?<!\d\s?mm )arms?)\b/g;
// Another part sold in the same listing.
const OTHER_PART: Record<string, RegExp> = {
  "flight-controller": /\b(?:stack|esc)\b/,
  esc: /\b(?:stack|flight control(?:ler)?)\b/,
  "fpv-camera": /\b(?:vtx|transmitter)\b/,
  // an antenna named before any receiver: spare T antennas "for TBS Crossfire
  // … RX Receiver", not a "Receiver with T-Antenna".
  "radio-receiver": /^(?:(?!\b(?:receiver|rx)\b).)*\bantennas?\b/,
  // a frame, stack or drone part "supporting" or "for" the video system.
  "digital-vtx-system": /\b(?:frame|stack|esc|flight control(?:ler)?|motors?|propellers?|props?|antennas?)\b/,
  "video-transmitter": /\b(?:frame|stack|esc|flight control(?:ler)?|motors?|propellers?|props?)\b/,
};
export const ACCESSORY_SCORE_CAP = 0.6;
const VIDEO_SYSTEM_ACCESSORY_SCORE_CAP = 0.5;
const VIDEO_SYSTEMS = new Set(["video-transmitter", "digital-vtx-system"]);

function words(text: string) {
  return normalizeQuote(text)
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .split(/[^a-z0-9.\-]+/)
    .map((word) => word.replace(/^[-.]+|[-.]+$/g, ""))
    .filter(Boolean);
}

function compact(text: string) {
  return normalizeQuote(text).normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]/g, "");
}

// A family word is found when one to four consecutive title tokens, glued,
// spell it: "XING 2" is "XING2", "GEP F405 HD" is "GEP-F405-HD", but
// "Cherry2" is never "Cherry".
function titleSpellings(title: string) {
  const tokens = words(title).flatMap((word) => [compact(word), ...word.split("-").map(compact)]).filter(Boolean);
  const plain = words(title).flatMap((word) => word.split("-")).map(compact).filter(Boolean);
  const spellings = new Set(tokens);
  for (let start = 0; start < plain.length; start += 1) {
    let glued = "";
    for (let length = 0; length < 4 && start + length < plain.length; length += 1) {
      glued += plain[start + length];
      spellings.add(glued);
    }
  }
  return spellings;
}

// A transmitter power, alone or as a list sharing its unit ("1.8/2.5W"), in mW.
const POWER_PATTERN = /\b(\d+(?:\.\d+)?(?:\s*\/\s*\d+(?:\.\d+)?)*)\s*(mw|w)\b/g;

// The rated powers of a video transmitter listing: the output levels of ONE
// transmitter are written as a rising run ("25mW 200mW 500mW 1.5W 2.5W
// Adjustable", "25mW/200mW/400mW/800mW") and are not variants; the other
// powers are ("Reaper Extreme 1.8W/2.5W" sells two transmitters). Without
// any other power, the run's highest level is the rated one.
function ratedPowers(text: string) {
  const found = [...normalizeQuote(text).matchAll(new RegExp(POWER_PATTERN.source, "g"))].flatMap((match) =>
    match[1]!.split(/\s*\/\s*/).map((value) => ({ mw: Number(value) * (match[2] === "w" ? 1000 : 1), start: match.index!, end: match.index! + match[0].length })),
  );
  const runs: (typeof found)[] = [];
  for (const power of found) {
    const run = runs.at(-1);
    const previous = run?.at(-1);
    if (run && previous && power.mw > previous.mw && /^[\s/,|]*$/.test(normalizeQuote(text).slice(previous.end, power.start))) run.push(power);
    else runs.push([power]);
  }
  const levels = runs.filter((run) => run.length >= 3);
  const rated = runs.filter((run) => run.length < 3).flat().map((power) => power.mw);
  const values = rated.length ? rated : levels.length ? [Math.max(...levels.flat().map((power) => power.mw))] : [];
  return [...new Set(values.map((mw) => String(Math.round(mw))))];
}

function specValues(text: string, pattern: RegExp) {
  const values = [...normalizeQuote(text).matchAll(new RegExp(pattern.source, "g"))].flatMap((match) => match[1]!.split(/\s*[/,]\s*/));
  return [...new Set(values.map((value) => value.replace(/^0+/, "")))];
}

function brandFound(brand: string, title: string) {
  const titleCompact = compact(title);
  const key = compact(brand);
  return [key, ...(BRAND_ALIASES[key] ?? [])].some((name) => titleCompact.includes(name));
}

function quantityIn(title: string) {
  const quantities = [...normalizeQuote(title).matchAll(/\b(\d{1,2})\s*(?:pcs|pc|pieces|piece|psc)\b|\blot\s+de\s+(\d{1,2})\b/g)]
    .map((match) => Number(match[1] ?? match[2]))
    .filter((count) => count > 1);
  return quantities.length ? Math.max(...quantities) : undefined;
}

export function scoreCatalogListing(item: CatalogItemForMatching, listingTitle: string): CatalogOfferMatch {
  const title = listingTitle;
  const generic = GENERIC_BRANDS.has(compact(item.brand));
  const brand = generic ? ("générique" as const) : brandFound(item.brand, title);

  const units = [
    ...SPEC_UNITS.map((unit) => ({ ...unit, values: (text: string) => specValues(text, unit.pattern) })),
    ...(VIDEO_SYSTEMS.has(item.category) ? [{ key: "power", label: "mW", pattern: POWER_PATTERN, values: ratedPowers }] : []),
  ];
  const targetSpecs = units.map((unit) => ({ ...unit, target: unit.values(item.model) })).filter((unit) => unit.target.length === 1);
  // The spec numbers are scored on their own axes, not as family words.
  const modelWithoutSpecs = targetSpecs.reduce((text, unit) => text.replace(new RegExp(unit.pattern.source, "g"), " "), normalizeQuote(item.model));
  // A bare small number belongs to the word before it: "Ratel 2" is one name
  // ("Ratel2" in a title), and "Ratel Pro" lacks it.
  const modelTokens = words(modelWithoutSpecs).reduce<string[]>((tokens, word) => {
    if (/^\d{1,2}$/.test(word) && tokens.length) tokens[tokens.length - 1] += word;
    else tokens.push(word);
    return tokens;
  }, []);
  const family = [...new Set(modelTokens.filter((word) => word.length > 1 && !NOT_FAMILY.has(word)))];
  const spellings = titleSpellings(title);
  const missing = family.filter((word) => ![compact(word), ...(FAMILY_EQUIVALENTS[compact(word)] ?? [])].some((spelling) => spellings.has(spelling)));
  // A model that is only numbers ("1300mAh 6S 75C") is named by its specs.
  const familyCoverage = family.length ? (family.length - missing.length) / family.length : 1;
  const familyWeight = family.length === 0 ? 0 : targetSpecs.length ? 0.5 : 1;

  const specs: Record<string, string> = {};
  let specScore = 0;
  let specsExact = true;
  let specRejection: string | undefined;
  const axisWeight = targetSpecs.length ? (1 - familyWeight) / targetSpecs.length : 0;
  for (const unit of targetSpecs) {
    const stated = unit.values(title);
    const target = unit.target[0]!;
    if (stated.length === 0) {
      specs[unit.key] = "absent du titre";
      specScore += axisWeight * 0.4;
      specsExact = false;
    } else if (!stated.includes(target)) {
      specs[unit.key] = `autre valeur (${stated.join("/")}${unit.label})`;
      specRejection ??= `autre ${unit.label} (${stated.join("/")})`;
    } else if (stated.length === 1) {
      specs[unit.key] = "seul";
      specScore += axisWeight;
    } else {
      specs[unit.key] = `parmi ${stated.join("/")}${unit.label} (annonce multi-variantes)`;
      specScore += axisWeight * 0.4;
      specsExact = false;
    }
  }

  // Hyphenated words are read in parts too: "M100-mini" names a Mini.
  const withParts = (text: string) => new Set(words(text).flatMap((word) => [word, ...word.split("-")]).filter(Boolean));
  const modelWords = withParts(item.model);
  const titleWords = withParts(title);
  const otherGeneration = [...titleWords].filter((word) => GENERATION.test(word) && !modelWords.has(word));
  const otherEdition = [...titleWords].filter((word) => EDITIONS.has(word) && !modelWords.has(word));
  // A sibling model in the same listing:
  //   - a code with the same letters, as many digits, another number: "RP1 RP2
  //     RP3" for an RP1, "V2207 /V2306" for a V2306;
  //   - a name that differs only by its last character: "SuperP … SuperD",
  //     "F5D/F5X".
  const familyCompact = family.map(compact);
  const familyCodes = familyCompact.map((word) => /^([a-z]+)(\d+)$/.exec(word)).filter((match) => match !== null);
  const otherModel = [...new Set([...titleWords].map(compact))].filter((word) => {
    if (!word || GENERATION.test(word) || familyCompact.includes(word)) return false;
    const code = /^([a-z]+)(\d+)$/.exec(word);
    if (code && familyCodes.some((own) => own[1] === code[1] && own[2]!.length === code[2]!.length && own[2] !== code[2])) return true;
    return familyCompact.some((own) => own.length >= 3 && /[a-z]/.test(own) && own.length === word.length && own.slice(0, -1) === word.slice(0, -1));
  });
  const quantity = quantityIn(title);
  const details = {
    brand,
    familyCoverage: Math.round(familyCoverage * 100) / 100,
    missingFamilyWords: missing,
    specs,
    otherGeneration,
    otherEdition,
    ...(otherModel.length ? { otherModel } : {}),
    ...(quantity ? { quantity } : {}),
  };

  const normalizedTitle = normalizeQuote(title);
  const accessory = [...new Set([...normalizedTitle.matchAll(ACCESSORY)].map((match) => match[0]))];
  // An all-in-one flight controller ("GHF405AIO-HD", the catalog's only
  // marker: no spec field says the ESC is on board) carries its own ESC: "40A
  // ESC" names the item, while a stack (FC + ESC boards) is still another part.
  const allInOne = item.category === "flight-controller" && /aio/.test(compact(item.model));
  const otherPart = (allInOne ? /\bstack\b/ : OTHER_PART[item.category])?.exec(normalizedTitle)?.[0];
  const inches = [...normalizedTitle.matchAll(/\b(\d{1,2})(?:\.\d)?\s*(?:inch(?:es)?|in|")(?![a-z])/g)].map((match) => Number(match[1]));
  const otherSize =
    item.category === "frame" && item.maxPropSizeInches && inches.length > 0 && !inches.includes(Math.floor(item.maxPropSizeInches));
  // "for SoloGood…", "compatible with DJI…", "supports DJI…": made for the
  // item, or a reseller phrasing — never attached automatically; with an
  // accessory word or another part: discarded.
  const madeForBrand =
    !generic && new RegExp(`\\b(?:for|compatible with|supports?)\\s+(?:the\\s+)?${compact(item.brand)}\\b`).test(normalizedTitle.replace(/-/g, ""));
  if (accessory.length) Object.assign(details, { accessory });
  if (otherPart) Object.assign(details, { otherPart });
  const rejection = /\b(?:pnp|bnf|rtf|arf)\b|\b(?:drone|quadcopter) kit\b/.test(normalizedTitle)
    ? "drone complet (PNP/BNF/RTF, kit drone), pas la pièce seule"
    : item.category !== "fc-esc-stack" && /\b(?:combo|bundle)\b/.test(normalizedTitle)
      ? "combo, pas la pièce seule"
      : !VIDEO_SYSTEMS.has(item.category) && /\b\d+(?:\.\d+)?\s*(?:w|mw)\b/.test(normalizedTitle)
        ? "émetteur vidéo dans l'annonce (puissance en W/mW)"
        : madeForBrand && (accessory.length || otherPart)
          ? `accessoire pour ${item.brand} (${[...accessory, ...(otherPart ? [otherPart] : [])].join(", ")}), pas la pièce`
          : otherSize
            ? `autre taille (${inches.join("/")}″ pour ${item.maxPropSizeInches}″)`
            : brand === false
              ? "marque absente du titre"
              : specRejection;
  if (rejection) return { score: 0, decision: "discarded", details: { ...details, rejection } };

  const rawScore = Math.round((familyWeight * familyCoverage + specScore) * 100) / 100;
  const cap = VIDEO_SYSTEMS.has(item.category) ? VIDEO_SYSTEM_ACCESSORY_SCORE_CAP : ACCESSORY_SCORE_CAP;
  const score = accessory.length || otherPart ? Math.min(rawScore, cap) : rawScore;
  const exact =
    brand === true &&
    familyCoverage === 1 &&
    specsExact &&
    otherGeneration.length === 0 &&
    otherEdition.length === 0 &&
    otherModel.length === 0 &&
    !quantity &&
    accessory.length === 0 &&
    !otherPart &&
    !madeForBrand;
  const decision = score >= AUTO_ATTACH_SCORE && exact ? "auto" : score >= VALIDATION_SCORE ? "to-validate" : "discarded";
  return { score, decision, details };
}

// Price sanity, for any automatic match (antennas included): a listing far
// from the item's last known price is another product or another lot (a
// "Ratel 2" evaluation board at 155 € for a 31 € camera). Ratio bounds are
// deliberately tight: outside them the reviewer decides.
export const PRICE_RATIO_BOUNDS = { min: 0.6, max: 1.5 } as const;

export function withPriceCheck<T extends { decision: OfferMatch["decision"]; details: object }>(
  match: T,
  price: number | null,
  lastKnownPrice: number | null,
): T {
  if (match.decision !== "auto" || lastKnownPrice === null || lastKnownPrice <= 0) return match;
  if (price === null) return { ...match, decision: "to-validate", details: { ...match.details, priceCheck: "prix inconnu" } };
  const ratio = price / lastKnownPrice;
  if (ratio >= PRICE_RATIO_BOUNDS.min && ratio <= PRICE_RATIO_BOUNDS.max) return match;
  return {
    ...match,
    decision: "to-validate",
    details: { ...match.details, priceCheck: `${price.toFixed(2)} € pour un dernier prix connu de ${lastKnownPrice.toFixed(2)} € (×${ratio.toFixed(2)})` },
  };
}

// The seller and the listing's AliExpress category (the API gives the shop's
// name and id, not its rating). Observed on the 400 listings known on
// 2026-10-13: genuine parts sit under these second-level categories; a
// listing under "Home Decor", "Measuring Instruments" or "Packaging" was a
// copy (TBS Source One V5) or a drop-shipper. A shop named after the brand is
// a good signal (shown to the reviewer, first among ties, never a higher
// score); a category outside the list, or a shop whose name says another
// trade, keeps the listing for the reviewer.
export const FPV_LISTING_CATEGORY_IDS = new Set([
  "200001385", // Toys & Hobbies › Remote Control Toys (3/4 of the listings)
  "100000305", // Consumer Electronics › Camera & Photo (cameras, VTX)
  "100000306", // Consumer Electronics › Portable Audio & Video
  "629", // Consumer Electronics › Accessories & Parts
  "4001", // Electronic Components › Active Components (GPS, FC)
]);
const FPV_SHOP_WORDS = /\b(?:fpv|rc|drones?|uav|hobby|hobbies|models?|quad\w*|aero\w*|flight|fly|racing|rotor)\b/;
const OTHER_TRADE_SHOP_WORDS = /\b(?:golf|fashion\w*|clothing|apparel|jewel\w*|beauty|cosmetics?|makeup|wigs?|hair|shoes?|bags?|watch(?:es)?|kitchen|furniture|garden|decor|pets?|baby|lingerie|textile)\b/;

export type ListingContext = Readonly<{ shopName?: string | null; shopId?: string | null; categoryId?: string | null; categoryName?: string | null }>;

export function withListingContext<T extends { decision: OfferMatch["decision"]; details: object }>(match: T, listing: ListingContext, brand: string): T {
  if (match.decision === "discarded") return match;
  const shop = (listing.shopName ?? "").trim();
  const brandStore = Boolean(shop) && !GENERIC_BRANDS.has(compact(brand)) && compact(shop).includes(compact(brand));
  const shopWords = normalizeQuote(shop);
  const otherTrade = Boolean(shop) && !brandStore && OTHER_TRADE_SHOP_WORDS.test(shopWords) && !FPV_SHOP_WORDS.test(shopWords);
  const categoryId = listing.categoryId === null || listing.categoryId === undefined ? null : String(listing.categoryId);
  const offCategory = categoryId !== null && !FPV_LISTING_CATEGORY_IDS.has(categoryId);
  const listingCheck = otherTrade
    ? `boutique sans rapport avec le FPV (${shop})`
    : offCategory
      ? `catégorie d'annonce incohérente (${listing.categoryName ?? categoryId})`
      : undefined;
  const details = {
    ...match.details,
    ...(shop ? { shop: { name: shop, ...(listing.shopId ? { id: String(listing.shopId) } : {}), ...(brandStore ? { brandStore: true } : {}) } } : {}),
    ...(listingCheck ? { listingCheck } : {}),
  };
  return { ...match, decision: listingCheck && match.decision === "auto" ? "to-validate" : match.decision, details };
}
