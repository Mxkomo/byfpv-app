// Matching an AliExpress LISTING to a published catalog antenna, with a
// confidence score (pure). The SKU of the listing is not known (variant
// access not granted): the offer is attached at the listing level and shown
// as "prix de l'annonce".
//
// Score (0–1), from the listing title only:
//   brand       required — no brand, no match;
//   family      share of the model's family words written in the title (0.5);
//   connector   the antenna's connector alone (0.25), among others: a
//               multi-variant listing (0.1), absent (0.1), another one only:
//               no match;
//   polarization same logic (0.25 / 0.1 / 0.1 / no match).
//   band        a band stated in the title that does not overlap the
//               antenna's: no match (a "Cherry II 4.9G" is not a 5.8 Cherry);
// Decision: attached automatically only when the listing names exactly this
// antenna — brand, every family word, the connector ALONE, the polarization
// ALONE, a compatible band (or none), no other generation ("II", "V2") and no
// other edition ("Stubby", "Micro", "Double"…) than the model's — and scores
// ≥ 0.85; otherwise to be validated by the
// reviewer from 0.55 (a multi-variant listing, for instance), discarded below.

import { normalizeQuote, parseSpecQuote } from "../spec-quote-parsing/spec-quote-parsers";

export const AUTO_ATTACH_SCORE = 0.85;
export const VALIDATION_SCORE = 0.55;

export type AntennaForMatching = Readonly<{
  brand: string;
  model: string;
  connector: string;
  polarization: string;
  band?: { minMhz: number; maxMhz: number } | null;
}>;

export type OfferMatch = Readonly<{
  score: number;
  decision: "auto" | "to-validate" | "discarded";
  details: Readonly<{
    brand: boolean;
    familyCoverage: number;
    missingFamilyWords: string[];
    connector: string;
    polarization: string;
    band: string;
    otherGeneration: string[];
    otherEdition?: string[];
    rejection?: string;
  }>;
}>;

const NOT_FAMILY = new Set(["mmcx", "sma", "rp", "rp-sma", "u.fl", "ufl", "ipex", "rhcp", "lhcp", "linear", "antenna", "antennas", "fpv", "5.8ghz", "5.8g", "5.8"]);

function words(text: string) {
  return normalizeQuote(text)
    .replace(/(\d+)\s*(?:°|deg(?:ree)?s?\.?)/g, "$1deg")
    .split(/[^a-z0-9.\-]+/)
    .map((word) => word.replace(/^[-.]+|[-.]+$/g, ""))
    .filter(Boolean);
}

function compact(text: string) {
  return normalizeQuote(text).replace(/[^a-z0-9]/g, "");
}

function values(field: "connector" | "polarization", text: string): string[] {
  const parsed = parseSpecQuote(field, text);
  return parsed.kind === "value" ? [parsed.value as string] : parsed.kind === "ambiguous" ? (parsed.values as string[]) : [];
}

function axisScore(target: string, stated: string[]): { score: number; label: string } | null {
  if (stated.length === 0) return { score: 0.1, label: "absent du titre" };
  if (!stated.includes(target)) return null;
  return stated.length === 1 ? { score: 0.25, label: "seul" } : { score: 0.1, label: `parmi ${stated.join("/")} (annonce multi-variantes)` };
}

// Generation markers ("II", "V2", "MK3"): one in the title that the model
// does not have names another generation of the family.
const GENERATION = /^(?:ii|iii|iv|v\d{1,2}|mk\d|gen\d)$/;
// Edition markers: a "Lumenier AXII 2 Stubby" is not the AXII 2.
const EDITIONS = new Set(["stubby", "micro", "mini", "long", "double", "duo", "lite", "pro", "plus", "max"]);

function bandsIn(title: string): Array<{ minMhz: number; maxMhz: number }> {
  const parsed = parseSpecQuote("frequencyRangeMhz", title);
  const found = parsed.kind === "value" ? [parsed.value] : parsed.kind === "ambiguous" ? parsed.values : [];
  return found as Array<{ minMhz: number; maxMhz: number }>;
}

export function scoreAntennaListing(antenna: AntennaForMatching, listingTitle: string): OfferMatch {
  const title = listingTitle;
  const brand = compact(title).includes(compact(antenna.brand));
  const family = [...new Set(words(antenna.model).filter((word) => !NOT_FAMILY.has(word)))];
  const titleWords = new Set(words(title));
  const titleCompact = compact(title);
  // A family word is written as a word, or glued ("MMCX-JW" as "MMCXJW") but
  // never as the start of another one: "cherry" is not found in "cherry2".
  const missing = family.filter(
    (word) => !titleWords.has(word) && !new RegExp(`${compact(word)}(?!\\d)`).test(titleCompact),
  );
  const familyCoverage = family.length ? (family.length - missing.length) / family.length : 0;
  const connector = axisScore(antenna.connector, values("connector", title));
  const polarization = axisScore(antenna.polarization, values("polarization", title));
  const modelWords = new Set(words(antenna.model));
  const otherGeneration = [...titleWords].filter((word) => GENERATION.test(word) && !modelWords.has(word));
  const otherEdition = [...titleWords].filter((word) => EDITIONS.has(word) && !modelWords.has(word));
  const titleBands = bandsIn(title);
  const bandOverlaps = (band: { minMhz: number; maxMhz: number }) =>
    !antenna.band || (band.minMhz <= antenna.band.maxMhz && antenna.band.minMhz <= band.maxMhz);
  const band = titleBands.length === 0 ? "absente du titre" : titleBands.some(bandOverlaps) ? "compatible" : "autre bande";

  const details = {
    brand,
    familyCoverage: Math.round(familyCoverage * 100) / 100,
    missingFamilyWords: missing,
    connector: connector?.label ?? "autre connecteur seulement",
    polarization: polarization?.label ?? "autre polarisation seulement",
    band,
    otherGeneration,
    ...(otherEdition.length ? { otherEdition } : {}),
  };
  // Not an antenna alone: a transmitter (a power rating) or a kit.
  const notAntenna = /\b\d+(?:\.\d+)?\s*(?:w|mw)\b/.test(normalizeQuote(title))
    ? "émetteur (puissance en W/mW), pas une antenne seule"
    : /\b(?:combo|kit|bundle)\b/.test(normalizeQuote(title))
      ? "kit ou combo, pas l'antenne seule"
      : undefined;
  const rejection = notAntenna
    ? notAntenna
    : !brand
    ? "marque absente du titre"
    : !connector
      ? "autre connecteur"
      : !polarization
        ? "autre polarisation"
        : band === "autre bande"
          ? "autre bande"
          : undefined;
  if (rejection) return { score: 0, decision: "discarded", details: { ...details, rejection } };

  const score = Math.round((0.5 * familyCoverage + connector!.score + polarization!.score) * 100) / 100;
  const exact =
    familyCoverage === 1 && connector!.label === "seul" && polarization!.label === "seul" && band !== "autre bande" && otherGeneration.length === 0 && otherEdition.length === 0;
  const decision = score >= AUTO_ATTACH_SCORE && exact ? "auto" : score >= VALIDATION_SCORE ? "to-validate" : "discarded";
  return { score, decision, details };
}
