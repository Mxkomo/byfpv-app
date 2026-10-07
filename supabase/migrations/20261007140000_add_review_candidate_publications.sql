-- Publication of a validated review fiche to the public catalog: which
-- component it became, with the specifications and their provenance as
-- published (src/server/review-candidate-publication). One component per
-- fiche; never published twice.

begin;

create table if not exists private.review_candidate_publications (
  id uuid primary key default gen_random_uuid(),
  candidate_id uuid not null unique
    references private.review_candidates(id) on delete restrict,
  public_component_id uuid not null unique
    references public.components(id) on delete restrict,
  slug text not null,
  specifications jsonb not null,
  specification_provenance jsonb not null default '{}'::jsonb,
  image_url text,
  published_at timestamptz not null default now(),
  constraint review_candidate_publications_specifications_check check (jsonb_typeof(specifications) = 'object'),
  constraint review_candidate_publications_provenance_check check (jsonb_typeof(specification_provenance) = 'object')
);

alter table private.review_candidate_publications enable row level security;
revoke all privileges on table private.review_candidate_publications from public, anon, authenticated;

commit;
