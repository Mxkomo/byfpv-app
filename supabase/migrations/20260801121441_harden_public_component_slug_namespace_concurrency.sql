begin;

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

  return new;
end;
$$;

commit;
