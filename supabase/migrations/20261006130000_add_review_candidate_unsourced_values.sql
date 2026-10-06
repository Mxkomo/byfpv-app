-- Semi-automatic review: a value entered WITHOUT a source, on a field the
-- pipeline found nothing for, with a mandatory justification. Kept apart from
-- proved values: decision 'unsourced' (never 'accepted'/'corrected'), its
-- justification in its own column, and the event log entry. Such a value is
-- to be shown as unverified and treated as missing data by the compatibility
-- engine once published; it is counted per batch so it can be replaced as
-- soon as a source is found.

begin;

alter table private.review_candidate_fields
  drop constraint if exists review_candidate_fields_decision_check;

alter table private.review_candidate_fields
  add constraint review_candidate_fields_decision_check check (
    decision is null or decision in ('accepted', 'corrected', 'unknown', 'not-applicable', 'unsourced')
  );

alter table private.review_candidate_fields
  add column if not exists unsourced_justification text;

alter table private.review_candidate_fields
  drop constraint if exists review_candidate_fields_unsourced_check;

alter table private.review_candidate_fields
  add constraint review_candidate_fields_unsourced_check check (
    (decision = 'unsourced') = (unsourced_justification is not null)
    and (unsourced_justification is null or length(btrim(unsourced_justification)) >= 10)
    and (decision is distinct from 'unsourced' or decided_value is not null)
  );

commit;
