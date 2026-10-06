-- Semi-automatic review: the structured variant titles of a Shopify source
-- (product JSON "variants[].title"), kept with the stored text. They back the
-- "target variant" decision: on a variant axis (polarization, connector…),
-- a value listed among several options is retained only when the source's
-- structured variants pin it for the target's variant key — never from a
-- free choice of the reviewer. Null for an HTML source or a source stored
-- before this column.

begin;

alter table private.review_candidate_documents
  add column if not exists variant_titles jsonb;

alter table private.review_candidate_documents
  drop constraint if exists review_candidate_documents_variant_titles_check;

alter table private.review_candidate_documents
  add constraint review_candidate_documents_variant_titles_check
  check (variant_titles is null or jsonb_typeof(variant_titles) = 'array');

commit;
