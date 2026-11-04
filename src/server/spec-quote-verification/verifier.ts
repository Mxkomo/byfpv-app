// Deterministic verifier (design report §3.3). The model only proposes
// {value, quote}; a value is accepted only if:
//   1. presence  — the normalized quote is a substring of the normalized
//                  downloaded text;
//   2. recompute — the field parser, run on the quote ALONE, returns exactly
//                  the claimed value (legacy title extractor, or the
//                  per-field quote parsers of src/server/spec-quote-parsing;
//                  a quote stating several values is rejected);
//   3. bounds    — the value is inside the field's plausibility range;
//   4. variant   — (strict mode, variant-axis fields only) the value is pinned
//                  to the target variant: through the structured Shopify
//                  variant title when the axis is a Shopify option, otherwise
//                  the page must not mention several values for that axis.
// Any failure turns the value into null, with the reason kept.

import {
  extractProductSpecs,
  normalizeProductSpecText,
} from "../product-spec-extraction/product-spec-extractor";
import type { SupportedProductSpecCategory } from "../product-spec-extraction/product-spec-types";
import { parseSpecQuote, type SpecQuoteField } from "../spec-quote-parsing/spec-quote-parsers";
import { checkAttribution, type GuardReason, type TargetIdentity } from "./attribution-guards";
import type { VerifiableDocument } from "./verifiable-document";
import { CATEGORY_FIELDS, sameValue, type EvalCategory, type FieldDef } from "./fields";

export type Claim = {
  field: string;
  value: unknown;
  quote: string | null;
};

export type RejectReason =
  | "no-claim"
  | "quote-missing"
  | "quote-not-found"
  | "recompute-failed"
  | "recompute-mismatch"
  | "quote-ambiguous"
  | "out-of-bounds"
  | "variant-unresolved"
  | "variant-mismatch"
  | "variant-axis-ambiguous";

export type Verdict =
  | { accepted: true; value: unknown }
  | { accepted: false; reason: RejectReason | GuardReason; parsed?: unknown };

// "legacy": the AliExpress-title extractor (spec-rules); "quote": the
// per-field quote parsers of src/server/spec-quote-parsing.
export type ParserSet = "legacy" | "quote";

let activeParsers: ParserSet = "legacy";

export function selectParsers(parsers: ParserSet) {
  activeParsers = parsers;
}

export function parseFieldDetailed(
  category: EvalCategory,
  field: string,
  text: string,
): { value: unknown } | { ambiguous: unknown[] } | null {
  if (activeParsers === "quote") {
    const result = parseSpecQuote(field as SpecQuoteField, text);
    if (result.kind === "value") return { value: result.value };
    if (result.kind === "ambiguous") return { ambiguous: result.values };
    return null;
  }
  const value = legacyParseField(category, field, text);
  return value === undefined ? null : { value };
}

export function parseField(category: EvalCategory, field: string, text: string): unknown {
  const result = parseFieldDetailed(category, field, text);
  return result && "value" in result ? result.value : undefined;
}

function legacyParseField(category: EvalCategory, field: string, text: string): unknown {
  const result = extractProductSpecs({
    category: category as SupportedProductSpecCategory,
    title: text,
    rawPayload: {},
  });
  // A category the title extractor does not know (the whoop AIO board):
  // no value, never a crash.
  const specs = (result?.specs ?? {}) as Record<string, { value: unknown } | undefined>;

  return specs[field]?.value;
}

function inBounds(def: FieldDef, value: unknown) {
  if (!def.bounds) return true;
  if (def.jsonType === "mount" && value && typeof value === "object") {
    const mount = value as { widthMm?: number; heightMm?: number };
    return [mount.widthMm, mount.heightMm].every((side) => typeof side === "number" && side >= def.bounds![0] && side <= def.bounds![1]);
  }
  if (typeof value !== "number") return true;
  return value >= def.bounds[0] && value <= def.bounds[1];
}

// Distinct values the page mentions for one field, segment by segment
// (lines, and list separators "/", "|", ","), so that a range listing like
// "1855KV / 2755KV" counts as two values.
export function pageMentionedValues(category: EvalCategory, field: string, text: string) {
  const values: unknown[] = [];

  for (const segment of text.split(/[\n/|,]+/)) {
    if (!segment.trim()) continue;
    const result = parseFieldDetailed(category, field, segment);
    const found = !result ? [] : "value" in result ? [result.value] : result.ambiguous;

    for (const value of found) {
      if (!values.some((known) => sameValue(known, value))) values.push(value);
    }
  }

  return values;
}

