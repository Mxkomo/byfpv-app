// AliExpress listing proposals for catalog items (components and FC+ESC
// stacks) that have no proposable offer — shared by both modes of
// scripts/match-catalog-offers.ts:
//   - local: targets read from the local database, matches written there;
//   - cloud: targets read from the cloud public API (publishable key, read
//     only), proposals written to a JSON file (the weekly GitHub Action),
//     imported later with scripts/import-offer-proposals.ts.
// The AliExpress search and the cloud read are injected, so tests never call
// the network (and never follow an affiliate link).

import { z } from "zod";
import { isBuilderPublicMarketOfferReadTooLongAgo } from "../../features/builder/builder-public-market-offer";
import { parseFrequencyBandGhz } from "../../features/compatibility/parse-frequency-band";
import type { AliExpressSearchOperation } from "../aliexpress/aliexpress-client";
import { ALIEXPRESS_OPERATIONS } from "../aliexpress/aliexpress-operations";
import type { AliExpressProductRecord } from "../aliexpress/aliexpress-schemas";
import { normalizeProviderProductReviewPrice } from "../provider-product-review/provider-product-review-price";
import { parseSpecQuote } from "../spec-quote-parsing/spec-quote-parsers";
import { scoreAntennaListing } from "./antenna-offer-matching";
import { scoreCatalogListing, withListingContext, withPriceCheck } from "./catalog-offer-matching";

export const OFFER_PROPOSAL_COUNTRY = "FR" as const;

export const OFFER_PROPOSAL_SOURCES = [
  { via: "search", operation: ALIEXPRESS_OPERATIONS.searchProducts },
  { via: "hot", operation: ALIEXPRESS_OPERATIONS.searchHotProducts },
] as const;

export type OfferProposalVia = (typeof OFFER_PROPOSAL_SOURCES)[number]["via"];

// What the part is, appended to the broadest search.
const CATEGORY_NOUN: Record<string, string> = {
  motor: "motor",
  battery: "lipo battery",
  esc: "esc",
  frame: "frame",
  "gps-module": "gps",
  "fpv-camera": "camera",
  buzzer: "buzzer",
  "flight-controller": "flight controller",
  "fc-esc-stack": "stack",
  "video-antenna": "antenna",
  "video-transmitter": "vtx",
  "radio-receiver": "receiver",
  propeller: "propeller",
};

export type OfferProposalTarget = {
  kind: "component" | "bundle";
  id: string;
  slug: string;
  category: string;
  brand: string;
  model: string;
  specifications: Record<string, unknown>;
  knownExternalIds: string[];
  /** Lowest price of the item's existing offers (any status), as a reference. */
  lastKnownPrice: string | null;
};

export type OfferProposal = {
  externalProductId: string;
  via: OfferProposalVia;
  /** The scorer's verdict ("auto" = the listing names exactly the item). */
  decision: "auto" | "to-validate";
  score: number;
  scoreDetails: Record<string, unknown>;
  title: string;
  productUrl: string | null;
  affiliateUrl: string | null;
  imageUrl: string | null;
  priceAmount: string | null;
  priceCurrency: string | null;
};

export type OfferProposalSearch = (
  keywords: string,
  operation: AliExpressSearchOperation,
) => Promise<AliExpressProductRecord[]>;

// Search keywords, most precise first: the full name, then brand + family
// words (no connector, polarization, band, length, angle: long queries return
// nothing), then the same + what the part is, then the short model code alone
// or brand + the model's first word: "BZGNSS BZ-251 M10 QMC5883L" returns
// nothing where "BZ-251" returns 48 listings (2026-10-12).
export function keywordVariants(target: Pick<OfferProposalTarget, "brand" | "model" | "category">) {
  const brand = /^g[ée]n[ée]rique$/i.test(target.brand) ? "" : target.brand;
  const full = `${brand} ${target.model}`.replace(/°/g, "").replace(/\s+/g, " ").trim();
  const family = target.model
    .split(/\s+/)
    .filter((word) => !/^(?:mmcx|sma|rp-sma|u\.fl|rhcp|lhcp|linear|stack)$/i.test(word) && !/^\d+(?:\.\d+)?(?:g|ghz|mm|°|dbi)?$/i.test(word))
    .join(" ");
  const noun = CATEGORY_NOUN[target.category] ?? "";
  const first = target.model.split(/\s+/)[0] ?? "";
  // a code that names the model by itself: letters and digits, 5+ characters,
  // not a value with its unit ("1300mAh", "2.5dBi")
  const isCode = /[a-z]/i.test(first) && /\d/.test(first) && !/^\d+(?:\.\d+)?[a-z]{1,3}$/i.test(first) && first.replace(/[^a-z0-9]/gi, "").length >= 5;
  const short = isCode ? first : `${brand} ${first}`.trim();
  return [...new Set([full, `${brand} ${family}`.trim(), `${brand} ${family} ${noun}`.trim(), short])].filter(Boolean);
}

