begin;

alter table private.provider_product_structured_spec_sources
  add column source_snapshot_id uuid null
    references private.provider_product_snapshots(id)
    on delete restrict;

alter table private.provider_product_structured_spec_source_events
  add column source_snapshot_id uuid null
    references private.provider_product_snapshots(id)
    on delete restrict;

create index provider_product_structured_spec_sources_snapshot_idx
  on private.provider_product_structured_spec_sources (source_snapshot_id)
  where source_snapshot_id is not null;

create index provider_product_structured_spec_source_events_snapshot_idx
  on private.provider_product_structured_spec_source_events (source_snapshot_id)
  where source_snapshot_id is not null;

commit;
