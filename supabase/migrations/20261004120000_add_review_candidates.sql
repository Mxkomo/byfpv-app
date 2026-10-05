-- Semi-automatic review (docs/review-semi-automatic-design-2026-10-04.md),
-- smallest usable version: candidate fiches pre-filled by the densification
-- pipeline, each field with its quoted evidence, reviewed field by field in
-- /review/candidates. Nothing here is published: these tables only hold the
-- candidates, their source texts, the per-field decisions and a timing log.

begin;

create table private.review_candidates (
  id uuid primary key default gen_random_uuid(),
  batch text not null,
  category text not null,
  target_label text not null,
  identity jsonb not null,
  status text not null default 'pending',
  review_started_at timestamptz,
  review_finished_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint review_candidates_batch_target_key unique (batch, target_label),
  constraint review_candidates_status_check
    check (status in ('pending', 'in-review', 'validated', 'rejected')),
  constraint review_candidates_batch_check check (btrim(batch) <> ''),
  constraint review_candidates_identity_check check (jsonb_typeof(identity) = 'object')
);

-- Downloaded source text, kept so that quotes can be shown in context and a
-- reviewer's own quote can be re-verified against the same text.
create table private.review_candidate_documents (
  id uuid primary key default gen_random_uuid(),
  candidate_id uuid not null
    references private.review_candidates(id) on delete cascade,
  source_key text not null,
  url text not null,
  domain text not null,
  role text not null,
  http_status integer not null,
  text text not null,
  text_sha256 text not null,
  fetched_at timestamptz not null,
  constraint review_candidate_documents_role_check
    check (role in ('manufacturer', 'retailer')),
  constraint review_candidate_documents_candidate_source_key unique (candidate_id, source_key)
);

create table private.review_candidate_fields (
  id uuid primary key default gen_random_uuid(),
  candidate_id uuid not null
    references private.review_candidates(id) on delete cascade,
  field text not null,
  position integer not null,
  compatibility boolean not null,
  consolidated_status text not null,
  consolidated_value jsonb,
  -- [{documentId, value, quote, quoteStart, quoteEnd, verdict, reason}]
  claims jsonb not null default '[]'::jsonb,
  decision text,
  decided_value jsonb,
  human_quote text,
  human_quote_document_id uuid
    references private.review_candidate_documents(id) on delete set null,
  human_quote_verified boolean,
  decided_at timestamptz,
  constraint review_candidate_fields_candidate_field_key unique (candidate_id, field),
  constraint review_candidate_fields_status_check check (
    consolidated_status in (
      'proved-manufacturer', 'proved-2-sources', 'proved-1',
      'rejected-candidate', 'conflict', 'missing'
    )
  ),
  constraint review_candidate_fields_decision_check check (
    decision is null or decision in ('accepted', 'corrected', 'unknown', 'not-applicable')
  ),
  constraint review_candidate_fields_claims_check check (jsonb_typeof(claims) = 'array')
);

-- Append-only log: review start/finish and every field decision, with
-- timestamps (used to measure the real review time per fiche).
create table private.review_candidate_events (
  id uuid primary key default gen_random_uuid(),
  candidate_id uuid not null
    references private.review_candidates(id) on delete cascade,
  field text,
  event_type text not null,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  constraint review_candidate_events_type_check check (
    event_type in ('review-started', 'field-decision', 'field-reset', 'review-finished', 'review-reopened')
  )
);

create index review_candidates_batch_idx on private.review_candidates(batch, status);
create index review_candidate_fields_candidate_idx on private.review_candidate_fields(candidate_id, position);
create index review_candidate_events_candidate_idx on private.review_candidate_events(candidate_id, created_at);

alter table private.review_candidates enable row level security;
alter table private.review_candidate_documents enable row level security;
alter table private.review_candidate_fields enable row level security;
alter table private.review_candidate_events enable row level security;

revoke all privileges on table private.review_candidates from public, anon, authenticated;
revoke all privileges on table private.review_candidate_documents from public, anon, authenticated;
revoke all privileges on table private.review_candidate_fields from public, anon, authenticated;
revoke all privileges on table private.review_candidate_events from public, anon, authenticated;

commit;
