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
//            (a multi-variant listing) or absent 40 %, other values only:
//            no match. A model without such numbers puts the whole 1.0 on
//            the family words, and a model made only of such numbers
//            ("1300mAh 6S 75C") the whole 1.0 on the specs.
// Decision: automatic only when the listing names exactly this item — brand,
// every family word, every spec alone — with no other generation ("V3"), no
// other edition ("Pro", "Lite", "Baby"…), no quantity ("4PCS": the price
// would be the lot's), no accessory word ("lens filter", "spare arm") and no
// other part sold with it (a stack for a flight controller), and scores
// ≥ 0.85; to be validated from 0.55; discarded below, and always for:
//   - a complete drone (PNP/BNF/RTF, "drone kit");
//   - a combo, except for stacks;
//   - a transmitter power (W/mW) outside the video systems;
//   - an accessory made "for <brand>" ("Lens Filter for DJI O4…");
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

const SPEC_UNITS = [
  { key: "kv", label: "KV", pattern: /\b(\d{3,5})\s*kv\b/g },
  { key: "mah", label: "mAh", pattern: /\b(\d{3,5})\s*mah\b/g },
  { key: "cells", label: "cellules", pattern: /\b(\d{1,2})\s*s\b/g },
  { key: "c", label: "C", pattern: /\b(\d{2,3})\s*c\b/g },
  { key: "amps", label: "A", pattern: /\b(\d{2,3})\s*a\b/g },
] as const;

// Words that say what the part is, not which one it is.
const NOT_FAMILY = new Set(["stack", "frame", "motor", "esc", "gps", "fpv", "drone", "the", "and", "for", "with"]);
const GENERATION = /^(?:ii|iii|iv|v\d{1,2}|mk\d|gen\d)$/;
const EDITIONS = new Set(["pro", "lite", "mini", "nano", "micro", "plus", "max", "ultra", "hd", "se", "long", "lr", "analog", "digital", "baby", "stubby", "double", "duo"]);
// A listing for something made for the item, not the item itself.
const ACCESSORY = /\b(?:spare|replacement|accessor(?:y|ies)|mount(?:ing)? base|bracket|holder|cover|case|protector|protective|filter|lens|guard|screws?|bell|rotor|cable|adapter|sticker|decal|strap|(?<!\d\s?mm )arms?)\b/g;
// Another part sold in the same listing.
const OTHER_PART: Record<string, RegExp> = {
  "flight-controller": /\b(?:stack|esc)\b/,
  esc: /\b(?:stack|flight control(?:ler)?)\b/,
  "fpv-camera": /\b(?:vtx|transmitter)\b/,
};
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

function specValues(text: string, pattern: RegExp) {
  return [...new Set([...normalizeQuote(text).matchAll(new RegExp(pattern.source, "g"))].map((match) => match[1]!.replace(/^0+/, "")))];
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

  const targetSpecs = SPEC_UNITS.map((unit) => ({ ...unit, target: specValues(item.model, unit.pattern) })).filter((unit) => unit.target.length === 1);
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
  const missing = family.filter((word) => !spellings.has(compact(word)));
  // A model that is only numbers ("1300mAh 6S 75C") is named by its specs.
  const familyCoverage = family.length ? (family.length - missing.length) / family.length : 1;
  const familyWeight = family.length === 0 ? 0 : targetSpecs.length ? 0.5 : 1;

  const specs: Record<string, string> = {};
  let specScore = 0;
  let specsExact = true;
  let specRejection: string | undefined;
  const axisWeight = targetSpecs.length ? (1 - familyWeight) / targetSpecs.length : 0;
  for (const unit of targetSpecs) {
    const stated = specValues(title, unit.pattern);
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

  const modelWords = new Set(words(item.model));
  const titleWords = new Set(words(title));
  const otherGeneration = [...titleWords].filter((word) => GENERATION.test(word) && !modelWords.has(word));
  const otherEdition = [...titleWords].filter((word) => EDITIONS.has(word) && !modelWords.has(word));
  const quantity = quantityIn(title);
  const details = {
    brand,
    familyCoverage: Math.round(familyCoverage * 100) / 100,
    missingFamilyWords: missing,
    specs,
    otherGeneration,
    otherEdition,
    ...(quantity ? { quantity } : {}),
  };

  const normalizedTitle = normalizeQuote(title);
  const accessory = [...new Set([...normalizedTitle.matchAll(ACCESSORY)].map((match) => match[0]))];
  const otherPart = OTHER_PART[item.category]?.exec(normalizedTitle)?.[0];
  const inches = [...normalizedTitle.matchAll(/\b(\d{1,2})(?:\.\d)?\s*(?:inch(?:es)?|in|")(?![a-z])/g)].map((match) => Number(match[1]));
  const otherSize =
    item.category === "frame" && item.maxPropSizeInches && inches.length > 0 && !inches.includes(Math.floor(item.maxPropSizeInches));
  // "for SoloGood…", "compatible with DJI…": made for the item, or a reseller
  // phrasing — never attached automatically; with an accessory word: discarded.
  const madeForBrand =
    !generic && new RegExp(`\\b(?:for|compatible with)\\s+(?:the\\s+)?${compact(item.brand)}\\b`).test(normalizedTitle.replace(/-/g, ""));
  if (accessory.length) Object.assign(details, { accessory });
  if (otherPart) Object.assign(details, { otherPart });
  const rejection = /\b(?:pnp|bnf|rtf|arf)\b|\b(?:drone|quadcopter) kit\b/.test(normalizedTitle)
    ? "drone complet (PNP/BNF/RTF, kit drone), pas la pièce seule"
    : item.category !== "fc-esc-stack" && /\b(?:combo|bundle)\b/.test(normalizedTitle)
      ? "combo, pas la pièce seule"
      : !VIDEO_SYSTEMS.has(item.category) && /\b\d+(?:\.\d+)?\s*(?:w|mw)\b/.test(normalizedTitle)
        ? "émetteur vidéo dans l'annonce (puissance en W/mW)"
        : madeForBrand && accessory.length
          ? `accessoire pour ${item.brand} (${accessory.join(", ")}), pas la pièce`
          : otherSize
            ? `autre taille (${inches.join("/")}″ pour ${item.maxPropSizeInches}″)`
            : brand === false
              ? "marque absente du titre"
              : specRejection;
  if (rejection) return { score: 0, decision: "discarded", details: { ...details, rejection } };

  const score = Math.round((familyWeight * familyCoverage + specScore) * 100) / 100;
  const exact =
    brand === true &&
    familyCoverage === 1 &&
    specsExact &&
    otherGeneration.length === 0 &&
    otherEdition.length === 0 &&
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
