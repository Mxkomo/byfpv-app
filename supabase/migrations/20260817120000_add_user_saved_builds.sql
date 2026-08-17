begin;

create table public.user_saved_builds (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null
    references auth.users(id)
    on delete cascade,
  build_id text not null,
  name text not null,
  selection jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint user_saved_builds_build_id_not_blank
    check (btrim(build_id) <> ''),
  constraint user_saved_builds_name_not_blank
    check (btrim(name) <> ''),
  constraint user_saved_builds_user_build_key
    unique (user_id, build_id)
);

create index user_saved_builds_user_id_idx
  on public.user_saved_builds (user_id);

create trigger user_saved_builds_set_updated_at
before update on public.user_saved_builds
for each row
execute function public.set_updated_at();

alter table public.user_saved_builds enable row level security;

revoke all privileges on table public.user_saved_builds
  from public, anon, authenticated;

grant select, insert, update, delete on table public.user_saved_builds
  to authenticated;

create policy user_saved_builds_select_own
on public.user_saved_builds
for select
to authenticated
using (auth.uid() = user_id);

create policy user_saved_builds_insert_own
on public.user_saved_builds
for insert
to authenticated
with check (auth.uid() = user_id);

create policy user_saved_builds_update_own
on public.user_saved_builds
for update
to authenticated
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

create policy user_saved_builds_delete_own
on public.user_saved_builds
for delete
to authenticated
using (auth.uid() = user_id);

commit;
