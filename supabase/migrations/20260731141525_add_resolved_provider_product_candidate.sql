begin;

alter table private.provider_product_variant_resolutions
  add column resolved_candidate jsonb,
  add column resolution_origin text not null default 'analyzer';

alter table private.provider_product_variant_resolution_events
  add column resolved_candidate jsonb,
  add column previous_status text,
  add column resolution_origin text not null default 'analyzer';

alter table private.provider_product_variant_resolutions
  drop constraint provider_product_variant_resolutions_resolved_pair,
  add constraint provider_product_variant_resolutions_resolution_origin_check
    check (resolution_origin in (
      'analyzer',
      'review-manual-resolution',
      'review-manual-cancellation'
    )),
  add constraint provider_product_variant_resolutions_resolved_source_check
    check (
      (status = 'resolved' and num_nonnulls(resolved_variant_id, resolved_candidate) = 1)
      or
      (status <> 'resolved' and num_nonnulls(resolved_variant_id, resolved_candidate) = 0)
    ),
  add constraint provider_product_variant_resolutions_candidate_object_check
    check (
      resolved_candidate is null
      or (
        jsonb_typeof(resolved_candidate) = 'object'
        and resolved_candidate ?& array['kv', 'batteryCells', 'motorSize']
        and jsonb_typeof(resolved_candidate -> 'kv') in ('number', 'null')
        and jsonb_typeof(resolved_candidate -> 'batteryCells') in ('number', 'null')
        and jsonb_typeof(resolved_candidate -> 'motorSize') in ('string', 'null')
      )
    );

alter table private.provider_product_variant_resolution_events
  drop constraint provider_product_variant_resolution_events_resolved_pair,
  drop constraint provider_product_variant_resolution_events_snapshot_key,
  add constraint provider_product_variant_resolution_events_resolution_origin_check
    check (resolution_origin in (
      'analyzer',
      'review-manual-resolution',
      'review-manual-cancellation'
    )),
  add constraint provider_product_variant_resolution_events_previous_status_check
    check (
      previous_status is null
      or previous_status in ('not-required', 'resolved', 'ambiguous', 'unavailable')
    ),
  add constraint provider_product_variant_resolution_events_resolved_source_check
    check (
      (status = 'resolved' and num_nonnulls(resolved_variant_id, resolved_candidate) = 1)
      or
      (status <> 'resolved' and num_nonnulls(resolved_variant_id, resolved_candidate) = 0)
    ),
  add constraint provider_product_variant_resolution_events_candidate_object_check
    check (
      resolved_candidate is null
      or (
        jsonb_typeof(resolved_candidate) = 'object'
        and resolved_candidate ?& array['kv', 'batteryCells', 'motorSize']
        and jsonb_typeof(resolved_candidate -> 'kv') in ('number', 'null')
        and jsonb_typeof(resolved_candidate -> 'batteryCells') in ('number', 'null')
        and jsonb_typeof(resolved_candidate -> 'motorSize') in ('string', 'null')
      )
    );

create unique index provider_product_variant_resolution_events_analyzer_snapshot_key
  on private.provider_product_variant_resolution_events(
    provider_product_id,
    source_snapshot_id
  )
  where resolution_origin = 'analyzer';

commit;
