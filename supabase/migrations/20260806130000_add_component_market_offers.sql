begin;

create table public.component_market_offers (
  id uuid primary key default gen_random_uuid(),
  public_component_id uuid not null
    references public.components(id)
    on delete restrict,
  provider text not null,
  external_product_id text not null,
  offer_scope text not null,
  provider_variant_id uuid,
  country_code text not null,
  availability_status text not null,
  price_amount text,
  price_currency text,
  product_url text,
  affiliate_url text,
  current_observed_at timestamptz not null,
  published_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint component_market_offers_country_code_check
    check (country_code in ('FR', 'BE', 'DE', 'ES', 'IT', 'NL', 'PT', 'PL')),
  constraint component_market_offers_provider_check
    check (btrim(provider) <> ''),
  constraint component_market_offers_external_product_id_check
    check (btrim(external_product_id) <> ''),
  constraint component_market_offers_offer_scope_check
    check (offer_scope in ('listing', 'variant')),
  constraint component_market_offers_offer_scope_variant_id_check
    check (
      (offer_scope = 'listing' and provider_variant_id is null)
      or (offer_scope = 'variant' and provider_variant_id is not null)
    ),
  constraint component_market_offers_variant_fk
    foreign key (provider_variant_id)
    references private.provider_product_variants(id)
    on delete restrict,
  constraint component_market_offers_availability_status_check
    check (availability_status in ('unknown', 'available', 'unavailable')),
  constraint component_market_offers_price_amount_check
    check (
      price_amount is null
      or price_amount ~ '^(0|[1-9][0-9]*)(\.[0-9]{1,2})?$'
    ),
  constraint component_market_offers_price_currency_check
    check (price_currency is null or price_currency ~ '^[A-Z]{3}$'),
  constraint component_market_offers_price_pair_check
    check (
      (price_amount is null and price_currency is null)
      or (price_amount is not null and price_currency is not null)
    ),
  constraint component_market_offers_component_country_key
    unique (public_component_id, country_code)
);

create index component_market_offers_country_availability_idx
  on public.component_market_offers(
    country_code,
    availability_status
  );

create index component_market_offers_provider_variant_id_idx
  on public.component_market_offers (provider_variant_id)
  where provider_variant_id is not null;

create trigger component_market_offers_set_updated_at
before update on public.component_market_offers
for each row
execute function public.set_updated_at();

alter table public.component_market_offers enable row level security;

revoke all privileges on table public.component_market_offers
  from public, anon, authenticated;

grant select on table public.component_market_offers
  to anon, authenticated;

create policy component_market_offers_public_read
on public.component_market_offers
for select
to anon, authenticated
using (true);

commit;
