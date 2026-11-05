// Judging and report of scripts/audit-offer-variant-prices.ts, and the read
// of the published cloud offers it judges (public key, read only).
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
//   title-other-edition  the listing's TITLE names another edition next to the
//                        item's family name (« Double AXII 2 », « Micro AXII 2 »,
//                        « AXII 2 Stubby »): the whole listing is another
//                        product, whatever its variants say (checked first);
//   no-item-variant      no variant of the listing is the item;
//   price-not-in-listing the item's variants exist but none has the published
//                        price (price changed since the last refresh, or a
//                        lot price);
//   listing-missing      SKU API 15/405: listing gone or not promotable;
//   api-error / not-fetched / unknown-item.

import { judgeVariantForOffer, otherTitleEditions } from "../src/server/offer-matching/variant-axes";
import type { AliExpressSkuListing, AliExpressSkuVariant } from "../src/server/aliexpress/aliexpress-sku";

export type CachedSkuAnswer =
  | { status: "found"; fetchedAt: string; listing: AliExpressSkuListing }
  | { status: "missing"; fetchedAt: string }
  | { status: "error"; fetchedAt: string; error: string };

export type CloudOffer = AuditOffer & { availabilityStatus: string };

export type CloudTarget = {
  id: string;
  kind: "component" | "bundle";
  category: string;
  slug: string;
  brand: string;
  model: string;
  specifications: Record<string, unknown>;
};

async function cloud<T>(table: string, select: string): Promise<T[]> {
  const url = process.env.CLOUD_SUPABASE_URL;
  const key = process.env.CLOUD_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error("CLOUD_SUPABASE_URL / CLOUD_SUPABASE_PUBLISHABLE_KEY required (public read only)");
  const response = await fetch(`${url}/rest/v1/${table}?select=${encodeURIComponent(select)}&limit=10000`, { headers: { apikey: key } });
  if (!response.ok) throw new Error(`cloud ${table}: HTTP ${response.status}`);
  return (await response.json()) as T[];
}

export async function loadCloudOffers() {
  type OfferRow = {
    id: string; public_component_id?: string; public_bundle_id?: string; provider: string; external_product_id: string;
    price_amount: string | null; price_currency: string | null; pack_unit_count?: number | null; availability_status: string; current_observed_at: string;
  };
  const [componentOffers, bundleOffers, components, bundles] = await Promise.all([
    cloud<OfferRow>("component_market_offers", "*"),
    cloud<OfferRow>("component_bundle_market_offers", "*"),
    cloud<{ id: string; slug: string; brand: string; model: string; specifications: Record<string, unknown>; component_categories: { slug: string } }>(
      "components",
      "id,slug,brand,model,specifications,component_categories(slug)",
    ),
    cloud<{ id: string; slug: string; brand: string; model: string; integration_mode: string; mount_pattern_mm: string }>("component_bundles", "*"),
  ]);
  const targets = new Map<string, CloudTarget>();
  for (const component of components) {
    targets.set(component.id, {
      id: component.id, kind: "component", category: component.component_categories.slug, slug: component.slug,
      brand: component.brand, model: component.model, specifications: component.specifications ?? {},
    });
  }
  for (const bundle of bundles) {
    targets.set(bundle.id, {
      id: bundle.id, kind: "bundle", category: "fc-esc-stack", slug: bundle.slug, brand: bundle.brand, model: bundle.model,
      specifications: { integration_mode: bundle.integration_mode, mount_pattern_mm: bundle.mount_pattern_mm },
    });
  }
  const offers: CloudOffer[] = [...componentOffers.map((row) => ({ row, kind: "component" as const })), ...bundleOffers.map((row) => ({ row, kind: "bundle" as const }))]
    .filter(({ row }) => row.provider === "aliexpress" && /^\d+$/.test(row.external_product_id))
    .map(({ row, kind }) => ({
      kind,
      id: row.id,
      targetId: (row.public_component_id ?? row.public_bundle_id)!,
      externalProductId: row.external_product_id,
      priceAmount: row.price_amount,
      priceCurrency: row.price_currency,
      packUnitCount: row.pack_unit_count ?? null,
      availabilityStatus: row.availability_status,
      observedAt: row.current_observed_at,
    }));
  return { offers, targets };
}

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
  | "title-other-edition"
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
  titleEditions: string[];
  title: string | null;
};

const samePrice = (a: string | null, b: string | null) => a !== null && b !== null && Math.abs(Number(a) - Number(b)) < 0.005;

function judge(target: CloudTarget, offer: AuditOffer, variant: AliExpressSkuVariant): JudgedVariant {
  const judgement = judgeVariantForOffer(target, variant.label, offer.packUnitCount);
  return { variant, verdict: judgement.verdict, reasons: [...judgement.reasons] };
}

export function auditOffers(input: {
  offers: readonly AuditOffer[];
  targets: ReadonlyMap<string, CloudTarget>;
  answers: ReadonlyMap<string, CachedSkuAnswer | null>;
}): AuditRow[] {
  return input.offers.map((offer) => {
    const target = input.targets.get(offer.targetId) ?? null;
    const answer = input.answers.get(offer.externalProductId) ?? null;
    const empty = { variantCount: 0, itemVariants: [], priceOwners: [], others: [], titleEditions: [], title: null };
    if (!target) return { offer, target, outcome: "unknown-item", ...empty };
    if (!answer) return { offer, target, outcome: "not-fetched", ...empty };
    if (answer.status === "missing") return { offer, target, outcome: "listing-missing", ...empty };
    if (answer.status === "error") return { offer, target, outcome: "api-error", ...empty };

    const judged = answer.listing.variants.map((variant) => judge(target, offer, variant));
    const itemVariants = judged.filter((entry) => entry.verdict === "match");
    const others = judged.filter((entry) => entry.verdict !== "match");
    const priceOwners = judged.filter((entry) => samePrice(entry.variant.salePrice, offer.priceAmount));
    const titleEditions = otherTitleEditions(target, answer.listing.title);
    const outcome: AuditOutcome = titleEditions.length
      ? "title-other-edition"
      : itemVariants.some((entry) => samePrice(entry.variant.salePrice, offer.priceAmount))
      ? "ok"
      : itemVariants.length === 0
        ? "no-item-variant"
        : priceOwners.length > 0
          ? "other-variant-price"
          : "price-not-in-listing";
    return { offer, target, outcome, variantCount: judged.length, itemVariants, priceOwners, others, titleEditions, title: answer.listing.title };
  });
}

const OUTCOME_LABELS: Record<AuditOutcome, string> = {
  ok: "prix d'une variante de la fiche",
  "title-other-edition": "titre de l'annonce : une autre édition (Double, Micro, Stubby…)",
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
    "title-other-edition",
    "Titre de l'annonce : une autre édition que la fiche",
    ["Catégorie", "Fiche", "Annonce", "Publié", "Édition", "Titre"],
    (row) => [...base(row), row.titleEditions.join(", "), (row.title ?? "").slice(0, 90)],
  );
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
