begin;

create table public.component_slug_aliases (
  id uuid primary key default gen_random_uuid(),
  component_id uuid not null,
  alias_slug text not null,
  reason text not null,
  created_at timestamptz not null default now(),
  constraint component_slug_aliases_component_id_fkey
    foreign key (component_id)
    references public.components(id)
    on delete restrict,
  constraint component_slug_aliases_alias_slug_key unique (alias_slug),
  constraint component_slug_aliases_alias_slug_format_check
    check (alias_slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  constraint component_slug_aliases_reason_check
    check (btrim(reason) <> '' and char_length(reason) <= 500)
);

create index component_slug_aliases_component_id_idx
  on public.component_slug_aliases(component_id);

create function public.enforce_component_slug_alias_integrity()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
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

create trigger component_slug_aliases_enforce_integrity
before insert or update of alias_slug, component_id
on public.component_slug_aliases
for each row
execute function public.enforce_component_slug_alias_integrity();

create function public.enforce_component_canonical_slug_integrity()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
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

create trigger components_enforce_slug_alias_integrity
before insert or update of slug
on public.components
for each row
execute function public.enforce_component_canonical_slug_integrity();

create table private.public_component_identity_events (
  id uuid primary key default gen_random_uuid(),
  public_component_id uuid not null,
  event_type text not null,
  old_slug text not null,
  new_slug text not null,
  reason text not null,
  created_by text not null,
  created_at timestamptz not null default now(),
  constraint public_component_identity_events_component_id_fkey
    foreign key (public_component_id)
    references public.components(id)
    on delete restrict,
  constraint public_component_identity_events_event_type_check
    check (event_type = 'slug-renamed'),
  constraint public_component_identity_events_old_slug_format_check
    check (old_slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  constraint public_component_identity_events_new_slug_format_check
    check (new_slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  constraint public_component_identity_events_distinct_slugs_check
    check (old_slug <> new_slug),
  constraint public_component_identity_events_reason_check
    check (btrim(reason) <> '' and char_length(reason) <= 500),
  constraint public_component_identity_events_created_by_check
    check (btrim(created_by) <> '' and char_length(created_by) <= 200),
  constraint public_component_identity_events_equivalent_key
    unique (
      public_component_id,
      event_type,
      old_slug,
      new_slug,
      reason,
      created_by
    )
);

create index public_component_identity_events_component_created_at_idx
  on private.public_component_identity_events(
    public_component_id,
    created_at desc,
    id desc
  );

alter table public.component_slug_aliases enable row level security;
alter table private.public_component_identity_events enable row level security;

grant select on table public.component_slug_aliases to anon, authenticated;

create policy component_slug_aliases_public_read
on public.component_slug_aliases
for select
to anon, authenticated
using (
  exists (
    select 1
    from public.components component
    where component.id = component_slug_aliases.component_id
      and component.catalog_status = 'active'
  )
);

revoke all on table private.public_component_identity_events
  from public, anon, authenticated;

commit;
