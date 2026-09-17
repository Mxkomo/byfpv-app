begin;

create table public.community_post_likes (
  post_id uuid not null
    references public.community_posts(id)
    on delete cascade,
  user_id uuid not null
    references auth.users(id)
    on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

create index community_post_likes_user_id_idx
  on public.community_post_likes (user_id);

alter table public.community_post_likes enable row level security;

-- Comme les commentaires (Phase B) : pas de UPDATE dans cette phase — un
-- like se retire par DELETE, pas par modification. Refusé au niveau des
-- privilèges, pas seulement par RLS.
revoke all privileges on table public.community_post_likes
  from public, anon, authenticated;

grant select on table public.community_post_likes
  to anon, authenticated;

grant insert, delete on table public.community_post_likes
  to authenticated;

create policy community_post_likes_select_public
on public.community_post_likes
for select
to anon, authenticated
using (true);

create policy community_post_likes_insert_own
on public.community_post_likes
for insert
to authenticated
with check (auth.uid() = user_id);

create policy community_post_likes_delete_own
on public.community_post_likes
for delete
to authenticated
using (auth.uid() = user_id);

commit;
