-- Product families (docs/product-families-2026-10-31.md): a family groups the
-- variants of one product. Each variant stays a public.components row (same
-- id, slug, specifications and offers); a component without a family is a
-- product of its own.
--
-- Variant axes per category, read from the variant's own specifications so
-- they can never disagree with them:
--   video-antenna  connector_type, polarization, antenna_length_mm
--   motor          kv, rotation_direction (no source gives it yet: null)
--   battery        connector_type (another capacity is another product)
-- The unique index below holds every axis key for every category: within a
-- family all members share one category, and an axis a category does not
-- have is null on all of them. A battery family therefore also refuses two
-- members that differ only by capacity — exactly the decision.
--
-- Additive: no existing column changes, every existing query keeps working.
-- Must be applied BEFORE the code that reads family_id.

begin;

create table public.component_families (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null
    references public.component_categories(id) on delete restrict,
  brand text not null,
  name text not null,
  slug text not null,
  description text,
  image_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint component_families_brand_not_blank check (btrim(brand) <> ''),
  constraint component_families_name_not_blank check (btrim(name) <> ''),
  constraint component_families_slug_format
    check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  constraint component_families_slug_key unique (slug),
  constraint component_families_id_category_key unique (id, category_id)
);

create trigger component_families_set_updated_at
before update on public.component_families
for each row
execute function public.set_updated_at();

alter table public.components
  add column family_id uuid;

-- A variant's family is always in the variant's own category.
alter table public.components
  add constraint components_family_same_category_fkey
  foreign key (family_id, category_id)
  references public.component_families(id, category_id)
  on delete restrict;

create index components_family_id_idx
  on public.components(family_id)
  where family_id is not null;

-- One active variant per combination of axes within a family. A missing
-- axis value counts as a value (nulls not distinct): two variants that only
-- differ by an unknown polarization are the same variant.
create unique index components_family_variant_axes_key
  on public.components (
    family_id,
    (coalesce(specifications -> 'connector_type', 'null'::jsonb)),
    (coalesce(specifications -> 'polarization', 'null'::jsonb)),
    (coalesce(specifications -> 'antenna_length_mm', 'null'::jsonb)),
    (coalesce(specifications -> 'kv', 'null'::jsonb)),
    (coalesce(specifications -> 'rotation_direction', 'null'::jsonb))
  )
  nulls not distinct
  where family_id is not null and catalog_status = 'active';

-- Family pages share the /builder/components/<category>/<slug> namespace
-- with component slugs and their aliases: a slug names exactly one of them.
-- Same advisory lock key as the two existing namespace triggers.
create or replace function public.enforce_component_family_slug_integrity()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(
      'byfpv:public-component-slug:v1:' || new.slug,
      0
    )
  );

  if exists (
    select 1 from public.components component where component.slug = new.slug
  ) or exists (
    select 1 from public.component_slug_aliases alias where alias.alias_slug = new.slug
  ) then
    raise exception using
      errcode = '23505',
      constraint = 'component_families_slug_namespace_conflict',
      message = 'Component family slug conflicts with a component slug or alias.';
  end if;

  return new;
end;
$$;

create trigger component_families_enforce_slug_integrity
before insert or update of slug on public.component_families
for each row
execute function public.enforce_component_family_slug_integrity();

create or replace function public.enforce_component_slug_alias_integrity()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(
      'byfpv:public-component-slug:v1:' || new.alias_slug,
      0
    )
  );

  if exists (
    select 1
    from public.components component
    where component.slug = new.alias_slug
  ) then
    raise exception using
      errcode = '23505',
      constraint = 'component_slug_aliases_canonical_slug_conflict',
      message = 'Component slug alias conflicts with a canonical component slug.';
  end if;

  if exists (
    select 1
    from public.component_families family
    where family.slug = new.alias_slug
  ) then
    raise exception using
      errcode = '23505',
      constraint = 'component_slug_aliases_family_slug_conflict',
      message = 'Component slug alias conflicts with a component family slug.';
  end if;

  return new;
end;
$$;

create or replace function public.enforce_component_canonical_slug_integrity()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(
      'byfpv:public-component-slug:v1:' || new.slug,
      0
    )
  );

  if exists (
    select 1
    from public.component_slug_aliases alias
    where alias.alias_slug = new.slug
  ) then
    raise exception using
      errcode = '23505',
      constraint = 'components_slug_alias_conflict',
      message = 'Canonical component slug conflicts with a component slug alias.';
  end if;

  if exists (
    select 1
    from public.component_families family
    where family.slug = new.slug
  ) then
    raise exception using
      errcode = '23505',
      constraint = 'components_slug_family_conflict',
      message = 'Canonical component slug conflicts with a component family slug.';
  end if;

  return new;
end;
$$;

alter table public.component_families enable row level security;

revoke all privileges on table public.component_families
  from public, anon, authenticated;

grant select on table public.component_families
  to anon, authenticated;

-- A family is public while it has at least one active variant.
create policy component_families_public_read
on public.component_families
for select
to anon, authenticated
using (
  exists (
    select 1
    from public.components component
    where component.family_id = component_families.id
      and component.catalog_status = 'active'
  )
);

commit;
