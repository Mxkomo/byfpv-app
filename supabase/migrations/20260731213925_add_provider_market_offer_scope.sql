begin;

alter table private.provider_product_market_offers
  add column offer_scope text not null default 'listing',
  add column provider_variant_id uuid null;

alter table private.provider_product_market_offers
  drop constraint provider_product_market_offers_product_country_key,
  add constraint provider_product_market_offers_scope_check
    check (offer_scope in ('listing', 'variant')),
  add constraint provider_product_market_offers_scope_target_check
    check (
      (offer_scope = 'listing' and provider_variant_id is null)
      or (offer_scope = 'variant' and provider_variant_id is not null)
    ),
  add constraint provider_product_market_offers_variant_fk
    foreign key (provider_variant_id, provider_product_id)
    references private.provider_product_variants(id, provider_product_id)
    on delete restrict;

create unique index provider_product_market_offers_listing_country_key
  on private.provider_product_market_offers (provider_product_id, country_code)
  where offer_scope = 'listing';

create unique index provider_product_market_offers_variant_country_key
  on private.provider_product_market_offers (provider_variant_id, country_code)
  where offer_scope = 'variant';

create index provider_product_market_offers_provider_variant_id_idx
  on private.provider_product_market_offers (provider_variant_id)
  where provider_variant_id is not null;

comment on column private.provider_product_market_offers.offer_scope is
  'listing: offre de l annonce fournisseur globale; variant: offre prouvee pour un SKU fournisseur.';

comment on column private.provider_product_market_offers.provider_variant_id is
  'Variant fournisseur obligatoire pour une offre de scope variant.';

alter table public.component_bundle_market_offers
  add column offer_scope text not null default 'catalog-item';

alter table public.component_bundle_market_offers
  add constraint component_bundle_market_offers_scope_check
    check (offer_scope in ('listing', 'variant', 'catalog-item'));

comment on column public.component_bundle_market_offers.offer_scope is
  'Portee commerciale conservee: annonce, variante fournisseur, ou offre exacte du bundle public.';

commit;
