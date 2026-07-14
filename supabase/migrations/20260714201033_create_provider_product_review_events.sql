begin;

create table private.provider_product_review_events (
  id uuid primary key default gen_random_uuid(),
  provider_product_id uuid not null
    references private.provider_products(id)
    on delete restrict,
  previous_status text not null,
  next_status text not null,
  note text,
  classification_category text,
  classification_version text,
  spec_extraction_id uuid
    references private.provider_product_spec_extractions(id)
    on delete restrict,
  spec_extractor_version text,
  created_at timestamptz not null,
  constraint provider_product_review_events_previous_status_check
    check (previous_status in ('pending', 'approved', 'rejected')),
  constraint provider_product_review_events_next_status_check
    check (next_status in ('pending', 'approved', 'rejected')),
  constraint provider_product_review_events_note_check
    check (
      note is null
      or (btrim(note) <> '' and char_length(note) <= 2000)
    )
);

create index provider_product_review_events_provider_product_id_idx
  on private.provider_product_review_events(provider_product_id);

create index provider_product_review_events_created_at_idx
  on private.provider_product_review_events(created_at);

create index provider_product_review_events_next_status_idx
  on private.provider_product_review_events(next_status);

alter table private.provider_product_review_events enable row level security;

revoke all privileges on table private.provider_product_review_events
  from public, anon, authenticated;

commit;
