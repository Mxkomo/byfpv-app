-- Provenance of published specification values that are NOT plainly proved
-- (contract: src/server/review-candidates/review-candidate-provenance.ts).
-- A JSON object keyed by specification field:
--   {"polarization": {"provenance": "unsourced", "justification": "…"},
--    "frequency_band": {"provenance": "erratum", "erratumId": "…",
--                       "proofUrl": "…", "proofQuote": "…"}}
-- "unsourced" values are shown as unverified and treated as MISSING by the
-- compatibility engine; "erratum" values are usable and shown with their
-- proof. Fields absent from the object are proved or confirmed values.
--
-- DEPLOY ORDER: apply this migration to the cloud database BEFORE deploying
-- code that selects components.specification_provenance.

begin;

alter table public.components
  add column if not exists specification_provenance jsonb not null default '{}'::jsonb;

alter table public.components
  drop constraint if exists components_specification_provenance_check;

alter table public.components
  add constraint components_specification_provenance_check
  check (jsonb_typeof(specification_provenance) = 'object');

commit;
