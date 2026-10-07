-- Offer matching for published components: AliExpress LISTINGS found by the
-- affiliate API for a catalog component, with the confidence score of the
-- match (src/server/offer-matching). "auto" matches are attached at once
-- (public.component_market_offers, offer_scope 'listing'); "to-validate"
-- ones wait for the reviewer (/review/offers). Listing level only while SKU
-- access is not granted: shown as the listing's price.

begin;

create table if not exists private.component_offer_matches (
  id uuid primary key default gen_random_uuid(),
  public_component_id uuid not null references public.components(id) on delete cascade,
  provider text not null default 'aliexpress',
  external_product_id text not null,
  country_code text not null,
  title text not null,
  product_url text,
  affiliate_url text,
  image_url text,
  price_amount text,
  price_currency text,
  score numeric(3, 2) not null,
  score_details jsonb not null default '{}'::jsonb,
  decision text not null,
  status text not null default 'pending',
  decided_at timestamptz,
  created_at timestamptz not null default now(),
  constraint component_offer_matches_unique unique (public_component_id, external_product_id, country_code),
  constraint component_offer_matches_decision_check check (decision in ('auto', 'to-validate')),
  constraint component_offer_matches_status_check check (status in ('pending', 'accepted', 'rejected')),
  constraint component_offer_matches_score_check check (score >= 0 and score <= 1)
);

alter table private.component_offer_matches enable row level security;
revoke all privileges on table private.component_offer_matches from public, anon, authenticated;

commit;
