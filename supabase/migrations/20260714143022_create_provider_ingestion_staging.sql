begin;

create schema if not exists private;

revoke all on schema private from public, anon, authenticated;

create table private.provider_ingestion_runs (
  id uuid primary key default gen_random_uuid(),
  provider text not null,
  source_query text not null,
  requested_limit integer not null,
  status text not null,
  started_at timestamptz not null,
  finished_at timestamptz,
  fetched_count integer not null default 0,
  stored_count integer not null default 0,
  error_count integer not null default 0,
  safe_error_code text,
  safe_error_message text,
  constraint provider_ingestion_runs_provider_check
    check (provider = 'aliexpress'),
  constraint provider_ingestion_runs_source_query_not_blank
    check (btrim(source_query) <> ''),
  constraint provider_ingestion_runs_requested_limit_check
    check (requested_limit between 1 and 50),
  constraint provider_ingestion_runs_status_check
    check (status in ('running', 'succeeded', 'partial', 'failed')),
  constraint provider_ingestion_runs_fetched_count_nonnegative
    check (fetched_count >= 0),
  constraint provider_ingestion_runs_stored_count_nonnegative
    check (stored_count >= 0),
  constraint provider_ingestion_runs_error_count_nonnegative
    check (error_count >= 0)
);

create table private.provider_product_snapshots (
  id uuid primary key default gen_random_uuid(),
  ingestion_run_id uuid not null
    references private.provider_ingestion_runs(id)
    on delete restrict,
  provider text not null,
  external_product_id text not null,
  raw_payload jsonb not null,
  payload_hash text not null,
  fetched_at timestamptz not null,
  constraint provider_product_snapshots_provider_check
    check (provider = 'aliexpress'),
  constraint provider_product_snapshots_external_product_id_not_blank
    check (btrim(external_product_id) <> ''),
  constraint provider_product_snapshots_payload_hash_not_blank
    check (btrim(payload_hash) <> ''),
  constraint provider_product_snapshots_raw_payload_is_object
    check (jsonb_typeof(raw_payload) = 'object')
);

create table private.provider_products (
  id uuid primary key default gen_random_uuid(),
  provider text not null,
  external_product_id text not null,
  title text,
  image_url text,
  product_url text,
  affiliate_url text,
  price_amount text,
  price_currency text,
  review_status text not null default 'pending',
  first_seen_at timestamptz not null,
  last_seen_at timestamptz not null,
  last_ingestion_run_id uuid not null
    references private.provider_ingestion_runs(id)
    on delete restrict,
  last_snapshot_id uuid not null
    references private.provider_product_snapshots(id)
    on delete restrict,
  created_at timestamptz not null,
  updated_at timestamptz not null,
  constraint provider_products_provider_check
    check (provider = 'aliexpress'),
  constraint provider_products_external_product_id_not_blank
    check (btrim(external_product_id) <> ''),
  constraint provider_products_review_status_check
    check (review_status in ('pending', 'approved', 'rejected')),
  constraint provider_products_seen_order_check
    check (last_seen_at >= first_seen_at)
);

create unique index provider_products_provider_external_product_id_key
  on private.provider_products(provider, external_product_id);

create index provider_product_snapshots_ingestion_run_id_idx
  on private.provider_product_snapshots(ingestion_run_id);

create index provider_product_snapshots_provider_external_product_id_idx
  on private.provider_product_snapshots(provider, external_product_id);

create index provider_product_snapshots_fetched_at_idx
  on private.provider_product_snapshots(fetched_at);

alter table private.provider_ingestion_runs enable row level security;
alter table private.provider_product_snapshots enable row level security;
alter table private.provider_products enable row level security;

revoke all privileges on table private.provider_ingestion_runs
  from public, anon, authenticated;

revoke all privileges on table private.provider_product_snapshots
  from public, anon, authenticated;

revoke all privileges on table private.provider_products
  from public, anon, authenticated;

commit;
