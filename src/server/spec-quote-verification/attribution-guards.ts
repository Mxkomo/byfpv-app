// Attribution guards (prototype report §6). The verifier proves that a value
// is WRITTEN on the page; these guards check that it is written ABOUT THE
// TARGET. All deterministic, from the claim, the page and the target's
// identity (brand, model, configuration, version, variant key) — which the
// pipeline knows before extraction (it comes from the list of targets).
//
//   1. page-invalid          login / empty / "page does not exist" page, or a
//                            page that never names the target model;
//   2. contradicts-target    the value contradicts the target's own variant
//                            key (KV, connector, gyro…);
//   3. other-version         the quote is scoped to another board version
//                            ("MPU6000 (V1.3)" for a V1.5 target);
//   4. other-product-section on a multi-product page ("Product Name:" /
//                            "Model:" lines), the quote is not in the section
//                            of the product that best matches the target;
//   5. parallel-section      the same label carries different values in
//                            parallel sections ("Freestyle Specifications" vs
//                            "Race Specifications") and the quote is not in the
//                            section whose heading best matches the target;
//   6. page-conflict         another labelled line of the (resolved) section
//                            gives the field a different or unresolved value
//                            (frame format included: a page saying both
//                            "Deadcat Design" and "True-X configuration");
//   7. other-object          the quote is about another object of the page:
//                            a box-contents line ("1 x MMCX Dipole Antenna")
//                            or a recommended/related-products section that
//                            does not name the target, or a sentence about a
//                            kit / combo / compatible product that does not
//                            name the target ("Avatar HD Nano Kit V3 … 500mw").

import { normalizeQuote, parseSpecQuote, type SpecQuoteField } from "../spec-quote-parsing/spec-quote-parsers";
import type { VerifiableDocument } from "./verifiable-document";
import { CATEGORY_FIELDS, sameValue, type EvalCategory } from "./fields";

export type TargetIdentity = {
  brand: string;
  model: string;
  configuration?: string;
  version?: string;
  variant?: Record<string, unknown>;
};

export type GuardReason =
  | "page-invalid"
  | "contradicts-target"
  | "other-version"
  | "other-product-section"
  | "parallel-section"
  | "page-conflict"
  | "other-object";