// The value a field takes on the target's variant, read from the source's
// STRUCTURED variant titles (Shopify product JSON): the variants whose titles
// match the target's variant key (each key field either absent from the title
// or equal; at least one present) must all give the same value for the field.
// Null when no variant matches or they disagree. Used by the verifier and by
// the review tool's "target variant" decision.
export function pinVariantValue(
  category: EvalCategory,
  field: string,
  variantTitles: readonly string[],
  key: Record<string, unknown>,
): { value: unknown; titles: string[] } | null {
  const entries = Object.entries(key);
  const matching = variantTitles.filter(
    (title) =>
      entries.every(([keyField, expected]) => {
        const parsed = parseField(category, keyField, title);
        return parsed === undefined || sameValue(parsed, expected);
      }) && entries.some(([keyField]) => parseField(category, keyField, title) !== undefined),
  );
  const pinned = matching.map((title) => parseField(category, field, title));
  if (matching.length === 0 || pinned.some((value) => value === undefined || !sameValue(value, pinned[0]))) return null;
  return { value: pinned[0], titles: matching };
}

function variantCheck(
  category: EvalCategory,
  def: FieldDef,
  claimed: unknown,
  doc: VerifiableDocument,
  targetVariant: string | null,
  identity?: TargetIdentity,
): Verdict | null {
  const variants = doc.shopify?.variants ?? [];

  if (variants.length > 1) {
    const axisValues = variants.map((variant) => parseField(category, def.name, variant.title));

    if (axisValues.some((value) => value !== undefined)) {
      const normalizedHint = targetVariant ? normalizeProductSpecText(targetVariant) : null;
      const target = variants.find(
        (variant) => normalizeProductSpecText(variant.title) === normalizedHint,
      );

      if (!target && identity?.variant) {
        // No single variant named by the model: keep the variants whose
        // titles match the target's own variant key; they must all give the
        // same value for this field.
        const pin = pinVariantValue(category, def.name, variants.map((variant) => variant.title), identity.variant);
        return pin && sameValue(pin.value, claimed) ? null : { accepted: false, reason: "variant-unresolved" };
      }

      if (!target) return { accepted: false, reason: "variant-unresolved" };

      const pinned = parseField(category, def.name, target.title);

      return sameValue(pinned, claimed)
        ? null
        : { accepted: false, reason: "variant-mismatch", parsed: pinned };
    }
  }

  const mentioned = pageMentionedValues(category, def.name, doc.text);

  return mentioned.length > 1
    ? { accepted: false, reason: "variant-axis-ambiguous", parsed: mentioned }
    : null;
}

// Everything after "the quote says this value": bounds, variant pinning
// (strict mode, variant-axis fields) and the attribution guards (when the
// target identity is given). Shared with the review tool, which runs it on a
// reviewer's own quote (src/server/review-candidates/review-candidate-guards.ts).
export function checkPlacement(input: {
  category: EvalCategory;
  field: string;
  value: unknown;
  quote: string;
  doc: VerifiableDocument;
  targetVariant: string | null;
  strict: boolean;
  identity?: TargetIdentity;
}): (Verdict & { accepted: false }) | null {
  const def = CATEGORY_FIELDS[input.category].find((candidate) => candidate.name === input.field);
  if (!def) throw new Error(`unknown field ${input.category}.${input.field}`);
  const { value } = input;

  if (!inBounds(def, value)) return { accepted: false, reason: "out-of-bounds", parsed: value };

  if (input.strict && def.variantAxis) {
    const rejection = variantCheck(input.category, def, value, input.doc, input.targetVariant, input.identity);
    if (rejection && !rejection.accepted) return rejection;
  }

  if (input.identity) {
    const guard = checkAttribution({
      category: input.category,
      field: def.name,
      value,
      quote: input.quote,
      doc: input.doc,
      identity: input.identity,
    });
    if (!guard.ok) return { accepted: false, reason: guard.reason, parsed: value };
  }

  return null;
}

export function verifyClaim(input: {
  category: EvalCategory;
  claim: Claim;
  doc: VerifiableDocument;
  targetVariant: string | null;
  strict: boolean;
  // When given: also run the attribution guards (attribution-guards.ts).
  identity?: TargetIdentity;
}): Verdict {
  const { category, claim, doc } = input;
  const def = CATEGORY_FIELDS[category].find((candidate) => candidate.name === claim.field);

  if (!def) throw new Error(`unknown field ${category}.${claim.field}`);
  if (claim.value === null || claim.value === undefined) {
    return { accepted: false, reason: "no-claim" };
  }
  if (!claim.quote?.trim()) return { accepted: false, reason: "quote-missing" };

  const normalizedQuote = normalizeProductSpecText(claim.quote);

  if (!normalizedQuote || !normalizeProductSpecText(doc.text).includes(normalizedQuote)) {
    return { accepted: false, reason: "quote-not-found" };
  }

  const detailed = parseFieldDetailed(category, def.name, claim.quote);

  if (!detailed) return { accepted: false, reason: "recompute-failed" };
  if ("ambiguous" in detailed) {
    return { accepted: false, reason: "quote-ambiguous", parsed: detailed.ambiguous };
  }
  const parsed = detailed.value;
  if (!sameValue(parsed, claim.value)) {
    return { accepted: false, reason: "recompute-mismatch", parsed };
  }
  const placement = checkPlacement({ ...input, field: def.name, value: parsed, quote: claim.quote });
  if (placement) return placement;

  // The accepted value is the parser's, never the model's.
  return { accepted: true, value: parsed };
}
