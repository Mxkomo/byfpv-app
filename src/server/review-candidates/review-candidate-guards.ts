// The pipeline's guards, applied to what a reviewer asserts (antenna pilot,
// 2026-10-05: "RHCP" cut out of "Polarization：LHCP/RHCP" passed as verified).
//
//   quote line   the whole line holding the quote is re-read: a line stating
//                several values for the field ("LHCP/RHCP", "SMA/UFL/MMCX")
//                proves none of them, even confirmed; a line stating another
//                value contradicts the quote;
//   placement    for a correction: the verifier's checks after "the quote
//                says this value" (bounds, variant pinning, attribution
//                guards: other object, other section, page conflict…),
//                exactly as for a model claim (src/server/spec-quote-verification).

import { isShopifyProductUrl } from "../source-pages/shopify-product-text";
import { normalizeQuote, parseSpecQuote, type SpecQuoteField } from "../spec-quote-parsing/spec-quote-parsers";
import type { TargetIdentity } from "../spec-quote-verification/attribution-guards";
import { sameValue } from "../spec-quote-verification/fields";
import type { VerifiableDocument } from "../spec-quote-verification/verifiable-document";
import { CATEGORY_FIELDS } from "../spec-quote-verification/fields";
import { checkPlacement, pinVariantValue, selectParsers } from "../spec-quote-verification/verifier";
import type { ReviewCandidateCategory } from "./review-candidate-fields";
import type { ReviewCandidateDocument } from "./review-candidate-types";

// A stored source as the verifier reads it. A Shopify text starts with the
// product title; its variants are the STRUCTURED titles stored with it
// (product JSON), never rebuilt from the text.
export function verifiableDocument(document: ReviewCandidateDocument): VerifiableDocument {
  const shopify = isShopifyProductUrl(document.url);
  return {
    kind: shopify ? "shopify" : "html",
    status: document.httpStatus,
    title: shopify ? (document.text.split("\n")[0] ?? "") : "",
    text: document.text,
    ...(document.variantTitles?.length ? { shopify: { variants: document.variantTitles.map((title) => ({ title })) } } : {}),
  };
}

export function targetIdentity(identity: Record<string, unknown>): TargetIdentity | undefined {
  if (typeof identity.brand !== "string" || typeof identity.model !== "string") return undefined;
  return identity as unknown as TargetIdentity;
}

export type QuoteLineRejection = { reason: "quote-line-ambiguous" | "quote-line-differs"; parsed: unknown };

// Lines of the text that contain the quote (normalized), re-read whole.
export function checkQuoteLine(field: SpecQuoteField, value: unknown, quote: string, text: string): QuoteLineRejection | null {
  const needle = normalizeQuote(quote.split("\n")[0] ?? "");
  if (!needle) return null;
  for (const line of text.split("\n")) {
    if (!normalizeQuote(line).includes(needle)) continue;
    const parsed = parseSpecQuote(field, line);
    if (parsed.kind === "ambiguous") return { reason: "quote-line-ambiguous", parsed: parsed.values };
    if (parsed.kind === "value" && !sameValue(parsed.value, value)) return { reason: "quote-line-differs", parsed: parsed.value };
  }
  return null;
}

export function checkReviewerPlacement(input: {
  category: ReviewCandidateCategory;
  field: string;
  value: unknown;
  quote: string;
  document: ReviewCandidateDocument;
  identity: Record<string, unknown>;
}) {
  selectParsers("quote");
  return checkPlacement({
    category: input.category,
    field: input.field,
    value: input.value,
    quote: input.quote,
    doc: verifiableDocument(input.document),
    targetVariant: null,
    strict: true,
    identity: targetIdentity(input.identity),
  });
}

export type FieldStatement = Readonly<{ documentId: string; line: string; value: unknown }>;

// Lines of the stored sources that the field parser reads as ONE value for
// this field. On a field the pipeline found nothing for, a correction is only
// offered when such a line exists (antenna and motor pilots: values typed
// from images, translations or memory).
export function fieldStatements(field: SpecQuoteField, documents: readonly ReviewCandidateDocument[]): FieldStatement[] {
  return documents.flatMap((document) =>
    document.text.split("\n").flatMap((line) => {
      const parsed = parseSpecQuote(field, line);
      return parsed.kind === "value" ? [{ documentId: document.id, line: line.trim(), value: parsed.value }] : [];
    }),
  );
}

export type TargetVariantPin = Readonly<{ value: unknown; documentId: string; titles: readonly string[] }>;

// "Target variant" decision (after the antenna pilot: a right "rhcp" whose
// only quote was the option list "LHCP | RHCP"). On a variant-axis field, the
// value is read from a source's structured variant titles that match the
// target's variant key — never chosen by the reviewer. Every source with
// structured variants that pins the field must agree, and the pin must equal
// the target key's own value for the field when it has one.
export function targetVariantPin(input: {
  category: ReviewCandidateCategory;
  field: string;
  documents: readonly ReviewCandidateDocument[];
  identity: Record<string, unknown>;
}): TargetVariantPin | null {
  const definition = CATEGORY_FIELDS[input.category].find((candidate) => candidate.name === input.field);
  const key = targetIdentity(input.identity)?.variant;
  if (!definition?.variantAxis || !key || Object.keys(key).length === 0) return null;
  selectParsers("quote");
  const pins = input.documents.flatMap((document) => {
    const pin = document.variantTitles?.length ? pinVariantValue(input.category, input.field, document.variantTitles, key) : null;
    return pin ? [{ value: pin.value, documentId: document.id, titles: pin.titles }] : [];
  });
  const first = pins[0];
  if (!first || pins.some((pin) => !sameValue(pin.value, first.value))) return null;
  if (input.field in key && !sameValue(key[input.field], first.value)) return null;
  return first;
}