function single(field: "connector" | "polarization", text: unknown) {
  if (typeof text !== "string") return null;
  const parsed = parseSpecQuote(field, text);
  return parsed.kind === "value" ? (parsed.value as string) : null;
}

function scorer(target: OfferProposalTarget) {
  if (target.category === "video-antenna") {
    const connector = single("connector", target.specifications.connector_type);
    const polarization = single("polarization", target.specifications.polarization);
    const ghz = typeof target.specifications.frequency_band === "string" ? parseFrequencyBandGhz(target.specifications.frequency_band) : null;
    const band = ghz ? { minMhz: Math.round(ghz.minGhz * 1000), maxMhz: Math.round(ghz.maxGhz * 1000) } : null;
    if (connector && polarization) return (title: string) => scoreAntennaListing({ brand: target.brand, model: target.model, connector, polarization, band }, title);
  }
  const maxProp = Number(target.specifications.max_prop_size_inches);
  const item = { category: target.category, brand: target.brand, model: target.model, maxPropSizeInches: Number.isFinite(maxProp) && maxProp > 0 ? maxProp : null };
  return (title: string) => scoreCatalogListing(item, title);
}

export type OfferProposalSearchResult = {
  proposals: OfferProposal[];
  /** Listings found that weren't already attached to the item. */
  newResultCount: number;
  /** Every search failed: no verdict for this item. */
  failed: boolean;
  errors: string[];
};

/**
 * Searches every keyword variant on both sources (the ordinary search, then
 * the Advanced API hot products), scores the listings not yet attached to
 * the item and keeps the best `keep`. Hot products is a secondary source:
 * its "auto" verdicts are lowered to "to-validate".
 */
