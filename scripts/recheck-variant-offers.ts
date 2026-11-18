// Re-judges every VARIANT-level offer of the cloud with today's variant rules
// (src/server/offer-matching/variant-axes.ts): each listing read again with
// the SKU API, the offer's own variant (sku_id from its product_url) judged
// against its item. Lists the offers the rules now refuse ("other" or
// "excluded"), the variants gone from their listing, and the listings gone.
// Read-only everywhere (cloud public API, SKU API).
//
//   node --env-file=.env.local --import tsx scripts/recheck-variant-offers.ts [--out report.json]

import { writeFile } from "node:fs/promises";
import { createAliExpressClient } from "../src/server/aliexpress/aliexpress-client";
import { loadAliExpressConfig } from "../src/server/aliexpress/aliexpress-config";
import { isAliExpressMissingSkuError } from "../src/server/aliexpress/aliexpress-errors";
import { withAliExpressCallLimitRetry } from "../src/server/aliexpress/aliexpress-retry";
import type { AliExpressSkuListing } from "../src/server/aliexpress/aliexpress-sku";
import { createCloudGet } from "../src/server/offer-matching/catalog-offer-proposals";
import { judgeVariantForOffer, type VariantItem } from "../src/server/offer-matching/variant-axes";

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function main() {
  const get = createCloudGet(process.env.CLOUD_SUPABASE_URL!, process.env.CLOUD_SUPABASE_PUBLISHABLE_KEY!);
  const client = createAliExpressClient({ config: loadAliExpressConfig(process.env) });
  const [components, bundles, componentOffers, bundleOffers] = await Promise.all([
    get("components?select=id,slug,brand,model,specifications,component_categories(slug)&limit=10000"),
    get("component_bundles?select=id,slug,brand,model&limit=10000"),
    get("component_market_offers?select=public_component_id,external_product_id,product_url,price_amount,pack_unit_count,availability_status&offer_scope=eq.variant&limit=10000"),
    get("component_bundle_market_offers?select=public_bundle_id,external_product_id,product_url,price_amount,availability_status&offer_scope=eq.variant&limit=10000"),
  ]);
  const items = new Map<string, VariantItem & { slug: string }>();
  for (const row of components) {
    items.set(`c${row.id}`, { slug: String(row.slug), category: (row.component_categories as { slug: string } | null)?.slug ?? "", brand: String(row.brand), model: String(row.model), specifications: (row.specifications as Record<string, unknown>) ?? {} });
  }
  for (const row of bundles) items.set(`b${row.id}`, { slug: String(row.slug), category: "fc-esc-stack", brand: String(row.brand), model: String(row.model), specifications: {} });
  const offers = [
    ...componentOffers.map((row) => ({ row, item: items.get(`c${row.public_component_id}`), pack: typeof row.pack_unit_count === "number" ? row.pack_unit_count : null })),
    ...bundleOffers.map((row) => ({ row, item: items.get(`b${row.public_bundle_id}`), pack: null })),
  ].filter((offer) => offer.item);
  console.log(`${offers.length} offres de variante dans le cloud`);

  const reads = new Map<string, AliExpressSkuListing | "missing" | "error">();
  const results: Array<Record<string, unknown>> = [];
  for (const { row, item, pack } of offers) {
    const listingId = String(row.external_product_id);
    if (!reads.has(listingId)) {
      if (reads.size) await sleep(2_500);
      try {
        reads.set(listingId, (await withAliExpressCallLimitRetry(() => client.getProductSkusForMarket({ productId: listingId, marketContext: { countryCode: "FR" } }))).result);
      } catch (error) {
        reads.set(listingId, isAliExpressMissingSkuError(error) ? "missing" : "error");
      }
    }
    const read = reads.get(listingId)!;
    const skuId = /[?&]sku_id=(\d+)/.exec(String(row.product_url ?? ""))?.[1] ?? null;
    const base = { slug: item!.slug, listing: listingId, price: row.price_amount, availability: row.availability_status };
    if (read === "missing" || read === "error") {
      results.push({ ...base, verdict: read === "missing" ? "listing-gone" : "unread" });
      continue;
    }
    const variant = read.variants.find((candidate) => candidate.skuId === skuId);
    if (!variant) {
      results.push({ ...base, verdict: "variant-gone", skuId });
      continue;
    }
    const judgement = judgeVariantForOffer(item!, variant.label, pack);
    results.push({ ...base, label: variant.label, verdict: judgement.verdict, reasons: judgement.reasons, title: read.title });
  }
  const refused = results.filter((result) => result.verdict !== "match");
  for (const result of refused) {
    console.log(`  ${String(result.verdict).padEnd(13)} ${result.slug} ${result.listing} ${result.price} € « ${result.label ?? "—"} » ${((result.reasons as string[] | undefined) ?? []).join(", ")}`);
  }
  console.log(`\n${results.length} relues : ${results.length - refused.length} acceptées par les règles, ${refused.length} refusées ou introuvables`);
  const out = process.argv.includes("--out") ? process.argv[process.argv.indexOf("--out") + 1] : null;
  if (out) await writeFile(out, JSON.stringify(results, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
