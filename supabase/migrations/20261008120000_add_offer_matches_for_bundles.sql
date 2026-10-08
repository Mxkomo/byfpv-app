-- Offer matching for FC+ESC stacks too: a match targets either a catalog
-- component or a stack (public.component_bundles), never both. Validating a
-- stack match inserts into public.component_bundle_market_offers
-- (src/server/offer-matching/postgres-offer-matches.ts).

begin;

alter table private.component_offer_matches
  add column if not exists public_bundle_id uuid references public.component_bundles(id) on delete cascade,
  alter column public_component_id drop not null;

alter table private.component_offer_matches
  drop constraint if exists component_offer_matches_target_check,
  add constraint component_offer_matches_target_check
    check ((public_component_id is null) <> (public_bundle_id is null));

alter table private.component_offer_matches
  drop constraint if exists component_offer_matches_bundle_unique,
  add constraint component_offer_matches_bundle_unique unique (public_bundle_id, external_product_id, country_code);

commit;