const INVALID_PAGE = /please log ?in\W+redirect|this page does not exist|page not found|enable javascript to/;
const PRODUCT_LINE = /^(?:product name|model|name)\s*:/;
// Box contents: "1 x …", "2x …", "… x1", or under an "Includes" heading.
const PACKAGE_LINE = /^\s*\d+\s*(?:x|pcs?)\b|^\s*x\s*\d+\b|^[^:]*\bx\s*\d+\s*$|^\s*(?:includes?|included|package(?: included| includes)?|packing list|in the box)\s*:/;
// Box contents and other-product sections, in English and in the French and
// German of the retailers the terms audit allows (studiosport.fr,
// fpv24.com), plus the "Related posts" of a WordPress manufacturer site
// (happymodel.cn).
const PACKAGE_HEADING =
  /^\W*(?:includes?|included|package(?: included| includes| contents)?|packing list|in the box|delivery list|what'?s in the box|contenu du (?:produit|colis|pack)|lieferumfang)\b/;
const OTHER_PRODUCTS_HEADING =
  /^\W*(?:recommended|related (?:products?|posts?)|you may also like|frequently bought|customers also|nous vous recommandons|vous aimerez aussi|produits? (?:associés|similaires)|wird gerne gekauft mit|das könnte (?:dich|sie) auch interessieren|ähnliche produkte)/;
// Headings that open the target's own description or specifications: they
// end an other-product or box-contents section.
const OWN_SECTION_HEADING =
  /^\W*(?:specifications?|spécifications|caractéristiques|technische spezifikationen|spezifikationen|produktbeschreibung|description|features|points forts)\b/;
// The noun of each category: a box-contents line naming it is about the
// target itself ("1 x MMCX 5.8Ghz Antenna" on an antenna page).
const CATEGORY_NOUN: Record<EvalCategory, RegExp> = {
  "video-antenna": /\bantenna\b/,
  "video-transmitter": /\bvtx\b|video transmitter/,
  motor: /\bmotor\b/,
  frame: /\bframe\b/,
  "flight-controller": /flight controller|\bfc\b/,
  esc: /\besc\b/,
  aio: /\baio\b|flight controller|\bfc\b|\bboard\b/,
};
const OTHER_PRODUCT_SENTENCE =
  /\bkit\b|\bcombo\b|\bbundle\b|\bcompatible with\b|\bworks? with\b|\bpair(?:ed)? with\b|\bmatch(?:es|ed)? with\b|\bperfectly match|\bfrequently bought\b|\byou may also like\b|\brelated products?\b/;
const VERSION = /\bv(\d{1,2}\.\d{1,2}|\d)\b/g;

// Lines whose label says they state this field (only fields that are not a
// variant axis: variant axes are handled by the variant check).
const FIELD_LABELS: Partial<Record<string, RegExp>> = {
  outputPowerMw: /\bpower\b(?!\s*(?:input|supply|consumption|in\b))/,
  vtxOutputPowerMw: /\bpower\b(?!\s*(?:input|supply|consumption|in\b))/,
  ductDiameterMm: /\bprop(?:eller)?s?\b|\bducts?\b/,
  wheelbaseMm: /\bwheelbase\b|\bempattement\b|\bradstand\b|\bdistance moteur à moteur\b|\bmotor[\s-]to[\s-]motor\b/,
  frameWeightGrams: /\bweight\b|\bpoids\b|\bgewicht\b/,
  continuousCurrentA: /\bcontinuous\b|\bcont\.?\s*current\b/,
  burstCurrentA: /\bburst\b|\bpeak\b/,
  shaftDiameterMm: /\bshaft\b/,
  // A title's "5.8G" does not prove the band when a labelled line states
  // another range ("Band Width: 5.5G~6GHz").
  frequencyRangeMhz: /\bfrequen|\bband\s*-?\s*width\b|\bbandwidth\b/,
  mcu: /\bmcu\b|\bprocessor\b/,
  supportedPropSizeIn: /\bprop(?:eller)?s?\b/,
  inputCellMin: /\d\s*s?\s*(?:-|~|to)\s*\d+\s*s\b/,
  inputCellMax: /\d\s*s?\s*(?:-|~|to)\s*\d+\s*s\b/,
  frameFormat: /\bdead\s*-?\s*cat\b|\btrue\s*-?\s*x\b|\bsquashed\s*-?\s*x\b|\bcinewhoop\b/,
};

// Fields where a line listing SEVERAL values is a list of options (a
// switchable "Squashed X / Deadcat" frame), not a contradiction: only a line
// stating one different value is a conflict.
const LIST_IS_NOT_CONFLICT = new Set(["frameFormat"]);

function tokens(value: string) {
  return normalizeQuote(value)
    .split(/[^a-z0-9.]+/)
    .map((token) => token.replace(/^\.+|\.+$/g, ""))
    .filter(Boolean);
}

function hasToken(text: string, token: string) {
  return new RegExp(`(?:^|[^a-z0-9])${token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`).test(text);
}

function targetTokens(identity: TargetIdentity) {
  return new Set(
    tokens([identity.brand, identity.model, identity.configuration ?? "", identity.version ?? ""].join(" ")),
  );
}

function overlap(line: string, target: Set<string>) {
  return new Set(tokens(line).filter((token) => target.has(token))).size;
}

function versionsIn(text: string) {
  return [...normalizeQuote(text).matchAll(VERSION)].map((match) => match[1]!);
}

function otherVersion(text: string, identity: TargetIdentity) {
  if (!identity.version) return false;
  const target = versionsIn(identity.version)[0];
  const found = versionsIn(text);
  return found.length > 0 && !found.includes(target!);
}

// Drops the comma-separated parts of a line that are scoped to another
// version, so "MPU6000 (V1.3), ICM-42688-P (V1.5)" reads as the V1.5 part.
function forTargetVersion(line: string, identity: TargetIdentity) {
  if (!identity.version) return line;
  return line
    .split(",")
    .filter((part) => !otherVersion(part, identity))
    .join(",");
}

// Writing of numbers and units, for naming the target only: "5.8 GHz",
// "5.8G", "5G8" → "5.8ghz"; "85 mm" → "85mm"; "90°", "90 deg", "90 degree"
// → "90deg". Nothing else is normalized (connectors, polarizations and words
// are compared as written).
function namingText(value: string) {
  return normalizeQuote(value)
    .replace(/\b(\d)g(\d)\b/g, "$1.$2ghz")
    .replace(/\b(\d+(?:\.\d+)?)\s*(?:ghz|g)\b/g, "$1ghz")
    .replace(/\b(\d+(?:\.\d+)?)\s*mhz\b/g, "$1mhz")
    .replace(/\b(\d+(?:\.\d+)?)\s*mm\b/g, "$1mm")
    .replace(/\b(\d+)\s*(?:°|-?\s*deg(?:rees?)?\b\.?)/g, "$1deg ");
}

// A model token is written on the page as is, or — for a frequency with a
// decimal ("5.8ghz") — as the bare decimal "5.8". A bare integer never stands
// for a number with a unit (a price "16,90 €" is not "90°").
function namesToken(text: string, token: string) {
  if (hasToken(text, token)) return true;
  const frequency = /^(\d+\.\d+)ghz$/.exec(token);
  return frequency ? new RegExp(`(?:^|[^a-z0-9.])${frequency[1]!.replace(".", "\\.")}(?![0-9a-z])`).test(text) : false;
}

function namesModel(text: string, identity: TargetIdentity) {
  const normalized = namingText(text);
  const model = namingText(identity.model);
  return tokens(model).every((token) => namesToken(normalized, token)) || compact(normalized).includes(compact(model));
}

export function pageValidity(doc: VerifiableDocument, identity: TargetIdentity) {
  const text = normalizeQuote(doc.text);
  if (doc.status !== 200 || INVALID_PAGE.test(text)) return false;
  // A structured Shopify product whose own title names the target is a real
  // product page, however short (specs often only in images).
  if (doc.kind === "shopify" && doc.title && namesTarget(doc.title, identity)) return true;
  if (text.length < 60) return false;
  // Every model token must be written, either as a word or glued to its
  // neighbours ("Mamba MK4 F405 Mini" is written "MK4 F405MINI").
  return namesModel(doc.text, identity);
}

function compact(value: string) {
  return normalizeQuote(value).replace(/[^a-z0-9.]+/g, "");
}

// The text names the target model (every model token, or the model glued).
function namesTarget(text: string, identity: TargetIdentity) {
  return namesModel(text, identity);
}

function sentenceAround(line: string, needle: string) {
  const sentences = line.split(/(?<=[.!?])\s+/);
  return sentences.find((sentence) => sentence.includes(needle)) ?? line;
}

// Nearest preceding heading line: short, no colon or ending with a colon.
function sectionHeadingOf(lines: string[], index: number) {
  for (let i = index - 1; i >= 0; i -= 1) {
    const line = lines[i]!;
    if (line.length >= 2 && line.length <= 40 && (!line.includes(":") || /:\s*$/.test(line))) return line;
  }
  return "";
}

// Nearest preceding line that is a KNOWN section heading (other products,
// box contents, or the target's own specifications), however many product
// names, prices or dates lie in between ("Related posts" then a title, then
// "10/09/2025", then another title).
function knownSectionOf(lines: string[], index: number) {
  for (let i = index - 1; i >= 0; i -= 1) {
    const line = lines[i]!.trim();
    if (line.length > 60) continue;
    if (OTHER_PRODUCTS_HEADING.test(line) || PACKAGE_HEADING.test(line) || OWN_SECTION_HEADING.test(line)) return line;
  }
  return "";
}

function isAboutOtherObject(
  lines: string[],
  index: number,
  needle: string,
  identity: TargetIdentity,
  category: EvalCategory,
) {
  const line = lines[index]!;
  const heading = sectionHeadingOf(lines, index);
  // A line that names the target is about the target, even in the box
  // contents ("1x Rush FPV Max Solo … VTX w/ Smart Audio - MMCX").
  if (namesTarget(line, identity)) return false;
  const section = knownSectionOf(lines, index);
  if (PACKAGE_LINE.test(line) || PACKAGE_HEADING.test(heading) || PACKAGE_HEADING.test(section)) return !CATEGORY_NOUN[category].test(line);
  if (OTHER_PRODUCTS_HEADING.test(heading) || OTHER_PRODUCTS_HEADING.test(section)) return true;
  return OTHER_PRODUCT_SENTENCE.test(sentenceAround(line, needle));
}

function lineLabel(line: string) {
  const colon = line.indexOf(":");
  return colon > 0 && colon <= 40 ? line.slice(0, colon).trim() : null;
}

// Nearest preceding heading-like line (short, no colon).
function headingOf(lines: string[], index: number) {
  for (let i = index - 1; i >= 0; i -= 1) {
    const line = lines[i]!;
    if (line.length >= 2 && line.length <= 40 && !line.includes(":")) return line;
  }
  return "";
}

function bestStrictly<T>(items: T[], score: (item: T) => number) {
  const scored = items.map((item) => ({ item, score: score(item) }));
  const top = Math.max(...scored.map((entry) => entry.score));
  const winners = scored.filter((entry) => entry.score === top);
  return top > 0 && winners.length === 1 ? winners[0]!.item : null;
}

// Another line agrees with the value when it states the same one — or, for
// a frequency range, a single frequency inside it ("4.9 GHz frequency" does
// not contradict "Bandwidth: 4.9GHz~5.3GHz"). The reverse still conflicts: a
// title's single "5.8G" is not the band when a line states a range.
function agreesWith(field: string, lineValue: unknown, value: unknown) {
  if (sameValue(lineValue, value)) return true;
  if (field !== "frequencyRangeMhz") return false;
  const line = lineValue as { minMhz: number; maxMhz: number };
  const range = value as { minMhz: number; maxMhz: number };
  return line.minMhz === line.maxMhz && line.minMhz >= range.minMhz && line.minMhz <= range.maxMhz;
}

export function checkAttribution(input: {
  category: EvalCategory;
  field: string;
  value: unknown;
  quote: string;
  doc: VerifiableDocument;
  identity: TargetIdentity;
}): { ok: true } | { ok: false; reason: GuardReason } {
  const { field, value, quote, doc, identity } = input;
  const def = CATEGORY_FIELDS[input.category].find((candidate) => candidate.name === field)!;
  const target = targetTokens(identity);

  // 1. page validity
  if (!pageValidity(doc, identity)) return { ok: false, reason: "page-invalid" };

  // 2. target variant key
  if (identity.variant && field in identity.variant && !sameValue(identity.variant[field], value)) {
    return { ok: false, reason: "contradicts-target" };
  }

  // 3. other version
  if (otherVersion(quote, identity)) return { ok: false, reason: "other-version" };

  const lines = doc.text.split("\n").map((line) => normalizeQuote(line));
  const needle = normalizeQuote(quote.split("\n")[0]!);
  const occurrences = lines.flatMap((line, index) => (line.includes(needle) ? [index] : []));
  if (occurrences.length === 0) return { ok: true }; // multi-line quote: presence already checked

  // 4. multi-product page
  const productLines = lines.flatMap((line, index) => (PRODUCT_LINE.test(line) ? [index] : []));
  let allowed: (index: number) => boolean = () => true;
  if (new Set(productLines.map((index) => lines[index])).size >= 2) {
    const best = bestStrictly(productLines, (index) => overlap(lines[index]!.replace(PRODUCT_LINE, ""), target));
    const sectionOf = (index: number) => [...productLines].reverse().find((start) => start <= index) ?? null;
    const otherNames = productLines.filter((index) => index !== best).flatMap((index) => tokens(lines[index]!));
    allowed = (index: number) => {
      const section = sectionOf(index);
      if (section === null) {
        // Before any product section: only if the quote names the target
        // with a token no other product line has.
        return tokens(lines[index]!).some((token) => target.has(token) && !otherNames.includes(token));
      }
      return best !== null && section === best;
    };
    if (!occurrences.some(allowed)) return { ok: false, reason: "other-product-section" };
  }

  // 5. parallel sections for the quote's label
  const quoteLines = occurrences.filter(allowed);
  const label = lineLabel(lines[quoteLines[0]!]!);
  if (label) {
    const sameLabel = lines.flatMap((line, index) => (lineLabel(line) === label ? [index] : []));
    const values = sameLabel.map((index) => parseSpecQuote(field as SpecQuoteField, lines[index]!));
    const distinct = values.filter((result) => result.kind === "value").map((result) => (result.kind === "value" ? result.value : null));
    const differing = distinct.some((candidate) => !sameValue(candidate, distinct[0]));
    if (differing) {
      const best = bestStrictly(sameLabel, (index) => overlap(headingOf(lines, index), target));
      if (best === null || !quoteLines.includes(best)) return { ok: false, reason: "parallel-section" };
      allowed = (index: number) => headingOf(lines, index) === headingOf(lines, best);
    }
  }

  // 7. other object of the page (on the occurrences still allowed; checked
  // before the conflict rule, which only looks at the other lines)
  const candidateLines = occurrences.filter(allowed);
  if (candidateLines.length > 0 && candidateLines.every((index) => isAboutOtherObject(lines, index, needle, identity, input.category))) {
    return { ok: false, reason: "other-object" };
  }

  // 6. page conflict (non variant-axis fields)
  const labelPattern = FIELD_LABELS[field];
  if (labelPattern && !def.variantAxis) {
    for (let index = 0; index < lines.length; index += 1) {
      if (occurrences.includes(index) || !allowed(index)) continue;
      // A line about another object (accessory, recommended part) cannot
      // contradict the target.
      if (isAboutOtherObject(lines, index, lines[index]!, identity, input.category)) continue;
      const line = forTargetVersion(lines[index]!, identity);
      if (!labelPattern.test(line)) continue;
      const result = parseSpecQuote(field as SpecQuoteField, line);
      const ambiguousConflicts = result.kind === "ambiguous" && !LIST_IS_NOT_CONFLICT.has(field);
      if (ambiguousConflicts || (result.kind === "value" && !agreesWith(field, result.value, value))) {
        return { ok: false, reason: "page-conflict" };
      }
    }
  }

  return { ok: true };
}
