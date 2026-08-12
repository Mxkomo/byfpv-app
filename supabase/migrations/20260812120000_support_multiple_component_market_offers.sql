begin;

alter table public.component_market_offers
  drop constraint component_market_offers_component_country_key;

alter table public.component_market_offers
  add constraint component_market_offers_component_provider_country_key
  unique (public_component_id, external_product_id, country_code);

alter table public.component_bundle_market_offers
  drop constraint component_bundle_market_offers_bundle_country_key;

alter table public.component_bundle_market_offers
  add constraint component_bundle_market_offers_bundle_provider_country_key
  unique (public_bundle_id, external_product_id, country_code);

commit;
