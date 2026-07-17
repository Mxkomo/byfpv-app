begin;

alter table public.components
add column catalog_status text not null default 'active',
add column withdrawn_at timestamptz,
add constraint components_catalog_status_check
  check (catalog_status in ('active', 'withdrawn')),
add constraint components_catalog_status_state_check
  check (
    (catalog_status = 'active' and withdrawn_at is null)
    or
    (catalog_status = 'withdrawn' and withdrawn_at is not null)
  );

create index components_catalog_status_category_id_idx
  on public.components(catalog_status, category_id);

drop policy components_public_read on public.components;

create policy components_public_read
on public.components
for select
to anon, authenticated
using (catalog_status = 'active');

commit;
