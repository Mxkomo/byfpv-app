// READ-ONLY audit of the published (cloud) AliExpress offers against the
// SKU Dimension API: does each offer's published price belong to a variant
// of its listing that matches the catalog item (family axes, accessories and
// other editions excluded)? The Cherry II case: 7.29 € published for an
// antenna, the price of a "2 pcs anti-slip" variant of the same listing.
//
// Nothing is written to any database. The cloud is read with its public key
// (CLOUD_SUPABASE_URL / CLOUD_SUPABASE_PUBLISHABLE_KEY); each listing's SKU
// answer is cached as JSON in --cache, so a second run makes no API call.
//
//   node --env-file=.env.local --import tsx scripts/audit-offer-variant-prices.ts \
//     --cache <dir> [--fetch] [--out report.md]
//
// --fetch calls the SKU API for the listings missing from the cache: one
// call every 2.5 s; ApiCallLimit → pause 10/20/40/80 s and retry, never read
// as a missing listing. Judging: src/server/offer-matching/variant-axes.ts.

import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { createAliExpressClient } from "../src/server/aliexpress/aliexpress-client";
import { loadAliExpressConfig } from "../src/server/aliexpress/aliexpress-config";
import { isAliExpressCallLimitError, isAliExpressMissingSkuError } from "../src/server/aliexpress/aliexpress-errors";
import type { AliExpressSkuListing } from "../src/server/aliexpress/aliexpress-sku";
import { auditOffers, formatAuditReport, type AuditOffer } from "./audit-offer-variant-prices-report";

const CALL_INTERVAL_MS = 2_500;
const LIMIT_PAUSES_MS = [10_000, 20_000, 40_000, 80_000];
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function arg(name: string) {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 ? process.argv[index + 1]! : null;
}

export type CachedSkuAnswer =
  | { status: "found"; fetchedAt: string; listing: AliExpressSkuListing }
  | { status: "missing"; fetchedAt: string }
  | { status: "error"; fetchedAt: string; error: string };

type CloudOffer = AuditOffer & { availabilityStatus: string };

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

async function readCached(cacheDir: string, productId: string): Promise<CachedSkuAnswer | null> {
  try {
    return JSON.parse(await readFile(path.join(cacheDir, `${productId}.json`), "utf8")) as CachedSkuAnswer;
  } catch {
    return null;
  }
}

async function fetchListings(cacheDir: string, productIds: readonly string[]) {
  const client = createAliExpressClient({ config: loadAliExpressConfig(process.env) });
  let lastCallAt = 0;
  let done = 0;
  for (const productId of productIds) {
    const cached = await readCached(cacheDir, productId);
    if (cached && cached.status !== "error") continue;
    let answer: CachedSkuAnswer | null = null;
    for (let attempt = 0; answer === null; attempt += 1) {
      const wait = lastCallAt + CALL_INTERVAL_MS - Date.now();
      if (wait > 0) await sleep(wait);
      lastCallAt = Date.now();
      const fetchedAt = new Date().toISOString();
      try {
        const { result } = await client.getProductSkusForMarket({ productId, marketContext: { countryCode: "FR" } });
        answer = { status: "found", fetchedAt, listing: result };
      } catch (error) {
        if (isAliExpressMissingSkuError(error)) answer = { status: "missing", fetchedAt };
        else if (isAliExpressCallLimitError(error) && attempt < LIMIT_PAUSES_MS.length) {
          console.log(`  ApiCallLimit sur ${productId} : pause ${LIMIT_PAUSES_MS[attempt]! / 1000} s`);
          await sleep(LIMIT_PAUSES_MS[attempt]!);
        } else {
          const details = error && typeof error === "object" && "toSafeDetails" in error ? (error as { toSafeDetails(): object }).toSafeDetails() : String(error);
          answer = { status: "error", fetchedAt, error: JSON.stringify(details) };
        }
      }
    }
    await writeFile(path.join(cacheDir, `${productId}.json`), JSON.stringify(answer, null, 2));
    done += 1;
    console.log(`${done} ${productId} ${answer.status}${answer.status === "found" ? ` (${answer.listing.variants.length} variantes)` : ""}`);
  }
}

async function main() {
  const cacheDir = arg("cache");
  if (!cacheDir) throw new Error("--cache <dir> is required");
  await mkdir(cacheDir, { recursive: true });
  const { offers, targets } = await loadCloudOffers();
  const visible = offers.filter((offer) => offer.availabilityStatus !== "unavailable");
  const productIds = [...new Set(visible.map((offer) => offer.externalProductId))];
  console.log(`${visible.length} offres visibles, ${productIds.length} annonces`);
  if (process.argv.includes("--fetch")) await fetchListings(cacheDir, productIds);
  const report = arg("out");
  if (report) {
    const answers = new Map<string, CachedSkuAnswer | null>();
    for (const productId of productIds) answers.set(productId, await readCached(cacheDir, productId));
    await writeFile(report, formatAuditReport(auditOffers({ offers: visible, targets, answers })));
    console.log(`Rapport : ${report}`);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
