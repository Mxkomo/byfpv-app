begin;

create table private.provider_product_publications (
  id uuid primary key default gen_random_uuid(),
  provider_product_id uuid not null
    references private.provider_products(id)
    on delete restrict,
  public_component_id uuid
    references public.components(id)
    on delete restrict,
  publication_status text not null default 'unpublished',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  published_at timestamptz,
  withdrawn_at timestamptz,
  constraint provider_product_publications_status_check
    check (publication_status in ('unpublished', 'published', 'withdrawn')),
  constraint provider_product_publications_provider_product_key
    unique (provider_product_id),
  constraint provider_product_publications_state_check
    check (
      (
        publication_status = 'unpublished'
        and published_at is null
        and withdrawn_at is null
      )
      or (
        publication_status = 'published'
        and public_component_id is not null
        and published_at is not null
        and withdrawn_at is null
      )
      or (
        publication_status = 'withdrawn'
        and withdrawn_at is not null
      )
    )
);

create table private.provider_product_publication_events (
  id uuid primary key default gen_random_uuid(),
  publication_id uuid not null
    references private.provider_product_publications(id)
    on delete restrict,
  provider_product_id uuid not null
    references private.provider_products(id)
    on delete restrict,
  previous_status text,
  next_status text not null,
  previous_public_component_id uuid
    references public.components(id)
    on delete restrict,
  next_public_component_id uuid
    references public.components(id)
    on delete restrict,
  note text,
  created_at timestamptz not null default now(),
  constraint provider_product_publication_events_previous_status_check
    check (
      previous_status is null
      or previous_status in ('unpublished', 'published', 'withdrawn')
    ),
  constraint provider_product_publication_events_next_status_check
    check (next_status in ('unpublished', 'published', 'withdrawn')),
  constraint provider_product_publication_events_note_check
    check (
      note is null
      or (btrim(note) <> '' and char_length(note) <= 2000)
    )
);

create index provider_product_publications_public_component_id_idx
  on private.provider_product_publications(public_component_id);

create index provider_product_publications_status_idx
  on private.provider_product_publications(publication_status);

create index provider_product_publication_events_publication_created_at_idx
  on private.provider_product_publication_events(
    publication_id,
    created_at desc,
    id asc
  );

create index provider_product_publication_events_provider_product_id_idx
  on private.provider_product_publication_events(provider_product_id);

alter table private.provider_product_publications enable row level security;
alter table private.provider_product_publication_events enable row level security;

revoke all on table private.provider_product_publications
  from public, anon, authenticated;

revoke all on table private.provider_product_publication_events
  from public, anon, authenticated;

commit;
