begin;

create table public.component_bundles (
  id uuid primary key default gen_random_uuid(),
  bundle_type text not null,
  integration_mode text not null,
  brand text not null,
  model text not null,
  slug text not null unique,
  description text,
  image_url text,
  mount_pattern_mm text not null,
  fc_esc_connection text not null,
  stack_height_mm numeric,
  total_weight_grams numeric not null,
  catalog_status text not null default 'active',
  withdrawn_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint component_bundles_type_check
    check (bundle_type in ('fc-esc-stack')),
  constraint component_bundles_integration_mode_check
    check (integration_mode in ('two-board-stack', 'aio')),
  constraint component_bundles_brand_not_blank
    check (btrim(brand) <> ''),
  constraint component_bundles_model_not_blank
    check (btrim(model) <> ''),
  constraint component_bundles_slug_not_blank
    check (btrim(slug) <> ''),
  constraint component_bundles_mount_pattern_not_blank
    check (btrim(mount_pattern_mm) <> ''),
  constraint component_bundles_fc_esc_connection_not_blank
    check (btrim(fc_esc_connection) <> ''),
  constraint component_bundles_stack_height_positive_check
    check (stack_height_mm is null or stack_height_mm > 0),
  constraint component_bundles_total_weight_positive_check
    check (total_weight_grams > 0),
  constraint component_bundles_catalog_status_check
    check (catalog_status in ('active', 'withdrawn')),
  constraint component_bundles_catalog_status_state_check
    check (
      (catalog_status = 'active' and withdrawn_at is null)
      or
      (catalog_status = 'withdrawn' and withdrawn_at is not null)
    ),
  constraint component_bundles_integration_connection_check
    check (
      (
        integration_mode = 'aio'
        and fc_esc_connection = 'integrated'
      )
      or
      (
        integration_mode = 'two-board-stack'
        and fc_esc_connection <> 'integrated'
      )
    )
);

create table public.component_bundle_items (
  bundle_id uuid not null,
  role text not null,
  specifications jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint component_bundle_items_pkey primary key (bundle_id, role),
  constraint component_bundle_items_bundle_id_fkey foreign key (bundle_id)
    references public.component_bundles(id)
    on delete restrict,
  constraint component_bundle_items_role_fkey foreign key (role)
    references public.component_categories(slug)
    on delete restrict,
  constraint component_bundle_items_role_check
    check (role in ('flight-controller', 'esc')),
  constraint component_bundle_items_specifications_is_object_check
    check (jsonb_typeof(specifications) = 'object')
);

create function private.enforce_component_bundle_members()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  affected_bundle_ids uuid[];
  affected_bundle_id uuid;
  member_count integer;
  flight_controller_count integer;
  esc_count integer;
begin
  if tg_table_name = 'component_bundles' then
    affected_bundle_ids := array[new.id];
  elsif tg_op = 'INSERT' then
    affected_bundle_ids := array[new.bundle_id];
  elsif tg_op = 'DELETE' then
    affected_bundle_ids := array[old.bundle_id];
  else
    affected_bundle_ids := array[old.bundle_id, new.bundle_id];
  end if;

  foreach affected_bundle_id in array affected_bundle_ids loop
    continue when affected_bundle_id is null;

    if exists (
      select 1
      from public.component_bundles bundle
      where bundle.id = affected_bundle_id
    ) then
      select
        count(*),
        count(*) filter (where item.role = 'flight-controller'),
        count(*) filter (where item.role = 'esc')
      into
        member_count,
        flight_controller_count,
        esc_count
      from public.component_bundle_items item
      where item.bundle_id = affected_bundle_id;

      if
        member_count <> 2
        or flight_controller_count <> 1
        or esc_count <> 1
      then
        raise exception
          'A component bundle must contain exactly one flight-controller and one esc item.'
          using
            errcode = '23514',
            constraint = 'component_bundles_exact_members_check';
      end if;
    end if;
  end loop;

  return null;
end;
$$;

revoke all on function private.enforce_component_bundle_members()
  from public, anon, authenticated;

create constraint trigger component_bundles_exact_members_check
after insert or update on public.component_bundles
deferrable initially deferred
for each row
execute function private.enforce_component_bundle_members();

create constraint trigger component_bundle_items_exact_members_check
after insert or update or delete on public.component_bundle_items
deferrable initially deferred
for each row
execute function private.enforce_component_bundle_members();

create trigger component_bundles_set_updated_at
before update on public.component_bundles
for each row
execute function public.set_updated_at();

create trigger component_bundle_items_set_updated_at
before update on public.component_bundle_items
for each row
execute function public.set_updated_at();

create index component_bundles_catalog_status_bundle_type_idx
  on public.component_bundles(catalog_status, bundle_type);

create index component_bundle_items_role_idx
  on public.component_bundle_items(role);

alter table private.provider_product_publications
add column public_bundle_id uuid,
add constraint provider_product_publications_public_bundle_id_fkey
  foreign key (public_bundle_id)
  references public.component_bundles(id)
  on delete restrict,
add constraint provider_product_publications_public_target_check
  check (num_nonnulls(public_component_id, public_bundle_id) <= 1);

alter table private.provider_product_publications
drop constraint provider_product_publications_state_check,
add constraint provider_product_publications_state_check
  check (
    (
      publication_status = 'unpublished'
      and published_at is null
      and withdrawn_at is null
    )
    or (
      publication_status = 'published'
      and num_nonnulls(public_component_id, public_bundle_id) = 1
      and published_at is not null
      and withdrawn_at is null
    )
    or (
      publication_status = 'withdrawn'
      and withdrawn_at is not null
    )
  );

create index provider_product_publications_public_bundle_id_idx
  on private.provider_product_publications(public_bundle_id);

alter table private.provider_product_publication_events
add column previous_public_bundle_id uuid,
add column next_public_bundle_id uuid,
add constraint provider_product_publication_events_previous_public_bundle_id_fkey
  foreign key (previous_public_bundle_id)
  references public.component_bundles(id)
  on delete restrict,
add constraint provider_product_publication_events_next_public_bundle_id_fkey
  foreign key (next_public_bundle_id)
  references public.component_bundles(id)
  on delete restrict,
add constraint provider_product_publication_events_previous_public_target_check
  check (
    num_nonnulls(
      previous_public_component_id,
      previous_public_bundle_id
    ) <= 1
  ),
add constraint provider_product_publication_events_next_public_target_check
  check (
    num_nonnulls(
      next_public_component_id,
      next_public_bundle_id
    ) <= 1
  );

alter table public.component_bundles enable row level security;
alter table public.component_bundle_items enable row level security;

revoke all privileges on table public.component_bundles
  from public, anon, authenticated;

revoke all privileges on table public.component_bundle_items
  from public, anon, authenticated;

grant select on table public.component_bundles
  to anon, authenticated;

grant select on table public.component_bundle_items
  to anon, authenticated;

create policy component_bundles_public_read
on public.component_bundles
for select
to anon, authenticated
using (catalog_status = 'active');

create policy component_bundle_items_public_read
on public.component_bundle_items
for select
to anon, authenticated
using (
  exists (
    select 1
    from public.component_bundles bundle
    where bundle.id = component_bundle_items.bundle_id
      and bundle.catalog_status = 'active'
  )
);

commit;
