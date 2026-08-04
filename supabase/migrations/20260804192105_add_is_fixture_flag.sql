begin;

alter table public.components
add column is_fixture boolean not null default false;

alter table public.component_bundles
add column is_fixture boolean not null default false;

create index components_is_fixture_idx on public.components(is_fixture);
create index component_bundles_is_fixture_idx on public.component_bundles(is_fixture);

-- Backfill: components published from the real AliExpress pipeline carry a
-- numeric external_product_id (the AliExpress product id). Anything else —
-- missing publication, non-numeric external_product_id, or the
-- "ByFPV Test Lab" brand used throughout the test suite — is test/QA data
-- that must not surface in the public catalog or Builder.
update public.components c
set is_fixture = true
where c.brand = 'ByFPV Test Lab'
   or not exists (
     select 1
     from private.provider_product_publications pp
     join private.provider_products prov on prov.id = pp.provider_product_id
     where pp.public_component_id = c.id
       and prov.external_product_id ~ '^[0-9]+$'
   );

update public.component_bundles b
set is_fixture = true
where b.brand = 'ByFPV Test Lab';

-- Explicit safety net: this QA fixture carries a real-sounding brand
-- ("Gemfan Hurricane") that would otherwise defeat a brand-only filter.
-- The external_product_id predicate above already catches it; this is
-- redundant on purpose so the migration stays correct even if that
-- predicate is ever loosened.
update public.components c
set is_fixture = true
from private.provider_product_publications pp
join private.provider_products prov on prov.id = pp.provider_product_id
where pp.public_component_id = c.id
  and prov.external_product_id = 'byfpv-visual-qa-propeller';

commit;
