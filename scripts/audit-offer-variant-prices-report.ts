// Judging and report of scripts/audit-offer-variant-prices.ts (pure: no I/O).
//
// For each published offer, the listing's variants are split by
// judgeVariantForItem (variant-axes.ts) into the item's own variants and the
// others (another item of the family, another edition, an accessory, another
// lot size). Outcome:
//   ok                   the published price is the price of one of the item's
//                        variants;
//   other-variant-price  the published price is only the price of a variant
//                        that is NOT the item (the Cherry II case: 7.29 € =
//                        "2 pcs anti-slip");
//   no-item-variant      no variant of the listing is the item;
//   price-not-in-listing the item's variants exist but none has the published
//                        price (price changed since the last refresh, or a
//                        lot price);
//   listing-missing      SKU API 15/405: listing gone or not promotable;
//   api-error / not-fetched / unknown-item.

import { parseOfferPackUnitCount, PACK_UNIT_COUNT_CATEGORIES } from "../src/server/offer-matching/offer-pack-unit-count";
import { judgeVariantForItem } from "../src/server/offer-matching/variant-axes";
import type { AliExpressSkuVariant } from "../src/server/aliexpress/aliexpress-sku";
import type { CachedSkuAnswer, CloudTarget } from "./audit-offer-variant-prices";

export type AuditOffer = {
  kind: "component" | "bundle";
  id: string;
  targetId: string;
  externalProductId: string;
  priceAmount: string | null;
  priceCurrency: string | null;
  packUnitCount: number | null;
  observedAt: string;
};

export type AuditOutcome =
  | "ok"
  | "other-variant-price"
  | "no-item-variant"
  | "price-not-in-listing"
  | "listing-missing"
  | "api-error"
  | "not-fetched"
  | "unknown-item";

type JudgedVariant = { variant: AliExpressSkuVariant; verdict: "match" | "other" | "excluded"; reasons: string[] };

export type AuditRow = {
  offer: AuditOffer;
  target: CloudTarget | null;
  outcome: AuditOutcome;
  variantCount: number;
  itemVariants: JudgedVariant[];
  /** Variants whose price is the published one. */
  priceOwners: JudgedVariant[];
  others: JudgedVariant[];
};

const PACK_CATEGORIES = new Set<string>(PACK_UNIT_COUNT_CATEGORIES);
const samePrice = (a: string | null, b: string | null) => a !== null && b !== null && Math.abs(Number(a) - Number(b)) < 0.005;

function lotOf(category: string, label: string) {
  if (PACK_CATEGORIES.has(category)) return parseOfferPackUnitCount(category, label);
  const pieces = /\b(\d{1,2})\s*(?:pcs|pc|pieces|psc)\b/i.exec(label);
  return pieces ? Number(pieces[1]) : null;
}

function judge(target: CloudTarget, offer: AuditOffer, variant: AliExpressSkuVariant): JudgedVariant {
  const judgement = judgeVariantForItem(target, variant.label);
  const reasons = [...judgement.reasons];
  let verdict = judgement.verdict;
  // Lot size: the offer's own when known, else one unit outside the pack
  // categories (an antenna sold "2pcs" is another price).
  const lot = lotOf(target.category, variant.label);
  const expected = offer.packUnitCount ?? (PACK_CATEGORIES.has(target.category) ? null : 1);
  if (lot !== null && expected !== null && lot !== expected && verdict !== "excluded") {
    verdict = "other";
    reasons.push(`lot de ${lot} ≠ ${expected}`);
  }
  return { variant, verdict, reasons };
}

export function auditOffers(input: {
  offers: readonly AuditOffer[];
  targets: ReadonlyMap<string, CloudTarget>;
  answers: ReadonlyMap<string, CachedSkuAnswer | null>;
}): AuditRow[] {
  return input.offers.map((offer) => {
    const target = input.targets.get(offer.targetId) ?? null;
    const answer = input.answers.get(offer.externalProductId) ?? null;
    const empty = { variantCount: 0, itemVariants: [], priceOwners: [], others: [] };
    if (!target) return { offer, target, outcome: "unknown-item", ...empty };
    if (!answer) return { offer, target, outcome: "not-fetched", ...empty };
    if (answer.status === "missing") return { offer, target, outcome: "listing-missing", ...empty };
    if (answer.status === "error") return { offer, target, outcome: "api-error", ...empty };

    const judged = answer.listing.variants.map((variant) => judge(target, offer, variant));
    const itemVariants = judged.filter((entry) => entry.verdict === "match");
    const others = judged.filter((entry) => entry.verdict !== "match");
    const priceOwners = judged.filter((entry) => samePrice(entry.variant.salePrice, offer.priceAmount));
    const outcome: AuditOutcome = itemVariants.some((entry) => samePrice(entry.variant.salePrice, offer.priceAmount))
      ? "ok"
      : itemVariants.length === 0
        ? "no-item-variant"
        : priceOwners.length > 0
          ? "other-variant-price"
          : "price-not-in-listing";
    return { offer, target, outcome, variantCount: judged.length, itemVariants, priceOwners, others };
  });
}

