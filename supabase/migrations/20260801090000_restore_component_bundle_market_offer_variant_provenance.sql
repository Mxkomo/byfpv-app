begin;

alter table public.component_bundle_market_offers
  add column provider_variant_id uuid null;

alter table public.component_bundle_market_offers
  add constraint component_bundle_market_offers_scope_target_check
    check (
      (offer_scope in ('listing', 'catalog-item') and provider_variant_id is null)
      or (offer_scope = 'variant' and provider_variant_id is not null)
    ),
  add constraint component_bundle_market_offers_variant_fk
    foreign key (provider_variant_id)
    references private.provider_product_variants(id)
    on delete restrict;

create index component_bundle_market_offers_provider_variant_id_idx
  on public.component_bundle_market_offers (provider_variant_id)
  where provider_variant_id is not null;

comment on column public.component_bundle_market_offers.provider_variant_id is
  'Variant fournisseur prouvant une offre de scope variant; nul pour listing et catalog-item.';

commit;
