-- Provenance of a bundle item's specification values, same contract as
-- components.specification_provenance (src/features/catalog/
-- specification-provenance.ts): a field absent from the map is a proved or
-- human-confirmed value. First user: the JHEMCU GHF405AIO-HD AIO, whose ESC
-- values come from retailer pages only (provenance "retailer").
begin;

alter table public.component_bundle_items
  add column if not exists specification_provenance jsonb not null default '{}'::jsonb;

alter table public.component_bundle_items
  drop constraint if exists component_bundle_items_specification_provenance_check,
  add constraint component_bundle_items_specification_provenance_check
    check (jsonb_typeof(specification_provenance) = 'object');

commit;
