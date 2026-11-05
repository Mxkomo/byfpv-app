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
