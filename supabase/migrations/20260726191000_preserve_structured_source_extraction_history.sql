begin;

alter table private.provider_product_spec_extractions
  add column extraction_origin text not null default 'automatic',
  add constraint provider_product_spec_extractions_origin_check
    check (extraction_origin in ('automatic', 'structured-source'));

update private.provider_product_spec_extractions extraction
set extraction_origin = 'structured-source'
where exists (
  select 1
  from private.provider_product_structured_spec_source_events event
  where event.extraction_id = extraction.id
);

drop index private.provider_product_spec_extractions_product_version_key;

create unique index provider_product_spec_extractions_automatic_product_version_key
  on private.provider_product_spec_extractions (
    provider_product_id,
    extractor_version
  )
  where extraction_origin = 'automatic';

commit;
