// One-off catch-up of the daily refresh rule of 2026-11-30
// (decideSingleVariantListingOffer): every LISTING-level offer of the cloud
// whose listing sells one variant judged the item becomes a variant offer, at
// that variant's price today, in ONE statement for the Supabase SQL Editor.
// Read-only (cloud public API, SKU API); writes the SQL file and a report of
// the items whose displayed price drops (best offer: variant offers first,
// then the cheapest; unavailable or unread for more than 7 days left out, as
// on the site).
//
//   node --env-file=.env.local --import tsx scripts/export-single-variant-listing-offers.ts \
//     --out scripts/cloud/single-variant-listing-offers-YYYY-MM-DD.sql --report docs/….md

import { writeFile } from "node:fs/promises";
import { createAliExpressClient } from "../src/server/aliexpress/aliexpress-client";
import { loadAliExpressConfig } from "../src/server/aliexpress/aliexpress-config";
import { isAliExpressMissingSkuError } from "../src/server/aliexpress/aliexpress-errors";
import { withAliExpressCallLimitRetry } from "../src/server/aliexpress/aliexpress-retry";
import { decideSingleVariantListingOffer, type ListingSkuFallbackRead } from "../src/server/market-offer-refresh/variant-offer-refresh";
import { createCloudGet } from "../src/server/offer-matching/catalog-offer-proposals";
import type { VariantItem } from "../src/server/offer-matching/variant-axes";
import { type ExportedVariantOffer, variantOffersCloudStatement } from "../src/server/offer-matching/variant-offer-cloud-sql";

const CALL_INTERVAL_MS = 2_500;
const FRESH_MS = 7 * 24 * 60 * 60 * 1000;
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function arg(name: string) {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 ? process.argv[index + 1]! : null;
}

type Offer = {
  id: string;
  kind: "component" | "bundle";
  item: VariantItem & { slug: string };
  listing: string;
  scope: "listing" | "variant";
  price: number;
  pack: number | null;
  affiliateUrl: string | null;
  availability: string;
  observedAt: number;
};

// The price a visitor sees for the item: variant offers first, then the
// cheapest; dead or stale offers never.
function displayed(offers: readonly Offer[], now: number) {
  const live = offers.filter((offer) => offer.availability !== "unavailable" && now - offer.observedAt <= FRESH_MS && offer.price > 0);
  const pool = live.some((offer) => offer.scope === "variant") ? live.filter((offer) => offer.scope === "variant") : live;
  return pool.sort((a, b) => a.price - b.price)[0] ?? null;
}

