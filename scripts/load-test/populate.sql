-- Synthetic catalog for load tests, run by setup-disposable-db.sh on the
-- DISPOSABLE database only. Clones the seeded real catalog (non-fixture,
-- schema-valid components from the catalog snapshot in seed.sql) round-robin
-- up to :components rows, then gives each :offers_per_component FR offers.
-- Clones keep their source's specifications, so every catalog mapper and
-- compatibility rule sees realistic, schema-valid data.
begin;

do $$
begin
  if exists (select 1 from public.components where slug like '%-lt-%') then
    raise exception 'populate.sql: synthetic rows already present';
  end if;
end $$;

insert into public.components (
  category_id, brand, model, slug, description, image_url, specifications,
  catalog_status, is_fixture
)
select
  s.category_id,
  s.brand,
  case when g.n = 0 then s.model else s.model || ' LT' || g.n end,
  case when g.n = 0 then s.slug || '-lt-0' else s.slug || '-lt-' || g.n end,
  s.description,
  s.image_url,
  s.specifications,
  'active',
  false
from (
  select c.*, row_number() over (order by c.slug) - 1 as rn, count(*) over () as total
  from public.components c
  where c.catalog_status = 'active' and not c.is_fixture
) s
cross join lateral generate_series(0, ceil(:components::numeric / s.total)::int) g(n)
where g.n * s.total + s.rn < :components;

-- Only the synthetic rows stay active, so the catalog is exactly :components.
update public.components set catalog_status = 'withdrawn', withdrawn_at = now()
where slug not like '%-lt-%' and catalog_status = 'active' and not is_fixture;

insert into public.component_market_offers (
  public_component_id, provider, external_product_id, offer_scope,
  country_code, availability_status, price_amount, price_currency,
  product_url, affiliate_url, current_observed_at, published_at
)
select
  c.id,
  'aliexpress',
  'lt-' || c.slug || '-' || k,
  'listing',
  'FR',
  'unknown',
  (10 + (abs(hashtext(c.slug || k)) % 9000) / 100.0)::numeric(10, 2)::text,
  'EUR',
  'https://www.aliexpress.com/item/lt-' || k || '.html',
  'https://s.click.aliexpress.com/e/_lt' || k,
  now(),
  now()
from public.components c
cross join generate_series(1, :offers_per_component) k
where c.slug like '%-lt-%';

commit;

select 'visible components (active, non-fixture)' as what, count(*)
from public.components where catalog_status = 'active' and not is_fixture
union all
select 'offers on visible components', count(*)
from public.component_market_offers o
join public.components c on c.id = o.public_component_id
where c.catalog_status = 'active' and not c.is_fixture;