const OUTCOME_LABELS: Record<AuditOutcome, string> = {
  ok: "prix d'une variante de la fiche",
  "other-variant-price": "prix d'une AUTRE variante (accessoire, autre fiche, autre lot)",
  "no-item-variant": "aucune variante de l'annonce n'est la fiche",
  "price-not-in-listing": "variantes de la fiche présentes, aucune au prix publié",
  "listing-missing": "annonce absente de l'API SKU (15/405)",
  "api-error": "erreur API",
  "not-fetched": "non collectée",
  "unknown-item": "fiche non lisible avec la clé publique",
};

function euros(value: string | null) {
  return value === null ? "—" : `${Number(value).toFixed(2).replace(".", ",")} €`;
}

function range(entries: readonly JudgedVariant[]) {
  const prices = entries.map((entry) => Number(entry.variant.salePrice)).filter(Number.isFinite);
  if (!prices.length) return "—";
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  return min === max ? euros(String(min)) : `${euros(String(min))} – ${euros(String(max))}`;
}

function cell(text: string) {
  return text.replace(/\|/g, "\\|");
}

function describe(entry: JudgedVariant) {
  return `« ${entry.variant.label || "(sans libellé)"} » ${euros(entry.variant.salePrice)}${entry.reasons.length ? ` (${entry.reasons.join(", ")})` : ""}`;
}

export function formatAuditReport(rows: readonly AuditRow[]) {
  const count = (outcome: AuditOutcome) => rows.filter((row) => row.outcome === outcome).length;
  const lines: string[] = [];
  lines.push("| Résultat | Offres |", "|---|---|");
  for (const outcome of Object.keys(OUTCOME_LABELS) as AuditOutcome[]) lines.push(`| ${OUTCOME_LABELS[outcome]} | ${count(outcome)} |`);
  lines.push("");

  const section = (outcome: AuditOutcome, title: string, columns: string[], render: (row: AuditRow) => string[]) => {
    const selected = rows
      .filter((row) => row.outcome === outcome)
      .sort((a, b) => `${a.target?.category}${a.target?.slug}`.localeCompare(`${b.target?.category}${b.target?.slug}`));
    if (!selected.length) return;
    lines.push(`### ${title} (${selected.length})`, "", `| ${columns.join(" | ")} |`, `|${columns.map(() => "---").join("|")}|`);
    for (const row of selected) lines.push(`| ${render(row).map(cell).join(" | ")} |`);
    lines.push("");
  };
  const base = (row: AuditRow) => [
    `${row.target?.category ?? "?"}`,
    `\`${row.target?.slug ?? row.offer.targetId}\`${row.offer.packUnitCount ? ` (lot ${row.offer.packUnitCount})` : ""}`,
    `\`${row.offer.externalProductId}\``,
    euros(row.offer.priceAmount),
  ];

  section(
    "other-variant-price",
    "Prix publié = prix d'une autre variante",
    ["Catégorie", "Fiche", "Annonce", "Publié", "Variante(s) à ce prix", "Variantes de la fiche"],
    (row) => [...base(row), row.priceOwners.map(describe).join(" ; "), `${row.itemVariants.length} : ${range(row.itemVariants)}`],
  );
  section(
    "no-item-variant",
    "Aucune variante de l'annonce n'est la fiche",
    ["Catégorie", "Fiche", "Annonce", "Publié", "Variante(s) au prix publié", "Autres variantes (extrait)"],
    (row) => [
      ...base(row),
      row.priceOwners.map(describe).join(" ; ") || "aucune",
      row.others
        .filter((entry) => !row.priceOwners.includes(entry))
        .slice(0, 4)
        .map(describe)
        .join(" ; ") + (row.others.length > 4 ? ` … (${row.others.length} au total)` : ""),
    ],
  );
  section(
    "price-not-in-listing",
    "Variantes de la fiche présentes, aucune au prix publié",
    ["Catégorie", "Fiche", "Annonce", "Publié", "Variantes de la fiche", "Relu le"],
    (row) => [...base(row), `${row.itemVariants.length} : ${range(row.itemVariants)}`, row.offer.observedAt.slice(0, 10)],
  );
  section("listing-missing", "Annonces absentes de l'API SKU", ["Catégorie", "Fiche", "Annonce", "Publié", "Relu le"], (row) => [
    ...base(row),
    row.offer.observedAt.slice(0, 10),
  ]);
  section("api-error", "Erreurs API", ["Catégorie", "Fiche", "Annonce", "Publié"], base);
  section("unknown-item", "Fiches non lisibles", ["Catégorie", "Fiche", "Annonce", "Publié"], base);
  return lines.join("\n");
}