export async function findOfferProposals(
  target: OfferProposalTarget,
  search: OfferProposalSearch,
  options: { keep: number; delayMs?: number; sleep?: (ms: number) => Promise<void> },
): Promise<OfferProposalSearchResult> {
  const sleep = options.sleep ?? ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));
  const score = scorer(target);
  const byId = new Map<string, { record: AliExpressProductRecord; via: OfferProposalVia }>();
  const errors: string[] = [];
  let calls = 0;
  for (const keywords of keywordVariants(target)) {
    for (const { via, operation } of OFFER_PROPOSAL_SOURCES) {
      if (calls++ > 0 && options.delayMs) await sleep(options.delayMs);
      try {
        // a listing found by the ordinary search stays "search"
        for (const record of await search(keywords, operation)) {
          if (!byId.has(record.normalized.externalId)) byId.set(record.normalized.externalId, { record, via });
        }
      } catch (error) {
        errors.push(`${via} « ${keywords} » impossible : ${error instanceof Error ? error.message : String(error)}`);
      }
    }
  }
  if (errors.length > 0 && byId.size === 0) return { proposals: [], newResultCount: 0, failed: true, errors };

  const known = new Set(target.knownExternalIds);
  const records = [...byId.values()].filter(({ record }) => !known.has(record.normalized.externalId));
  const lastKnownPrice = target.lastKnownPrice === null ? null : Number(target.lastKnownPrice);
  const priceOf = ({ record }: (typeof records)[number]) => {
    const price = normalizeProviderProductReviewPrice(record.normalized.price ?? { amount: null, currency: null });
    return price?.currency === "EUR" ? Number(price.amount) : null;
  };
  // Ties (many listings score 1.00): the one naming no other version,
  // edition, lot or part first, then the brand's own shop, then the price
  // closest to the last known.
  const flags = ({ match }: { match: { details: object } }) => {
    const details = match.details as Record<string, unknown>;
    return ["otherGeneration", "otherEdition", "accessory"].reduce((count, key) => count + ((details[key] as unknown[] | undefined)?.length ?? 0), 0) +
      ((details.otherModel as unknown[] | undefined)?.length ?? 0) +
      (details.quantity ? 1 : 0) + (details.otherPart ? 1 : 0) + (details.priceCheck ? 1 : 0) + (details.listingCheck ? 1 : 0);
  };
  const brandStore = ({ match }: { match: { details: object } }) => ((match.details as { shop?: { brandStore?: boolean } }).shop?.brandStore ? 0 : 1);
  const priceGap = (found: (typeof records)[number]) => {
    const price = priceOf(found);
    return price && lastKnownPrice ? Math.abs(Math.log(price / lastKnownPrice)) : Number.POSITIVE_INFINITY;
  };
  const scored = records
    .map((found) => {
      const raw = found.record.rawProduct;
      const text = (value: unknown) => (value === null || value === undefined || value === "" ? null : String(value));
      const listing = { shopName: text(raw.shop_name), shopId: text(raw.shop_id), categoryId: text(raw.second_level_category_id), categoryName: text(raw.second_level_category_name) };
      return { ...found, match: withListingContext(withPriceCheck(score(found.record.normalized.title ?? ""), priceOf(found), lastKnownPrice), listing, target.brand) };
    })
    .map((found) => (found.via === "hot" && found.match.decision === "auto" ? { ...found, match: { ...found.match, decision: "to-validate" as const } } : found))
    .filter(({ match }) => match.decision !== "discarded")
    .sort((a, b) => b.match.score - a.match.score || flags(a) - flags(b) || brandStore(a) - brandStore(b) || priceGap(a) - priceGap(b))
    .slice(0, options.keep);

  return {
    proposals: scored.map(({ record, via, match }) => {
      const price = normalizeProviderProductReviewPrice(record.normalized.price ?? { amount: null, currency: null });
      return {
        externalProductId: record.normalized.externalId,
        via,
        decision: match.decision as "auto" | "to-validate",
        score: match.score,
        scoreDetails: { ...(match.details as Record<string, unknown>), via },
        title: record.normalized.title ?? "",
        productUrl: record.normalized.productUrl ?? null,
        affiliateUrl: typeof record.rawProduct.promotion_link === "string" ? record.rawProduct.promotion_link : null,
        imageUrl: record.normalized.imageUrl ?? null,
        priceAmount: price?.amount ?? null,
        priceCurrency: price?.currency ?? null,
      };
    }),
    newResultCount: records.length,
    failed: false,
    errors,
  };
}

type CloudRow = Record<string, unknown>;
export type CloudGet = (path: string) => Promise<CloudRow[]>;

/** Reads the cloud public API with the publishable key (GET only). */
export function createCloudGet(url: string, key: string, fetchImpl: typeof fetch = fetch): CloudGet {
  return async (path) => {
    const response = await fetchImpl(`${url}/rest/v1/${path}`, { headers: { apikey: key, authorization: `Bearer ${key}` } });
    if (!response.ok) throw new Error(`${path} : HTTP ${response.status}`);
    return (await response.json()) as CloudRow[];
  };
}

/** An offer the site still proposes: FR, priced, not declared removed, and
 * read by the daily refresh within the freshness window (an offer unread for
 * longer is hidden sitewide, see isBuilderPublicMarketOfferReadTooLongAgo). */
export function isProposableCloudOffer(offer: CloudRow, now: Date) {
  return (
    offer.country_code === OFFER_PROPOSAL_COUNTRY &&
    offer.availability_status !== "unavailable" &&
    offer.price_amount !== null &&
    offer.price_amount !== undefined &&
    !isBuilderPublicMarketOfferReadTooLongAgo(offer.current_observed_at as string | null | undefined, now)
  );
}

export type CloudCatalogState = {
  /** Active items (components + stacks) counted. */
  activeItemCount: number;
  /** Active items with no proposable offer, ready to search. */
  targets: OfferProposalTarget[];
};

/** Active cloud items without a proposable FR offer, with what the search
 * needs (name, category, specifications, known listings, last known price) —
 * everything from the public API, nothing from a local database. */
