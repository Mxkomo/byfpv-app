begin;

alter table public.user_saved_builds
  add column is_public boolean not null default false;

grant select on table public.user_saved_builds to anon;

create policy user_saved_builds_select_public
on public.user_saved_builds
for select
to anon, authenticated
using (is_public = true);

commit;
