begin;

create table private.provider_product_structured_spec_sources (
  id uuid primary key default gen_random_uuid(),
  provider_product_id uuid not null references private.provider_products(id) on delete cascade,
  category text not null,
  source_version text not null,
  revision integer not null default 1,
  current_extraction_id uuid references private.provider_product_spec_extractions(id) on delete set null,
  specs jsonb not null,
  created_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint provider_product_structured_spec_sources_category_check
    check (category in (
      'fc-esc-stack',
      'flight-controller',
      'esc',
      'motor',
      'frame',
      'battery',
      'propeller'
    )),
  constraint provider_product_structured_spec_sources_version_check
    check (source_version in (
      'fc-esc-stack-draft-v1',
      'flight-controller-draft-v1',
      'esc-draft-v1',
      'motor-draft-v1',
      'frame-draft-v1',
      'battery-draft-v1',
      'propeller-draft-v1'
    )),
  constraint provider_product_structured_spec_sources_revision_check
    check (revision > 0),
  constraint provider_product_structured_spec_sources_specs_object_check
    check (jsonb_typeof(specs) = 'object'),
  unique (provider_product_id, category)
);

create table private.provider_product_structured_spec_source_events (
  id uuid primary key default gen_random_uuid(),
  provider_product_id uuid not null references private.provider_products(id) on delete cascade,
  structured_spec_source_id uuid not null references private.provider_product_structured_spec_sources(id) on delete cascade,
  extraction_id uuid not null references private.provider_product_spec_extractions(id) on delete restrict,
  category text not null,
  source_version text not null,
  revision integer not null,
  specs jsonb not null,
  created_by text,
  created_at timestamptz not null default now(),
  constraint provider_product_structured_spec_source_events_category_check
    check (category in (
      'fc-esc-stack',
      'flight-controller',
      'esc',
      'motor',
      'frame',
      'battery',
      'propeller'
    )),
  constraint provider_product_structured_spec_source_events_version_check
    check (source_version in (
      'fc-esc-stack-draft-v1',
      'flight-controller-draft-v1',
      'esc-draft-v1',
      'motor-draft-v1',
      'frame-draft-v1',
      'battery-draft-v1',
      'propeller-draft-v1'
    )),
  constraint provider_product_structured_spec_source_events_revision_check
    check (revision > 0),
  constraint provider_product_structured_spec_source_events_specs_object_check
    check (jsonb_typeof(specs) = 'object'),
  unique (structured_spec_source_id, revision)
);

create index provider_product_structured_spec_source_events_product_idx
  on private.provider_product_structured_spec_source_events
  (provider_product_id, created_at desc, id desc);

create index provider_product_structured_spec_source_events_extraction_idx
  on private.provider_product_structured_spec_source_events (extraction_id);

revoke all on private.provider_product_structured_spec_sources from public, anon, authenticated;
revoke all on private.provider_product_structured_spec_source_events from public, anon, authenticated;

commit;
