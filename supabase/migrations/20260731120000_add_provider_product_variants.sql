begin;

create table private.provider_product_variants (
  id uuid primary key default gen_random_uuid(),
  provider_product_id uuid not null
    references private.provider_products(id) on delete restrict,
  external_variant_id text not null,
  attributes jsonb not null default '{}'::jsonb,
  price_amount text,
  price_currency text,
  availability_status text not null default 'unknown',
  product_url text,
  affiliate_url text,
  source_snapshot_id uuid not null
    references private.provider_product_snapshots(id) on delete restrict,
  observed_at timestamptz not null,
  created_at timestamptz not null,
  updated_at timestamptz not null,
  constraint provider_product_variants_external_id_not_blank
    check (btrim(external_variant_id) <> ''),
  constraint provider_product_variants_attributes_object
    check (jsonb_typeof(attributes) = 'object'),
  constraint provider_product_variants_price_pair
    check ((price_amount is null) = (price_currency is null)),
  constraint provider_product_variants_availability_status_check
    check (availability_status in ('in-stock', 'out-of-stock', 'unknown')),
  constraint provider_product_variants_provider_external_key
    unique (provider_product_id, external_variant_id),
  constraint provider_product_variants_id_provider_key
    unique (id, provider_product_id)
);

create index provider_product_variants_provider_product_id_idx
  on private.provider_product_variants(provider_product_id);

create index provider_product_variants_source_snapshot_id_idx
  on private.provider_product_variants(source_snapshot_id);

create table private.provider_product_variant_observations (
  id uuid primary key default gen_random_uuid(),
  provider_product_variant_id uuid not null
    references private.provider_product_variants(id) on delete restrict,
  source_snapshot_id uuid not null
    references private.provider_product_snapshots(id) on delete restrict,
  attributes jsonb not null default '{}'::jsonb,
  price_amount text,
  price_currency text,
  availability_status text not null default 'unknown',
  product_url text,
  affiliate_url text,
  observed_at timestamptz not null,
  constraint provider_product_variant_observations_attributes_object
    check (jsonb_typeof(attributes) = 'object'),
  constraint provider_product_variant_observations_price_pair
    check ((price_amount is null) = (price_currency is null)),
  constraint provider_product_variant_observations_availability_status_check
    check (availability_status in ('in-stock', 'out-of-stock', 'unknown')),
  constraint provider_product_variant_observations_variant_snapshot_key
    unique (provider_product_variant_id, source_snapshot_id)
);

create index provider_product_variant_observations_snapshot_id_idx
  on private.provider_product_variant_observations(source_snapshot_id);

create table private.provider_product_variant_resolutions (
  provider_product_id uuid primary key
    references private.provider_products(id) on delete restrict,
  status text not null,
  detected_candidates jsonb not null default '[]'::jsonb,
  resolved_variant_id uuid,
  source_snapshot_id uuid not null
    references private.provider_product_snapshots(id) on delete restrict,
  analyzer_version text not null,
  created_at timestamptz not null,
  updated_at timestamptz not null,
  constraint provider_product_variant_resolutions_status_check
    check (status in ('not-required', 'resolved', 'ambiguous', 'unavailable')),
  constraint provider_product_variant_resolutions_candidates_array
    check (jsonb_typeof(detected_candidates) = 'array'),
  constraint provider_product_variant_resolutions_analyzer_not_blank
    check (btrim(analyzer_version) <> ''),
  constraint provider_product_variant_resolutions_resolved_pair
    check ((status = 'resolved') = (resolved_variant_id is not null)),
  constraint provider_product_variant_resolutions_variant_fk
    foreign key (resolved_variant_id, provider_product_id)
    references private.provider_product_variants(id, provider_product_id)
    on delete restrict
);

create index provider_product_variant_resolutions_source_snapshot_id_idx
  on private.provider_product_variant_resolutions(source_snapshot_id);

create table private.provider_product_variant_resolution_events (
  id uuid primary key default gen_random_uuid(),
  provider_product_id uuid not null
    references private.provider_products(id) on delete restrict,
  status text not null,
  detected_candidates jsonb not null default '[]'::jsonb,
  resolved_variant_id uuid,
  source_snapshot_id uuid not null
    references private.provider_product_snapshots(id) on delete restrict,
  analyzer_version text not null,
  created_at timestamptz not null,
  constraint provider_product_variant_resolution_events_status_check
    check (status in ('not-required', 'resolved', 'ambiguous', 'unavailable')),
  constraint provider_product_variant_resolution_events_candidates_array
    check (jsonb_typeof(detected_candidates) = 'array'),
  constraint provider_product_variant_resolution_events_resolved_pair
    check ((status = 'resolved') = (resolved_variant_id is not null)),
  constraint provider_product_variant_resolution_events_variant_fk
    foreign key (resolved_variant_id, provider_product_id)
    references private.provider_product_variants(id, provider_product_id)
    on delete restrict,
  constraint provider_product_variant_resolution_events_snapshot_key
    unique (provider_product_id, source_snapshot_id)
);

create index provider_product_variant_resolution_events_product_idx
  on private.provider_product_variant_resolution_events(provider_product_id, created_at);

alter table private.provider_product_variants enable row level security;
alter table private.provider_product_variant_observations enable row level security;
alter table private.provider_product_variant_resolutions enable row level security;
alter table private.provider_product_variant_resolution_events enable row level security;

revoke all privileges on table private.provider_product_variants
  from public, anon, authenticated;
revoke all privileges on table private.provider_product_variant_observations
  from public, anon, authenticated;
revoke all privileges on table private.provider_product_variant_resolutions
  from public, anon, authenticated;
revoke all privileges on table private.provider_product_variant_resolution_events
  from public, anon, authenticated;

commit;
