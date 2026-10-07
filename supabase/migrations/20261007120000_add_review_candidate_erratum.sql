-- Semi-automatic review: a value retained through a DOCUMENTED ERRATUM
-- (src/server/spec-quote-verification/errata.ts: exact writing mistake of a
-- brand, its corrected value and a proof source). The erratum id is kept on
-- the decision so that its provenance stays distinct from a proved value,
-- in the fiche and in the event log.

begin;

alter table private.review_candidate_fields
  add column if not exists erratum_id text;

alter table private.review_candidate_fields
  drop constraint if exists review_candidate_fields_erratum_check;

alter table private.review_candidate_fields
  add constraint review_candidate_fields_erratum_check
  check (erratum_id is null or decision in ('accepted', 'corrected'));

commit;
