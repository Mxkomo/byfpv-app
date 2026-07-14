begin;

create table private.provider_product_spec_extractions (
  id uuid primary key default gen_random_uuid(),
  provider_product_id uuid not null
    references private.provider_products(id)
    on delete restrict,
  category text not null,
  extractor_version text not null,
  specs jsonb not null,
  extracted_at timestamptz not null,
  created_at timestamptz not null,
  updated_at timestamptz not null,
  constraint provider_product_spec_extractions_category_check
    check (
      category in (
        'frame',
        'motor',
        'propeller',
        'battery',
        'esc',
        'flight-controller'
      )
    ),
  constraint provider_product_spec_extractions_version_not_blank
    check (btrim(extractor_version) <> ''),
  constraint provider_product_spec_extractions_specs_is_object
    check (jsonb_typeof(specs) = 'object')
);

create unique index provider_product_spec_extractions_product_version_key
  on private.provider_product_spec_extractions(provider_product_id, extractor_version);

create index provider_product_spec_extractions_category_idx
  on private.provider_product_spec_extractions(category);

create index provider_product_spec_extractions_extractor_version_idx
  on private.provider_product_spec_extractions(extractor_version);

alter table private.provider_product_spec_extractions enable row level security;

revoke all privileges on table private.provider_product_spec_extractions
  from public, anon, authenticated;

commit;
