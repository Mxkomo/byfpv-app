// Cloud SQL for one ACCEPTED variant-level offer proposal (exported by
// scripts/export-catalog-cloud-sql.ts): the same rows as the local acceptance
// (postgres-variant-offer-proposals.ts accept()) — ingestion run, SKU
// snapshot, provider product (reused when known), variant, then the item's
// offer on that listing created or converted to offer_scope 'variant'.
// Items and stacks are found by slug (cloud and local ids differ). Re-runnable:
// the variant and the offer are upserted (a re-run only adds one more run and
// snapshot). Pure: returns text.

import { variantSourceUrl } from "../aliexpress/aliexpress-sku";
import type { VariantOfferProposalRow } from "./postgres-variant-offer-proposals";

function literal(value: unknown) {
  if (value === null || value === undefined) return "null";
  return `'${String(value).replace(/'/g, "''")}'`;
}

export function variantOfferCloudSql(proposal: VariantOfferProposalRow): string {
  const bundle = proposal.public_bundle_id !== null;
  const productUrl = variantSourceUrl(proposal.external_product_id, proposal.sku_id);
  const fetchedAt = literal(new Date(proposal.fetched_at).toISOString());
  const snapshot = literal(JSON.stringify(proposal.sku_snapshot));
  const target = `${bundle ? "public.component_bundles" : "public.components"} t, variant
where t.slug = ${literal(proposal.target_slug)} and t.catalog_status = 'active'`;
  const offer = bundle
    ? `insert into public.component_bundle_market_offers
  (public_bundle_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status,
   price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at)
select t.id, 'aliexpress', ${literal(proposal.external_product_id)}, 'variant', variant.id, ${literal(proposal.country_code)}, 'unknown',
       ${literal(proposal.price_amount)}, ${literal(proposal.price_currency)}, ${literal(productUrl)}, ${literal(proposal.affiliate_url)}, ${fetchedAt}, now()
from ${target}
on conflict (public_bundle_id, external_product_id, country_code) do update
  set offer_scope = 'variant', provider_variant_id = excluded.provider_variant_id,
      price_amount = excluded.price_amount, price_currency = excluded.price_currency, product_url = excluded.product_url,
      affiliate_url = coalesce(excluded.affiliate_url, public.component_bundle_market_offers.affiliate_url),
      current_observed_at = excluded.current_observed_at, missing_product_streak = 0,
      availability_status = case when public.component_bundle_market_offers.availability_status = 'unavailable' then 'unknown'
                                 else public.component_bundle_market_offers.availability_status end;`
    : `insert into public.component_market_offers
  (public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status,
   price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, pack_unit_count)
select t.id, 'aliexpress', ${literal(proposal.external_product_id)}, 'variant', variant.id, ${literal(proposal.country_code)}, 'unknown',
       ${literal(proposal.price_amount)}, ${literal(proposal.price_currency)}, ${literal(productUrl)}, ${literal(proposal.affiliate_url)}, ${fetchedAt}, now(),
       ${proposal.pack_unit_count ?? "null"}
from ${target}
on conflict (public_component_id, external_product_id, country_code) do update
  set offer_scope = 'variant', provider_variant_id = excluded.provider_variant_id,
      price_amount = excluded.price_amount, price_currency = excluded.price_currency, product_url = excluded.product_url,
      affiliate_url = coalesce(excluded.affiliate_url, public.component_market_offers.affiliate_url),
      current_observed_at = excluded.current_observed_at, missing_product_streak = 0,
      availability_status = case when public.component_market_offers.availability_status = 'unavailable' then 'unknown'
                                 else public.component_market_offers.availability_status end,
      pack_unit_count = coalesce(public.component_market_offers.pack_unit_count, excluded.pack_unit_count);`;

  return `-- ${proposal.target_name} ← « ${proposal.variant_label.replace(/\n/g, " ")} » (sku ${proposal.sku_id}) on ${proposal.external_product_id}, ${proposal.price_amount ?? "—"} ${proposal.price_currency ?? ""}
with run as (
  insert into private.provider_ingestion_runs
    (provider, source_query, requested_limit, status, started_at, finished_at, fetched_count, stored_count)
  values ('aliexpress', ${literal(`sku-detail ${proposal.external_product_id} (variant proposal ${proposal.id})`)}, 1, 'succeeded', ${fetchedAt}, ${fetchedAt}, 1, 1)
  returning id
),
snapshot as (
  insert into private.provider_product_snapshots (ingestion_run_id, provider, external_product_id, raw_payload, payload_hash, fetched_at)
  select run.id, 'aliexpress', ${literal(proposal.external_product_id)}, ${snapshot}::jsonb,
         encode(sha256(convert_to(${snapshot}, 'UTF8')), 'hex'), ${fetchedAt}
  from run
  returning id, ingestion_run_id
),
product as (
  insert into private.provider_products
    (provider, external_product_id, title, product_url, price_amount, price_currency, review_status,
     first_seen_at, last_seen_at, last_ingestion_run_id, last_snapshot_id, created_at, updated_at, reviewed_category)
  select 'aliexpress', ${literal(proposal.external_product_id)}, ${literal(proposal.listing_title)},
         ${literal(`https://www.aliexpress.com/item/${proposal.external_product_id}.html`)}, ${literal(proposal.price_amount)}, ${literal(proposal.price_currency)},
         'approved', ${fetchedAt}, ${fetchedAt}, snapshot.ingestion_run_id, snapshot.id, now(), now(), ${literal(proposal.target_category)}
  from snapshot
  on conflict (provider, external_product_id) do update set updated_at = private.provider_products.updated_at
  returning id
),
variant as (
  insert into private.provider_product_variants
    (provider_product_id, external_variant_id, attributes, price_amount, price_currency, availability_status,
     product_url, affiliate_url, source_snapshot_id, observed_at, created_at, updated_at)
  select product.id, ${literal(proposal.sku_id)}, ${literal(JSON.stringify(proposal.variant_properties))}::jsonb,
         ${literal(proposal.price_amount)}, ${literal(proposal.price_currency)}, 'unknown', ${literal(productUrl)}, ${literal(proposal.affiliate_url)},
         snapshot.id, ${fetchedAt}, now(), now()
  from product, snapshot
  on conflict (provider_product_id, external_variant_id) do update
    set attributes = excluded.attributes, price_amount = excluded.price_amount, price_currency = excluded.price_currency,
        product_url = excluded.product_url, affiliate_url = coalesce(excluded.affiliate_url, private.provider_product_variants.affiliate_url),
        source_snapshot_id = excluded.source_snapshot_id, observed_at = excluded.observed_at, updated_at = now()
  returning id
)
${offer}`;
}

// Every exported variant offer in ONE statement, as the Supabase SQL Editor
// needs (CLAUDE.md): it drops what a statement leaves between statements.
// Each offer comes with the SKU API read that proved its variant still served
// (price, label and snapshot of that read, not of the proposal). One run for
// the export, one snapshot per listing, the provider product and variant
// upserted once each (two items on one listing share them), then the item's
// offer created or converted to offer_scope 'variant' — as accept() does
// locally. The final select reports every offer: exported, or the item
// missing from the cloud.
export type ExportedVariantOffer = Readonly<{
  proposalId: string;
  kind: "component" | "bundle";
  slug: string;
  category: string;
  externalProductId: string;
  skuId: string;
  countryCode: string;
  listingTitle: string | null;
  variantLabel: string;
  variantProperties: Readonly<Record<string, string>>;
  priceAmount: string;
  priceCurrency: string;
  affiliateUrl: string | null;
  packUnitCount: number | null;
  snapshot: Readonly<Record<string, unknown>>;
  readAt: Date;
}>;

// provider_ingestion_runs_requested_limit_check: 1 to 50. An export of more
// listings records 50 there; fetched_count / stored_count keep the real count.
const INGESTION_RUN_REQUESTED_LIMIT_MAX = 50;

export function variantOffersCloudStatement(offers: readonly ExportedVariantOffer[], sourceQuery: string): string {
  if (offers.length === 0) throw new Error("aucune offre de variante à exporter");
  // One offer per (item, listing): two rows would make the upsert touch the
  // same offer twice, which aborts the whole statement.
  const pairs = new Set<string>();
  for (const offer of offers) {
    const pair = `${offer.kind} ${offer.slug} ${offer.externalProductId} ${offer.countryCode}`;
    if (pairs.has(pair)) throw new Error(`deux offres pour la même paire : ${pair}`);
    pairs.add(pair);
  }
  const rows = offers.map((offer) =>
    [
      literal(offer.proposalId),
      literal(offer.kind),
      literal(offer.slug),
      literal(offer.category),
      literal(offer.externalProductId),
      literal(offer.skuId),
      literal(offer.countryCode),
      literal(offer.listingTitle),
      literal(offer.variantLabel.replace(/\n/g, " ")),
      `${literal(JSON.stringify(offer.variantProperties))}::jsonb`,
      literal(offer.priceAmount),
      literal(offer.priceCurrency),
      literal(variantSourceUrl(offer.externalProductId, offer.skuId)),
      literal(offer.affiliateUrl),
      offer.packUnitCount === null ? "null::integer" : String(offer.packUnitCount),
      `${literal(JSON.stringify(offer.snapshot))}::jsonb`,
      `timestamptz ${literal(offer.readAt.toISOString())}`,
    ].join(", "),
  );
  const first = offers.reduce((min, offer) => (offer.readAt < min ? offer.readAt : min), offers[0]!.readAt);
  const last = offers.reduce((max, offer) => (offer.readAt > max ? offer.readAt : max), offers[0]!.readAt);
  const listingCount = new Set(offers.map((offer) => offer.externalProductId)).size;

  return `with offers (proposal_id, kind, slug, category, external_product_id, sku_id, country_code, listing_title, variant_label,
                attributes, price_amount, price_currency, product_url, affiliate_url, pack_unit_count, snapshot, read_at) as (
  values
    (${rows.join("),\n    (")})
),
run as (
  insert into private.provider_ingestion_runs
    (provider, source_query, requested_limit, status, started_at, finished_at, fetched_count, stored_count)
  values ('aliexpress', ${literal(sourceQuery)}, ${Math.min(listingCount, INGESTION_RUN_REQUESTED_LIMIT_MAX)}, 'succeeded',
          timestamptz ${literal(first.toISOString())}, timestamptz ${literal(last.toISOString())}, ${listingCount}, ${listingCount})
  returning id
),
listings as (
  select distinct on (external_product_id) external_product_id, listing_title, category, price_amount, price_currency, snapshot, read_at
  from offers
  order by external_product_id, read_at
),
snapshot as (
  insert into private.provider_product_snapshots (ingestion_run_id, provider, external_product_id, raw_payload, payload_hash, fetched_at)
  select run.id, 'aliexpress', l.external_product_id, l.snapshot, encode(sha256(convert_to(l.snapshot::text, 'UTF8')), 'hex'), l.read_at
  from listings l, run
  returning id, ingestion_run_id, external_product_id
),
product as (
  insert into private.provider_products
    (provider, external_product_id, title, product_url, price_amount, price_currency, review_status,
     first_seen_at, last_seen_at, last_ingestion_run_id, last_snapshot_id, created_at, updated_at, reviewed_category)
  select 'aliexpress', l.external_product_id, l.listing_title, 'https://www.aliexpress.com/item/' || l.external_product_id || '.html',
         l.price_amount, l.price_currency, 'approved', l.read_at, l.read_at, s.ingestion_run_id, s.id, now(), now(), l.category
  from listings l join snapshot s on s.external_product_id = l.external_product_id
  on conflict (provider, external_product_id) do update set updated_at = private.provider_products.updated_at
  returning id, external_product_id
),
variant_rows as (
  select distinct on (external_product_id, sku_id) *
  from offers
  order by external_product_id, sku_id, read_at
),
variant as (
  insert into private.provider_product_variants
    (provider_product_id, external_variant_id, attributes, price_amount, price_currency, availability_status,
     product_url, affiliate_url, source_snapshot_id, observed_at, created_at, updated_at)
  select p.id, v.sku_id, v.attributes, v.price_amount, v.price_currency, 'unknown', v.product_url, v.affiliate_url, s.id, v.read_at, now(), now()
  from variant_rows v
  join product p on p.external_product_id = v.external_product_id
  join snapshot s on s.external_product_id = v.external_product_id
  on conflict (provider_product_id, external_variant_id) do update
    set attributes = excluded.attributes, price_amount = excluded.price_amount, price_currency = excluded.price_currency,
        product_url = excluded.product_url, affiliate_url = coalesce(excluded.affiliate_url, private.provider_product_variants.affiliate_url),
        source_snapshot_id = excluded.source_snapshot_id, observed_at = excluded.observed_at, updated_at = now()
  returning id, provider_product_id, external_variant_id
),
variant_ids as (
  select v.id, p.external_product_id, v.external_variant_id as sku_id
  from variant v join product p on p.id = v.provider_product_id
),
component_offers as (
  insert into public.component_market_offers
    (public_component_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status,
     price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at, pack_unit_count)
  select c.id, 'aliexpress', o.external_product_id, 'variant', vi.id, o.country_code, 'unknown',
         o.price_amount, o.price_currency, o.product_url, o.affiliate_url, o.read_at, now(), o.pack_unit_count
  from offers o
  join public.components c on c.slug = o.slug and c.catalog_status = 'active'
  join variant_ids vi on vi.external_product_id = o.external_product_id and vi.sku_id = o.sku_id
  where o.kind = 'component'
  on conflict (public_component_id, external_product_id, country_code) do update
    set offer_scope = 'variant', provider_variant_id = excluded.provider_variant_id,
        price_amount = excluded.price_amount, price_currency = excluded.price_currency, product_url = excluded.product_url,
        affiliate_url = coalesce(excluded.affiliate_url, public.component_market_offers.affiliate_url),
        current_observed_at = excluded.current_observed_at, missing_product_streak = 0,
        availability_status = case when public.component_market_offers.availability_status = 'unavailable' then 'unknown'
                                   else public.component_market_offers.availability_status end,
        pack_unit_count = coalesce(public.component_market_offers.pack_unit_count, excluded.pack_unit_count)
  returning external_product_id, (select slug from public.components where id = public_component_id) as slug, price_amount
),
bundle_offers as (
  insert into public.component_bundle_market_offers
    (public_bundle_id, provider, external_product_id, offer_scope, provider_variant_id, country_code, availability_status,
     price_amount, price_currency, product_url, affiliate_url, current_observed_at, published_at)
  select b.id, 'aliexpress', o.external_product_id, 'variant', vi.id, o.country_code, 'unknown',
         o.price_amount, o.price_currency, o.product_url, o.affiliate_url, o.read_at, now()
  from offers o
  join public.component_bundles b on b.slug = o.slug and b.catalog_status = 'active'
  join variant_ids vi on vi.external_product_id = o.external_product_id and vi.sku_id = o.sku_id
  where o.kind = 'bundle'
  on conflict (public_bundle_id, external_product_id, country_code) do update
    set offer_scope = 'variant', provider_variant_id = excluded.provider_variant_id,
        price_amount = excluded.price_amount, price_currency = excluded.price_currency, product_url = excluded.product_url,
        affiliate_url = coalesce(excluded.affiliate_url, public.component_bundle_market_offers.affiliate_url),
        current_observed_at = excluded.current_observed_at, missing_product_streak = 0,
        availability_status = case when public.component_bundle_market_offers.availability_status = 'unavailable' then 'unknown'
                                   else public.component_bundle_market_offers.availability_status end
  returning external_product_id, (select slug from public.component_bundles where id = public_bundle_id) as slug, price_amount
),
exported as (
  select 'component' as kind, * from component_offers
  union all
  select 'bundle', * from bundle_offers
)
select
  o.kind,
  o.slug,
  o.external_product_id,
  o.variant_label,
  coalesce(e.price_amount, o.price_amount) as price_amount,
  case when e.slug is not null then 'exported' else 'MISSING: no active item with this slug in the cloud' end as outcome
from offers o
left join exported e on e.kind = o.kind and e.slug = o.slug and e.external_product_id = o.external_product_id
order by outcome desc, o.kind, o.slug, o.external_product_id;
`;
}
