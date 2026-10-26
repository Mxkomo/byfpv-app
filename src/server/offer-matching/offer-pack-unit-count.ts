// How many parts an offer's price buys, read from the listing title — only
// for the categories a build needs several of (propellers, motors: see
// src/features/builder/builder-quantities.ts). Never guessed: a title that
// names no count, or names several different ones (a multi-lot listing,
// "2/5/10 paires", whose listing price is the cheapest lot's), gives null,
// and so does a lot whose content isn't spelled out ("5 packs" of what?).
// The reviewer sets the rest in /review/offers.

import { normalizeQuote } from "../spec-quote-parsing/spec-quote-parsers";

export const PACK_UNIT_COUNT_CATEGORIES = new Set(["propeller", "motor"]);

const MAX_PACK_UNIT_COUNT = 1000;

function stripAccents(text: string) {
  return text.normalize("NFD").replace(/[̀-ͯ]/g, "");
}

export function parseOfferPackUnitCount(
  category: string,
  title: string | null | undefined,
): number | null {
  if (!PACK_UNIT_COUNT_CATEGORIES.has(category) || !title) return null;

  const text = stripAccents(normalizeQuote(title));
  // A lot of unspelled content: the count can't be read from the title.
  if (/\b\d+\s*(?:packs?|sets?|lots?|kits?)\b|\b(?:packs?|sets?|lots?) of \d+\b/.test(text)) {
    return null;
  }

  const counts = new Set<number>();
  const pairs = /\b(\d{1,3})\s*(?:paires?|pairs?|prs)\b/g;
  const pieces =
    /\b(\d{1,3})\s*(?:pcs|pc|psc|pieces?|pces?)\b|\blot de (\d{1,3})\b|\b(\d{1,3})\s*x\s*(?:moteurs?|motors?|helices?|propellers?|props?)\b/g;
  // "(10CW + 10CCW)", "2CW+2CCW": both directions together.
  const directions = /\b(\d{1,3})\s*cw\s*\+\s*(\d{1,3})\s*ccw\b/g;

  for (const match of text.matchAll(pairs)) counts.add(Number(match[1]) * 2);
  for (const match of text.matchAll(pieces)) {
    counts.add(Number(match[1] ?? match[2] ?? match[3]));
  }
  for (const match of text.matchAll(directions)) {
    counts.add(Number(match[1]) + Number(match[2]));
  }

  if (counts.size !== 1) return null;
  const [count] = [...counts];
  return count !== undefined && count >= 1 && count <= MAX_PACK_UNIT_COUNT
    ? count
    : null;
}
