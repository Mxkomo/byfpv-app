// Quote helpers of the semi-automatic review: locate a quote in the source
// text (for highlighting) and re-verify a reviewer's own quote with the same
// rule as the pipeline (present in the text, re-read by the field parser).

import { normalizeQuote, parseSpecQuote, type SpecQuoteField } from "../spec-quote-parsing/spec-quote-parsers";

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// Offsets of `quote` in `text`: exact match first, then case-insensitive with
// any run of whitespace / punctuation-free gaps tolerated between words.
export function locateQuote(text: string, quote: string): { start: number; end: number } | null {
  const trimmed = quote.trim();
  if (!trimmed) return null;

  const exact = text.indexOf(trimmed);
  if (exact >= 0) return { start: exact, end: exact + trimmed.length };

  const words = trimmed.split(/\s+/).map(escapeRegExp);
  const match = new RegExp(words.join("\\s+"), "i").exec(text);
  return match ? { start: match.index, end: match.index + match[0].length } : null;
}

export type QuoteContext = Readonly<{ before: string; quote: string; after: string; truncatedBefore: boolean; truncatedAfter: boolean }>;

export function quoteContext(text: string, start: number, end: number, radius = 100): QuoteContext {
  const from = Math.max(0, start - radius);
  const to = Math.min(text.length, end + radius);
  return {
    before: text.slice(from, start),
    quote: text.slice(start, end),
    after: text.slice(end, to),
    truncatedBefore: from > 0,
    truncatedAfter: to < text.length,
  };
}

function sameValue(a: unknown, b: unknown) {
  return JSON.stringify(a) === JSON.stringify(b);
}

// Unit words are not a label ("5800 MHz" has no label).
const UNIT_WORDS = new Set(["mhz", "ghz", "dbi", "mah", "kv"]);

// A label is a word of 3+ letters that is neither a unit nor a value word of
// the field (a word the field parser reads on its own: "RHCP", "IPEX"…).
function hasLabel(field: SpecQuoteField, quote: string) {
  return (quote.toLowerCase().match(/\p{L}{3,}/gu) ?? []).some(
    (word) => !UNIT_WORDS.has(word) && parseSpecQuote(field, word).kind === "none",
  );
}

function escapeNumber(value: number) {
  const [whole, decimals] = String(value).split(".");
  return decimals ? `${whole}[.,]${decimals}0*` : `${whole}(?:[.,]0+)?`;
}

// Every number and word of the value is written in the quote ("M5x13.2mm"
// states 5; "5800" is not stated by "d").
export function quoteStatesValue(value: unknown, quote: string): boolean {
  const text = quote.toLowerCase();
  if (typeof value === "number") return new RegExp(`(?<![\\d.,])${escapeNumber(value)}(?![\\d])`).test(text);
  if (typeof value === "string") return text.includes(value.toLowerCase());
  if (Array.isArray(value)) return value.every((item) => quoteStatesValue(item, quote));
  if (value && typeof value === "object") return Object.values(value).every((item) => quoteStatesValue(item, quote));
  return false;
}

export type ReviewerQuoteVerdict =
  | { verified: true }
  | {
      verified: false;
      reason: "quote-too-short" | "quote-not-found" | "quote-without-value" | "quote-not-read" | "quote-ambiguous" | "value-differs";
      parsed?: unknown;
    };

// A reviewer's own quote (pilots of 2026-10-05: "d", "RHCP" cut out of
// "LHCP/RHCP", "xz"). It must:
//   1. contain a label as well as the value ("Shaft Diameter: 5mm", not "5");
//   2. be present in the source text;
//   3. re-read to the value with the field parser — or, when the parser
//      cannot read it, at least write the value itself (the reviewer then
//      confirms it explicitly).
export function verifyReviewerQuote(input: {
  field: SpecQuoteField;
  value: unknown;
  quote: string;
  documentText: string;
}): ReviewerQuoteVerdict {
  const quote = input.quote.trim();
  if (!hasLabel(input.field, quote)) return { verified: false, reason: "quote-too-short" };
  if (!normalizeQuote(input.documentText).includes(normalizeQuote(quote))) {
    return { verified: false, reason: "quote-not-found" };
  }
  const parsed = parseSpecQuote(input.field, quote);
  if (parsed.kind === "none") {
    return quoteStatesValue(input.value, quote)
      ? { verified: false, reason: "quote-not-read" }
      : { verified: false, reason: "quote-without-value" };
  }
  if (parsed.kind === "ambiguous") return { verified: false, reason: "quote-ambiguous", parsed: parsed.values };
  return sameValue(parsed.value, input.value)
    ? { verified: true }
    : { verified: false, reason: "value-differs", parsed: parsed.value };
}