export async function readCloudTargetsWithoutOffers(get: CloudGet, now: Date): Promise<CloudCatalogState> {
  const offerColumns = "external_product_id,country_code,availability_status,price_amount,current_observed_at";
  const [components, componentOffers, bundles, bundleOffers] = await Promise.all([
    get("components?select=id,slug,brand,model,specifications,component_categories(slug)&catalog_status=eq.active&limit=10000"),
    get(`component_market_offers?select=public_component_id,${offerColumns}&limit=10000`),
    get("component_bundles?select=id,slug,brand,model&catalog_status=eq.active&limit=10000"),
    get(`component_bundle_market_offers?select=public_bundle_id,${offerColumns}&limit=10000`),
  ]);
  const offersOf = (rows: CloudRow[], key: string) => {
    const grouped = new Map<string, CloudRow[]>();
    for (const row of rows) {
      const id = String(row[key]);
      grouped.set(id, [...(grouped.get(id) ?? []), row]);
    }
    return grouped;
  };
  const byComponent = offersOf(componentOffers, "public_component_id");
  const byBundle = offersOf(bundleOffers, "public_bundle_id");
  const lowestPrice = (offers: CloudRow[]) => {
    const prices = offers.map((offer) => Number(offer.price_amount)).filter((price) => Number.isFinite(price) && price > 0);
    return prices.length > 0 ? String(Math.min(...prices)) : null;
  };
  const target = (kind: OfferProposalTarget["kind"], item: CloudRow, category: string, offers: CloudRow[]): OfferProposalTarget => ({
    kind,
    id: String(item.id),
    slug: String(item.slug),
    category,
    brand: String(item.brand ?? ""),
    model: String(item.model ?? ""),
    specifications: (item.specifications as Record<string, unknown> | null) ?? {},
    knownExternalIds: offers.map((offer) => String(offer.external_product_id)),
    lastKnownPrice: lowestPrice(offers),
  });
  const targets = [
    ...components.map((item) => {
      const category = (item.component_categories as { slug?: string } | null)?.slug ?? "";
      return target("component", item, category, byComponent.get(String(item.id)) ?? []);
    }),
    ...bundles.map((item) => target("bundle", item, "fc-esc-stack", byBundle.get(String(item.id)) ?? [])),
  ].filter((item) => {
    const offers = (item.kind === "component" ? byComponent : byBundle).get(item.id) ?? [];
    return !offers.some((offer) => isProposableCloudOffer(offer, now));
  });
  return {
    activeItemCount: components.length + bundles.length,
    targets: targets.sort((a, b) => a.category.localeCompare(b.category) || a.slug.localeCompare(b.slug)),
  };
}

// --- Proposals file (weekly GitHub Action artifact → local import) ---

const ProposalSchema = z
  .object({
    externalProductId: z.string().regex(/^\d+$/),
    via: z.enum(["search", "hot"]),
    decision: z.enum(["auto", "to-validate"]),
    score: z.number().min(0).max(1),
    scoreDetails: z.record(z.string(), z.unknown()),
    title: z.string(),
    productUrl: z.string().nullable(),
    affiliateUrl: z.string().nullable(),
    imageUrl: z.string().nullable(),
    priceAmount: z.string().nullable(),
    priceCurrency: z.string().nullable(),
  })
  .strict();

const ProposalItemSchema = z
  .object({
    kind: z.enum(["component", "bundle"]),
    slug: z.string().min(1),
    category: z.string(),
    name: z.string(),
    lastKnownPrice: z.string().nullable(),
    status: z.enum(["proposed", "none", "error"]),
    newResultCount: z.number().int().min(0),
    errors: z.array(z.string()),
    proposals: z.array(ProposalSchema),
  })
  .strict();

export const OfferProposalsFileSchema = z
  .object({
    version: z.literal(1),
    generatedAt: z.string(),
    country: z.literal(OFFER_PROPOSAL_COUNTRY),
    activeItemCount: z.number().int().min(0),
    /** Every active item without a proposable offer — more than `items`
     * when the run was limited (--limit). */
    withoutOfferCount: z.number().int().min(0),
    items: z.array(ProposalItemSchema),
  })
  .strict();

export type OfferProposalsFile = z.infer<typeof OfferProposalsFileSchema>;
export type OfferProposalsFileItem = OfferProposalsFile["items"][number];

export function toProposalsFileItem(target: OfferProposalTarget, result: OfferProposalSearchResult): OfferProposalsFileItem {
  return {
    kind: target.kind,
    slug: target.slug,
    category: target.category,
    name: `${target.brand} ${target.model}`.trim(),
    lastKnownPrice: target.lastKnownPrice,
    status: result.failed ? "error" : result.proposals.length > 0 ? "proposed" : "none",
    newResultCount: result.newResultCount,
    errors: result.errors,
    proposals: result.proposals,
  };
}

