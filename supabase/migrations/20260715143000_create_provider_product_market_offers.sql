begin;

create table private.provider_product_market_offers (
  id uuid primary key default gen_random_uuid(),
  provider_product_id uuid not null references private.provider_products(id) on delete restrict,
  country_code text not null,
  availability_status text not null,
  price_amount text null,
  price_currency text null,
  product_url text null,
  affiliate_url text null,
  source_snapshot_id uuid null references private.provider_product_snapshots(id) on delete restrict,
  content_hash text not null,
  current_observed_at timestamptz not null,
  first_seen_at timestamptz not null,
  last_seen_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint provider_product_market_offers_country_code_check
    check (country_code in ('FR', 'BE', 'DE', 'ES', 'IT', 'NL', 'PT', 'PL')),
  constraint provider_product_market_offers_availability_status_check
    check (availability_status in ('unknown', 'available', 'unavailable')),
  constraint provider_product_market_offers_price_amount_check
    check (price_amount is null or price_amount ~ '^(0|[1-9][0-9]*)(\.[0-9]+)?$'),
  constraint provider_product_market_offers_price_currency_check
    check (price_currency is null or price_currency ~ '^[A-Z]{3}$'),
  constraint provider_product_market_offers_price_pair_check
    check (
      (price_amount is null and price_currency is null)
      or (price_amount is not null and price_currency is not null)
    ),
  constraint provider_product_market_offers_content_hash_check
    check (content_hash ~ '^[0-9a-f]{64}$'),
  constraint provider_product_market_offers_seen_at_check
    check (first_seen_at <= last_seen_at),
  constraint provider_product_market_offers_product_country_key
    unique (provider_product_id, country_code)
);

create table private.provider_product_market_offer_observations (
  id uuid primary key default gen_random_uuid(),
  market_offer_id uuid not null references private.provider_product_market_offers(id) on delete restrict,
  availability_status text not null,
  price_amount text null,
  price_currency text null,
  product_url text null,
  affiliate_url text null,
  source_snapshot_id uuid null references private.provider_product_snapshots(id) on delete restrict,
  content_hash text not null,
  observed_at timestamptz not null,
  created_at timestamptz not null default now(),
  constraint provider_product_market_offer_observations_availability_status_check
    check (availability_status in ('unknown', 'available', 'unavailable')),
  constraint provider_product_market_offer_observations_price_amount_check
    check (price_amount is null or price_amount ~ '^(0|[1-9][0-9]*)(\.[0-9]+)?$'),
  constraint provider_product_market_offer_observations_price_currency_check
    check (price_currency is null or price_currency ~ '^[A-Z]{3}$'),
  constraint provider_product_market_offer_observations_price_pair_check
    check (
      (price_amount is null and price_currency is null)
      or (price_amount is not null and price_currency is not null)
    ),
  constraint provider_product_market_offer_observations_content_hash_check
    check (content_hash ~ '^[0-9a-f]{64}$')
);

create index provider_product_market_offers_country_code_idx
  on private.provider_product_market_offers (country_code);

create index provider_product_market_offers_availability_status_idx
  on private.provider_product_market_offers (availability_status);

create index provider_product_market_offers_last_seen_at_idx
  on private.provider_product_market_offers (last_seen_at);

create index provider_product_market_offer_observations_market_offer_observed_at_idx
  on private.provider_product_market_offer_observations (
    market_offer_id,
    observed_at desc,
    id asc
  );

alter table private.provider_product_market_offers enable row level security;
alter table private.provider_product_market_offer_observations enable row level security;

revoke all on table private.provider_product_market_offers
  from public, anon, authenticated;

revoke all on table private.provider_product_market_offer_observations
  from public, anon, authenticated;

commit;
