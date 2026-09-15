begin;

create table public.community_posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null
    references auth.users(id)
    on delete cascade,
  saved_build_id uuid not null
    references public.user_saved_builds(id)
    on delete cascade,
  title text not null
    check (char_length(title) between 3 and 100),
  story text
    check (story is null or char_length(story) <= 5000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index community_posts_user_id_idx
  on public.community_posts (user_id);

create index community_posts_saved_build_id_idx
  on public.community_posts (saved_build_id);

create trigger community_posts_set_updated_at
before update on public.community_posts
for each row
execute function public.set_updated_at();

alter table public.community_posts enable row level security;

revoke all privileges on table public.community_posts
  from public, anon, authenticated;

grant select on table public.community_posts
  to anon, authenticated;

grant insert, update, delete on table public.community_posts
  to authenticated;

create policy community_posts_select_public
on public.community_posts
for select
to anon, authenticated
using (true);

create policy community_posts_insert_own
on public.community_posts
for insert
to authenticated
with check (auth.uid() = user_id);

create policy community_posts_update_own
on public.community_posts
for update
to authenticated
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

create policy community_posts_delete_own
on public.community_posts
for delete
to authenticated
using (auth.uid() = user_id);

create table public.community_post_photos (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null
    references public.community_posts(id)
    on delete cascade,
  photo_url text not null,
  display_order integer not null default 0,
  created_at timestamptz not null default now()
);

create index community_post_photos_post_id_idx
  on public.community_post_photos (post_id);

-- Un check constraint ne peut pas compter les lignes soeurs : la limite de
-- 10 photos par post est donc appliquée par un trigger BEFORE INSERT, qui
-- verrouille les lignes existantes du post (FOR UPDATE) pour éviter une
-- course entre deux inserts concurrents dépassant la limite ensemble.
-- security definer : SELECT ... FOR UPDATE exige le privilège UPDATE sur la
-- table, qu'authenticated n'a pas (lecture/insertion/suppression seulement) ;
-- la fonction s'exécute donc avec les privilèges du propriétaire (postgres).
create or replace function public.check_community_post_photos_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  existing_count integer;
begin
  perform 1
  from public.community_post_photos
  where post_id = new.post_id
  for update;

  select count(*) into existing_count
  from public.community_post_photos
  where post_id = new.post_id;

  if existing_count >= 10 then
    raise exception 'Un post ne peut pas avoir plus de 10 photos.'
      using errcode = 'check_violation';
  end if;

  return new;
end;
$$;

create trigger community_post_photos_limit
before insert on public.community_post_photos
for each row
execute function public.check_community_post_photos_limit();

alter table public.community_post_photos enable row level security;

revoke all privileges on table public.community_post_photos
  from public, anon, authenticated;

grant select on table public.community_post_photos
  to anon, authenticated;

grant insert, delete on table public.community_post_photos
  to authenticated;

create policy community_post_photos_select_public
on public.community_post_photos
for select
to anon, authenticated
using (true);

create policy community_post_photos_insert_own
on public.community_post_photos
for insert
to authenticated
with check (
  exists (
    select 1
    from public.community_posts
    where community_posts.id = community_post_photos.post_id
      and community_posts.user_id = auth.uid()
  )
);

create policy community_post_photos_delete_own
on public.community_post_photos
for delete
to authenticated
using (
  exists (
    select 1
    from public.community_posts
    where community_posts.id = community_post_photos.post_id
      and community_posts.user_id = auth.uid()
  )
);

commit;
