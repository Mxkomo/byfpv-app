begin;

revoke all privileges on table public.component_categories
  from anon, authenticated;

revoke all privileges on table public.components
  from anon, authenticated;

grant select on table public.component_categories
  to anon, authenticated;

grant select on table public.components
  to anon, authenticated;

commit;
