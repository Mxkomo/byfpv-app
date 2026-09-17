begin;

create table public.community_post_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null
    references public.community_posts(id)
    on delete cascade,
  user_id uuid not null
    references auth.users(id)
    on delete cascade,
  content text not null
    check (char_length(content) between 1 and 1000),
  created_at timestamptz not null default now()
);

create index community_post_comments_post_id_idx
  on public.community_post_comments (post_id);

create index community_post_comments_user_id_idx
  on public.community_post_comments (user_id);

alter table public.community_post_comments enable row level security;

-- Pas de UPDATE dans cette phase (pas d'édition de commentaire) : seuls
-- select/insert/delete sont accordés, à dessein.
revoke all privileges on table public.community_post_comments
  from public, anon, authenticated;

grant select on table public.community_post_comments
  to anon, authenticated;

grant insert, delete on table public.community_post_comments
  to authenticated;

create policy community_post_comments_select_public
on public.community_post_comments
for select
to anon, authenticated
using (true);

create policy community_post_comments_insert_own
on public.community_post_comments
for insert
to authenticated
with check (auth.uid() = user_id);

create policy community_post_comments_delete_own
on public.community_post_comments
for delete
to authenticated
using (auth.uid() = user_id);

commit;