export function countProposals(file: OfferProposalsFile) {
  const proposals = file.items.flatMap((item) => item.proposals);
  return {
    activeItems: file.activeItemCount,
    itemsWithoutOffer: file.withoutOfferCount,
    itemsSearched: file.items.length,
    itemsWithProposals: file.items.filter((item) => item.status === "proposed").length,
    itemsWithoutListing: file.items.filter((item) => item.status === "none").length,
    itemsInError: file.items.filter((item) => item.status === "error").length,
    proposals: proposals.length,
    exact: proposals.filter((proposal) => proposal.decision === "auto").length,
    fromHotProducts: proposals.filter((proposal) => proposal.via === "hot").length,
  };
}

/** Readable summary (GitHub step summary, console): the counts, then each
 * item with its proposals — score, source, price. */
export function summarizeProposals(file: OfferProposalsFile): string {
  const counts = countProposals(file);
  const lines = [
    `## Propositions d'offres AliExpress (${file.country}) — ${file.generatedAt.slice(0, 10)}`,
    "",
    `- Fiches actives dans le cloud : **${counts.activeItems}**`,
    `- Fiches sans offre proposable : **${counts.itemsWithoutOffer}**${counts.itemsSearched < counts.itemsWithoutOffer ? ` (${counts.itemsSearched} cherchées)` : ""}`,
    `- Fiches avec au moins une proposition : **${counts.itemsWithProposals}**`,
    `- Propositions : **${counts.proposals}** (dont ${counts.exact} au nom exact, ${counts.fromHotProducts} venant des hot products)`,
    `- Fiches sans annonce retenue : ${counts.itemsWithoutListing} · en erreur : ${counts.itemsInError}`,
    "",
    "Rien n'est publié : importer le fichier en local, valider dans /review/offers, puis l'export SQL habituel.",
  ];
  const proposed = file.items.filter((item) => item.status === "proposed");
  if (proposed.length > 0) {
    lines.push("", "| Fiche | Score | Source | Prix | Annonce |", "|---|---|---|---|---|");
    for (const item of proposed) {
      for (const proposal of item.proposals) {
        const price = proposal.priceAmount ? `${proposal.priceAmount} ${proposal.priceCurrency ?? ""}`.trim() : "?";
        const title = proposal.title.replace(/\|/g, "/").slice(0, 70);
        lines.push(`| ${item.name} | ${proposal.score.toFixed(2)}${proposal.decision === "auto" ? " ✓" : ""} | ${proposal.via} | ${price} | ${proposal.externalProductId} « ${title} » |`);
      }
    }
  }
  const failed = file.items.filter((item) => item.status === "error");
  if (failed.length > 0) {
    lines.push("", "### Erreurs", ...failed.map((item) => `- ${item.name} : ${item.errors[0] ?? "erreur"}`));
  }
  return lines.join("\n") + "\n";
}

export type OfferProposalMatchRow = {
  kind: "component" | "bundle";
  slug: string;
  name: string;
  externalProductId: string;
  title: string;
  productUrl: string | null;
  affiliateUrl: string | null;
  imageUrl: string | null;
  priceAmount: string | null;
  priceCurrency: string | null;
  score: number;
  scoreDetails: Record<string, unknown>;
  /** Always "to-validate": an imported proposal waits for the reviewer in
   * /review/offers, even when the scorer named it exactly. */
  decision: "to-validate";
};

/** The rows the local import writes to private.component_offer_matches. The
 * scorer's own verdict and the run are kept in score_details. */
export function proposalMatchRows(file: OfferProposalsFile): OfferProposalMatchRow[] {
  return file.items.flatMap((item) =>
    item.proposals.map((proposal) => ({
      kind: item.kind,
      slug: item.slug,
      name: item.name,
      externalProductId: proposal.externalProductId,
      title: proposal.title,
      productUrl: proposal.productUrl,
      affiliateUrl: proposal.affiliateUrl,
      imageUrl: proposal.imageUrl,
      priceAmount: proposal.priceAmount,
      priceCurrency: proposal.priceCurrency,
      score: proposal.score,
      scoreDetails: {
        ...proposal.scoreDetails,
        via: proposal.via,
        scorerDecision: proposal.decision,
        weeklyProposalRun: file.generatedAt,
      },
      decision: "to-validate" as const,
    })),
  );
}
