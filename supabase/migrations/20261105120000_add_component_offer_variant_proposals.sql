-- Variant-level offer proposals (SKU API, docs/audit-prix-variantes-2026-11-05.md):
-- one VARIANT of an AliExpress listing (its sku_id) proposed for a catalog item
-- or FC+ESC stack, waiting for the reviewer in /review/offers. Accepting one
-- creates (or converts to) a variant-level offer: offer_scope 'variant', priced
-- from that variant only (scripts/refresh-market-offers.ts), never from the
-- listing's cheapest variant.
--   source 'sold-in-listing': the item's variant is sold in a listing whose
--                              published price was another variant's;
--   source 'replacement':     another listing already attached to an item whose
--                              offer was withdrawn, priced at the item's variant.
-- A table of its own: component_offer_matches is one row per (item, listing),
-- and the withdrawn listings keep their rejected row there.

begin;

create table if not exists private.component_offer_variant_proposals (
  id uuid primary key default gen_random_uuid(),
  public_component_id uuid references public.components(id) on delete cascade,
  public_bundle_id uuid references public.component_bundles(id) on delete cascade,
  provider text not null default 'aliexpress',
  external_product_id text not null,
  sku_id text not null,
  country_code text not null,
  listing_title text,
  variant_label text not null,
  variant_properties jsonb not null default '{}'::jsonb,
  variant_image_url text,
  price_amount text,
  price_currency text,
  -- link.generate on …/item/<listing>.html?sku_id=<sku>: opens this variant.
  affiliate_url text,
  pack_unit_count integer,
  source text not null,
  reason text not null,
  -- The SKU API answer the proposal was read from (kept as the snapshot of
  -- the variant row created on acceptance).
  sku_snapshot jsonb not null,
  fetched_at timestamptz not null,
  status text not null default 'pending',
  decided_at timestamptz,
  created_at timestamptz not null default now(),
  constraint component_offer_variant_proposals_target_check check ((public_component_id is null) <> (public_bundle_id is null)),
  constraint component_offer_variant_proposals_provider_check check (provider = 'aliexpress'),
  constraint component_offer_variant_proposals_listing_check check (external_product_id ~ '^[0-9]+$'),
  constraint component_offer_variant_proposals_sku_check check (sku_id ~ '^[0-9]+$'),
  constraint component_offer_variant_proposals_source_check check (source in ('sold-in-listing', 'replacement')),
  constraint component_offer_variant_proposals_status_check check (status in ('pending', 'accepted', 'rejected')),
  constraint component_offer_variant_proposals_pack_check check (pack_unit_count is null or (pack_unit_count >= 1 and pack_unit_count <= 1000)),
  constraint component_offer_variant_proposals_price_pair_check check ((price_amount is null) = (price_currency is null)),
  constraint component_offer_variant_proposals_properties_check check (jsonb_typeof(variant_properties) = 'object'),
  constraint component_offer_variant_proposals_snapshot_check check (jsonb_typeof(sku_snapshot) = 'object'),
  constraint component_offer_variant_proposals_unique
    unique nulls not distinct (public_component_id, public_bundle_id, external_product_id, sku_id, country_code)
);

alter table private.component_offer_variant_proposals enable row level security;
revoke all privileges on table private.component_offer_variant_proposals from public, anon, authenticated;

commit;
