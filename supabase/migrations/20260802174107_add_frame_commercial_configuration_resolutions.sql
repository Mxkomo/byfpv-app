begin;

create function private.is_valid_frame_commercial_configurations(value jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select
    jsonb_typeof(value) = 'array'
    and jsonb_array_length(value) > 0
    and not exists (
      select 1
      from jsonb_array_elements(value) item
      where jsonb_typeof(item) <> 'string'
        or item #>> '{}' not in ('dc', 'wide-x')
    )
    and jsonb_array_length(value) = (
      select count(distinct item #>> '{}')
      from jsonb_array_elements(value) item
    );
$$;

create function private.enforce_frame_configuration_snapshot_ownership()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not exists (
    select 1
    from private.provider_products product
    join private.provider_product_snapshots snapshot
      on snapshot.id = new.source_snapshot_id
      and snapshot.provider = product.provider
      and snapshot.external_product_id = product.external_product_id
    where product.id = new.provider_product_id
  ) then
    raise exception using
      errcode = '23514',
      constraint = 'provider_product_frame_configuration_snapshot_ownership',
      message = 'Frame commercial configuration snapshot does not belong to provider product.';
  end if;

  return new;
end;
$$;

create function private.prevent_frame_configuration_event_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception using
    errcode = '55000',
    message = 'Frame commercial configuration resolution events are append-only.';
end;
$$;

create table private.provider_product_frame_configuration_resolution_events (
  id uuid primary key default gen_random_uuid(),
  provider_product_id uuid not null
    references private.provider_products(id) on delete restrict,
  revision integer not null,
  selected_configuration text not null,
  detected_configurations jsonb not null,
  source_snapshot_id uuid not null
    references private.provider_product_snapshots(id) on delete restrict,
  analyzer_version text not null,
  created_by text not null,
  created_at timestamptz not null default now(),
  constraint provider_product_frame_configuration_events_revision_check
    check (revision > 0),
  constraint provider_product_frame_configuration_events_selected_check
    check (selected_configuration in ('dc', 'wide-x')),
  constraint provider_product_frame_configuration_events_detected_check
    check (private.is_valid_frame_commercial_configurations(detected_configurations)),
  constraint provider_product_frame_configuration_events_selection_member_check
    check (detected_configurations ? selected_configuration),
  constraint provider_product_frame_configuration_events_analyzer_check
    check (btrim(analyzer_version) <> ''),
  constraint provider_product_frame_configuration_events_created_by_check
    check (btrim(created_by) <> ''),
  constraint provider_product_frame_configuration_events_product_revision_key
    unique (provider_product_id, revision),
  constraint provider_product_frame_configuration_events_id_product_key
    unique (id, provider_product_id)
);

create table private.provider_product_frame_configuration_resolutions (
  provider_product_id uuid primary key
    references private.provider_products(id) on delete restrict,
  selected_configuration text not null,
  detected_configurations jsonb not null,
  source_snapshot_id uuid not null
    references private.provider_product_snapshots(id) on delete restrict,
  analyzer_version text not null,
  revision integer not null,
  created_by text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint provider_product_frame_configuration_resolutions_revision_check
    check (revision > 0),
  constraint provider_product_frame_configuration_resolutions_selected_check
    check (selected_configuration in ('dc', 'wide-x')),
  constraint provider_product_frame_configuration_resolutions_detected_check
    check (private.is_valid_frame_commercial_configurations(detected_configurations)),
  constraint provider_product_frame_configuration_resolutions_selection_member_check
    check (detected_configurations ? selected_configuration),
  constraint provider_product_frame_configuration_resolutions_analyzer_check
    check (btrim(analyzer_version) <> ''),
  constraint provider_product_frame_configuration_resolutions_created_by_check
    check (btrim(created_by) <> '')
);

create trigger provider_product_frame_configuration_events_snapshot_ownership
before insert
on private.provider_product_frame_configuration_resolution_events
for each row
execute function private.enforce_frame_configuration_snapshot_ownership();

create trigger provider_product_frame_configuration_resolutions_snapshot_ownership
before insert or update of provider_product_id, source_snapshot_id
on private.provider_product_frame_configuration_resolutions
for each row
execute function private.enforce_frame_configuration_snapshot_ownership();

create trigger provider_product_frame_configuration_events_append_only
before update or delete
on private.provider_product_frame_configuration_resolution_events
for each row
execute function private.prevent_frame_configuration_event_mutation();

create index provider_product_frame_configuration_events_product_created_idx
  on private.provider_product_frame_configuration_resolution_events(
    provider_product_id,
    created_at desc,
    id desc
  );

create index provider_product_frame_configuration_events_snapshot_idx
  on private.provider_product_frame_configuration_resolution_events(source_snapshot_id);

create index provider_product_frame_configuration_resolutions_snapshot_idx
  on private.provider_product_frame_configuration_resolutions(source_snapshot_id);

alter table private.provider_product_structured_spec_sources
  add column frame_configuration_resolution_event_id uuid null;

alter table private.provider_product_structured_spec_source_events
  add column frame_configuration_resolution_event_id uuid null;

alter table private.provider_product_structured_spec_sources
  add constraint provider_product_structured_sources_frame_configuration_category_check
    check (
      category = 'frame'
      or frame_configuration_resolution_event_id is null
    ),
  add constraint provider_product_structured_sources_frame_configuration_event_fk
    foreign key (frame_configuration_resolution_event_id, provider_product_id)
    references private.provider_product_frame_configuration_resolution_events(
      id,
      provider_product_id
    )
    on delete restrict;

alter table private.provider_product_structured_spec_source_events
  add constraint provider_product_structured_source_events_frame_configuration_category_check
    check (
      category = 'frame'
      or frame_configuration_resolution_event_id is null
    ),
  add constraint provider_product_structured_source_events_frame_configuration_event_fk
    foreign key (frame_configuration_resolution_event_id, provider_product_id)
    references private.provider_product_frame_configuration_resolution_events(
      id,
      provider_product_id
    )
    on delete restrict;

create index provider_product_structured_sources_frame_configuration_event_idx
  on private.provider_product_structured_spec_sources(
    frame_configuration_resolution_event_id
  )
  where frame_configuration_resolution_event_id is not null;

create index provider_product_structured_source_events_frame_configuration_event_idx
  on private.provider_product_structured_spec_source_events(
    frame_configuration_resolution_event_id
  )
  where frame_configuration_resolution_event_id is not null;

alter table private.provider_product_frame_configuration_resolutions
  enable row level security;
alter table private.provider_product_frame_configuration_resolution_events
  enable row level security;

revoke all privileges on table private.provider_product_frame_configuration_resolutions
  from public, anon, authenticated;
revoke all privileges on table private.provider_product_frame_configuration_resolution_events
  from public, anon, authenticated;
revoke all on function private.is_valid_frame_commercial_configurations(jsonb)
  from public, anon, authenticated;
revoke all on function private.enforce_frame_configuration_snapshot_ownership()
  from public, anon, authenticated;
revoke all on function private.prevent_frame_configuration_event_mutation()
  from public, anon, authenticated;

commit;