async function main() {
  const out = arg("out");
  const report = arg("report");
  if (!out || !report) throw new Error("--out <fichier.sql> et --report <fichier.md> requis");
  const get = createCloudGet(process.env.CLOUD_SUPABASE_URL!, process.env.CLOUD_SUPABASE_PUBLISHABLE_KEY!);
  const client = createAliExpressClient({ config: loadAliExpressConfig(process.env) });
  const offerColumns = "id,external_product_id,offer_scope,price_amount,affiliate_url,availability_status,current_observed_at,provider,country_code";
  const [components, bundles, componentOffers, bundleOffers] = await Promise.all([
    get("components?select=id,slug,brand,model,specifications,catalog_status,component_categories(slug)&limit=10000"),
    get("component_bundles?select=id,slug,brand,model,catalog_status&limit=10000"),
    get(`component_market_offers?select=public_component_id,pack_unit_count,${offerColumns}&limit=10000`),
    get(`component_bundle_market_offers?select=public_bundle_id,${offerColumns}&limit=10000`),
  ]);
  const items = new Map<string, VariantItem & { slug: string }>();
  for (const row of components) {
    if (row.catalog_status !== "active") continue;
    items.set(`component ${row.id}`, {
      slug: String(row.slug),
      category: (row.component_categories as { slug?: string } | null)?.slug ?? "",
      brand: String(row.brand),
      model: String(row.model),
      specifications: (row.specifications as Record<string, unknown>) ?? {},
    });
  }
  for (const row of bundles) {
    if (row.catalog_status !== "active") continue;
    items.set(`bundle ${row.id}`, { slug: String(row.slug), category: "fc-esc-stack", brand: String(row.brand), model: String(row.model), specifications: {} });
  }
  const toOffer = (kind: "component" | "bundle", idColumn: string) => (row: Record<string, unknown>): Offer | null => {
    const item = items.get(`${kind} ${row[idColumn]}`);
    if (!item || row.provider !== "aliexpress" || row.country_code !== "FR") return null;
    return {
      id: String(row.id),
      kind,
      item,
      listing: String(row.external_product_id),
      scope: row.offer_scope === "variant" ? "variant" : "listing",
      price: Number(row.price_amount),
      pack: typeof row.pack_unit_count === "number" ? row.pack_unit_count : null,
      affiliateUrl: (row.affiliate_url as string | null) ?? null,
      availability: String(row.availability_status),
      observedAt: Date.parse(String(row.current_observed_at)),
    };
  };
  const offers = [
    ...componentOffers.map(toOffer("component", "public_component_id")),
    ...bundleOffers.map(toOffer("bundle", "public_bundle_id")),
  ].filter((offer): offer is Offer => offer !== null);
  const listingOffers = offers.filter((offer) => offer.scope === "listing");
  console.log(`${offers.length} offres, ${listingOffers.length} au niveau de l'annonce`);

  const reads = new Map<string, ListingSkuFallbackRead & { readAt: Date }>();
  const readListing = async (productId: string, pause: boolean): Promise<ListingSkuFallbackRead & { readAt: Date }> => {
    if (pause) await sleep(CALL_INTERVAL_MS);
    try {
      const { result } = await withAliExpressCallLimitRetry(() => client.getProductSkusForMarket({ productId, marketContext: { countryCode: "FR" } }));
      return { status: "found", listing: result, readAt: new Date() };
    } catch (error) {
      return { status: isAliExpressMissingSkuError(error) ? "missing" : "error", readAt: new Date() };
    }
  };
  const converted: Array<{ offer: Offer; exported: ExportedVariantOffer }> = [];
  const kept = new Map<string, number>();
  for (const offer of listingOffers) {
    const read = reads.get(offer.listing) ?? (await readListing(offer.listing, reads.size > 0));
    reads.set(offer.listing, read);
    const decision = decideSingleVariantListingOffer({ read, item: offer.item, packUnitCount: offer.pack, expectedCurrency: "EUR" });
    if (decision.status !== "convert" || read.status !== "found") {
      const reason = decision.status === "keep" ? decision.note.replace(/« .* »/, "«…»").replace(/^\d+ variantes$/, "plusieurs variantes") : "?";
      kept.set(reason, (kept.get(reason) ?? 0) + 1);
      continue;
    }
    converted.push({
      offer,
      exported: {
        proposalId: offer.id,
        kind: offer.kind,
        slug: offer.item.slug,
        category: offer.item.category,
        externalProductId: offer.listing,
        skuId: decision.variant.skuId,
        countryCode: "FR",
        listingTitle: read.listing.title,
        variantLabel: decision.variant.label,
        variantProperties: decision.variant.properties,
        priceAmount: decision.price.amount,
        priceCurrency: decision.price.currency,
        affiliateUrl: offer.affiliateUrl,
        packUnitCount: decision.packUnitCount,
        snapshot: { source: "aliexpress.affiliate.product.sku.detail.get", ship_to_country: "FR", target_language: "EN", ...read.listing },
        readAt: read.readAt,
      },
    });
    console.log(`  ✓ ${offer.item.slug} ${offer.listing} « ${decision.variant.label} » ${offer.price.toFixed(2)} → ${decision.price.amount}`);
  }

  // Displayed price per item, before and after.
  const now = Date.now();
  const after = offers.map((offer) => {
    const conversion = converted.find((entry) => entry.offer === offer);
    return conversion
      ? { ...offer, scope: "variant" as const, price: Number(conversion.exported.priceAmount), availability: offer.availability === "unavailable" ? "unknown" : offer.availability, observedAt: conversion.exported.readAt.getTime() }
      : offer;
  });
  const byItem = (list: readonly Offer[]) => {
    const map = new Map<string, Offer[]>();
    for (const offer of list) map.set(`${offer.kind} ${offer.item.slug}`, [...(map.get(`${offer.kind} ${offer.item.slug}`) ?? []), offer]);
    return map;
  };
  const beforeMap = byItem(offers);
  const afterMap = byItem(after);
  const drops: string[] = [];
  const rises: string[] = [];
  for (const [key, list] of afterMap) {
    const b = displayed(beforeMap.get(key) ?? [], now);
    const a = displayed(list, now);
    if (!a) continue;
    const name = key.replace(/^bundle /, "stack ").replace(/^component /, "");
    const describe = (offer: Offer | null) => (offer ? `${offer.price.toFixed(2)} € (${offer.scope === "variant" ? "variante" : "annonce"} ${offer.listing})` : "aucun prix");
    if (!b) drops.push(`| \`${name}\` | aucun prix | ${describe(a)} | prix rendu |`);
    else if (a.price < b.price - 0.001) drops.push(`| \`${name}\` | ${describe(b)} | ${describe(a)} | −${(b.price - a.price).toFixed(2)} € |`);
    else if (a.price > b.price + 0.001) rises.push(`| \`${name}\` | ${describe(b)} | ${describe(a)} | +${(a.price - b.price).toFixed(2)} € |`);
  }

  const day = new Date().toISOString().slice(0, 10);
  const header = [
    `-- PREPARED, NOT APPLIED. Listing-level offers whose listing sells ONE variant`,
    `-- judged the item, converted to the variant level at that variant's price`,
    `-- (SKU API, ${new Date().toISOString()}), the daily refresh rule of 2026-11-30`,
    `-- applied once to every current offer. ${converted.length} of ${listingOffers.length} listing offers;`,
    `-- kept at the listing level: ${[...kept.entries()].map(([reason, count]) => `${reason} (${count})`).join(", ")}.`,
    `-- Generated by scripts/export-single-variant-listing-offers.ts; report: ${report}.`,
    `-- One statement (Supabase SQL Editor); re-runnable (upserts).`,
    "",
  ].join("\n");
  if (converted.length) await writeFile(out, `${header}\n${variantOffersCloudStatement(converted.map((entry) => entry.exported), `single-variant listing offers ${day} (${converted.length})`)}`);
  await writeFile(
    report,
    `# Offres d'annonce à une seule variante (cloud, ${day})

Règle du 2026-11-30 : une offre d'annonce dont l'annonce ne vend qu'une variante, jugée la fiche
par les règles de variante, est aussi fiable qu'une offre de variante ; elle passe au niveau de la
variante, au prix de cette variante, et la moins chère des offres de même fiabilité l'emporte.

- ${listingOffers.length} offres d'annonce relues par l'API SKU ; **${converted.length} converties** (\`${out}\`).
- Gardées au niveau de l'annonce : ${[...kept.entries()].map(([reason, count]) => `${reason} (${count})`).join(", ")}.

## Fiches dont le prix affiché baisse (${drops.length})

Prix affiché = meilleure offre vivante lue depuis moins de 7 jours, offres de variante d'abord.

| Fiche | Avant | Après | Écart |
|---|---|---|---|
${drops.join("\n")}
${rises.length ? `\n## Fiches dont le prix affiché monte (${rises.length})\n\nUne offre d'annonce convertie peut cesser d'être « la moins chère » quand son prix devient celui de sa variante.\n\n| Fiche | Avant | Après | Écart |\n|---|---|---|---|\n${rises.join("\n")}\n` : ""}`,
  );
  console.log(`\n${converted.length} converties ; ${drops.length} fiches moins chères, ${rises.length} plus chères → ${out}, ${report}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
