import postgres, { type Sql } from "postgres";
import { isLocalProductIngestionDatabase, loadProductIngestionDatabaseConfig } from "../product-ingestion/database-config";
import { createCloudGet, type CloudGet } from "./catalog-offer-proposals";
import {
  type DriftCloudOffer,
  type DriftLocalOffer,
  findOfferCloudDrift,
  type OfferCloudDriftReport,
  type OfferKind,
  type OfferScope,
} from "./offer-cloud-drift";

// Reads for offer-cloud-drift.ts: the local offers (local database) and the
// cloud's (public REST API with the publishable key, read-only — the weekly
// offer search reads it the same way). Used by the /review banner (cached
// 5 min) and by scripts/check-offer-cloud-drift.ts.

export async function readLocalOffersForDrift(sql: Sql): Promise<DriftLocalOffer[]> {
  const rows = (await sql`
    with offers as (
      select 'component' as kind, c.id as item_id, c.slug, o.external_product_id, o.country_code, o.offer_scope, o.published_at
      from public.component_market_offers o
      join public.components c on c.id = o.public_component_id
      where o.provider = 'aliexpress' and c.catalog_status = 'active'
      union all
      select 'bundle', b.id, b.slug, o.external_product_id, o.country_code, o.offer_scope, o.published_at
      from public.component_bundle_market_offers o
      join public.component_bundles b on b.id = o.public_bundle_id
      where o.provider = 'aliexpress' and b.catalog_status = 'active'
    ),
    acceptances as (
      select coalesce(public_component_id, public_bundle_id) as item_id, external_product_id, country_code, decided_at
      from private.component_offer_matches where status = 'accepted'
      union all
      select coalesce(public_component_id, public_bundle_id), external_product_id, country_code, decided_at
      from private.component_offer_variant_proposals where status = 'accepted'
    )
    select o.kind, o.slug, o.external_product_id, o.country_code, o.offer_scope, o.published_at,
           (select max(a.decided_at) from acceptances a
            where a.item_id = o.item_id and a.external_product_id = o.external_product_id and a.country_code = o.country_code) as accepted_at
    from offers o
  `) as Array<{
    kind: OfferKind;
    slug: string;
    external_product_id: string;
    country_code: string;
    offer_scope: OfferScope;
    published_at: Date;
    accepted_at: Date | null;
  }>;
  return rows.map((row) => ({
    kind: row.kind,
    slug: row.slug,
    externalProductId: row.external_product_id,
    countryCode: row.country_code,
    offerScope: row.offer_scope,
    acceptedAt: row.accepted_at,
    publishedAt: row.published_at,
  }));
}

export async function readCloudOffersForDrift(get: CloudGet): Promise<{ offers: DriftCloudOffer[]; items: Set<string> }> {
  const offerColumns = "external_product_id,country_code,offer_scope,provider";
  const [components, componentOffers, bundles, bundleOffers] = await Promise.all([
    get("components?select=id,slug&limit=10000"),
    get(`component_market_offers?select=public_component_id,${offerColumns}&limit=10000`),
    get("component_bundles?select=id,slug&limit=10000"),
    get(`component_bundle_market_offers?select=public_bundle_id,${offerColumns}&limit=10000`),
  ]);
  const componentSlugs = new Map(components.map((row) => [String(row.id), String(row.slug)]));
  const bundleSlugs = new Map(bundles.map((row) => [String(row.id), String(row.slug)]));
  const offers: DriftCloudOffer[] = [];
  const add = (kind: OfferKind, slugs: Map<string, string>, idColumn: string) => (row: Record<string, unknown>) => {
    const slug = slugs.get(String(row[idColumn]));
    if (!slug || row.provider !== "aliexpress") return;
    offers.push({
      kind,
      slug,
      externalProductId: String(row.external_product_id),
      countryCode: String(row.country_code),
      offerScope: row.offer_scope === "variant" ? "variant" : "listing",
    });
  };
  componentOffers.forEach(add("component", componentSlugs, "public_component_id"));
  bundleOffers.forEach(add("bundle", bundleSlugs, "public_bundle_id"));
  const items = new Set([...[...componentSlugs.values()].map((slug) => `component ${slug}`), ...[...bundleSlugs.values()].map((slug) => `bundle ${slug}`)]);
  return { offers, items };
}

export type OfferCloudDriftStatus = { ok: true; report: OfferCloudDriftReport } | { ok: false; error: string };

export async function checkOfferCloudDrift(input: { sql: Sql; get: CloudGet; now?: Date }): Promise<OfferCloudDriftReport> {
  const [local, cloud] = await Promise.all([readLocalOffersForDrift(input.sql), readCloudOffersForDrift(input.get)]);
  return findOfferCloudDrift({ local, cloud: cloud.offers, cloudItems: cloud.items, now: input.now ?? new Date() });
}

const CACHE_MS = 5 * 60_000;

declare global {
  var byfpvOfferCloudDrift: { at: number; status: OfferCloudDriftStatus } | undefined;
}

/** For the /review banner: null outside the local review tools or without
 * the cloud's public keys (CLOUD_SUPABASE_URL, CLOUD_SUPABASE_PUBLISHABLE_KEY). */
export async function checkReviewOfferCloudDrift(environment: Record<string, string | undefined> = process.env): Promise<OfferCloudDriftStatus | null> {
  if (environment.PROVIDER_PRODUCT_REVIEW_UI_ENABLED !== "1") return null;
  const url = environment.CLOUD_SUPABASE_URL;
  const key = environment.CLOUD_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return null;
  let databaseUrl: string;
  try {
    const config = loadProductIngestionDatabaseConfig(environment);
    if (!isLocalProductIngestionDatabase(config)) return null;
    databaseUrl = config.databaseUrl;
  } catch {
    return null;
  }
  const cached = globalThis.byfpvOfferCloudDrift;
  if (cached && Date.now() - cached.at < CACHE_MS) return cached.status;

  let status: OfferCloudDriftStatus;
  const sql = postgres(databaseUrl, { max: 1, connect_timeout: 5 });
  try {
    status = { ok: true, report: await checkOfferCloudDrift({ sql, get: createCloudGet(url, key) }) };
  } catch (error) {
    status = { ok: false, error: error instanceof Error ? error.message : String(error) };
  } finally {
    await sql.end({ timeout: 2 });
  }
  globalThis.byfpvOfferCloudDrift = { at: Date.now(), status };
  return status;
}
