begin;

create table public.component_suggestions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null
    references auth.users(id)
    on delete cascade,
  product_url text not null,
  suggested_category text not null,
  comment text,
  status text not null default 'pending',
  created_at timestamptz not null default now(),
  constraint component_suggestions_product_url_not_blank
    check (btrim(product_url) <> ''),
  constraint component_suggestions_suggested_category_not_blank
    check (btrim(suggested_category) <> ''),
  constraint component_suggestions_status_check
    check (status in ('pending', 'reviewed', 'added', 'rejected'))
);

create index component_suggestions_user_id_idx
  on public.component_suggestions (user_id);

alter table public.component_suggestions enable row level security;

-- Pas d'interface admin pour l'instant : la revue (changement de statut,
-- suppression) se fait directement dans Supabase Studio avec la clé de
-- service, qui contourne RLS. Aucun rôle client ne reçoit de privilège
-- update/delete.
revoke all privileges on table public.component_suggestions
  from public, anon, authenticated;

grant select, insert on table public.component_suggestions
  to authenticated;

create policy component_suggestions_select_own
on public.component_suggestions
for select
to authenticated
using (auth.uid() = user_id);

create policy component_suggestions_insert_own
on public.component_suggestions
for insert
to authenticated
with check (auth.uid() = user_id);

commit;
