begin;

create table public.profiles (
  id uuid primary key
    references auth.users(id)
    on delete cascade,
  username text,
  flying_style text,
  country_code text default 'FR',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_username_length_check
    check (username is null or char_length(username) between 3 and 30),
  constraint profiles_username_key
    unique (username),
  constraint profiles_flying_style_check
    check (
      flying_style is null
      or flying_style in ('freestyle', 'racing', 'cinematic', 'long-range', 'autre')
    )
);

create trigger profiles_set_updated_at
before update on public.profiles
for each row
execute function public.set_updated_at();

alter table public.profiles enable row level security;

revoke all privileges on table public.profiles
  from public, anon, authenticated;

grant select on table public.profiles
  to anon, authenticated;

grant insert, update on table public.profiles
  to authenticated;

create policy profiles_select_public
on public.profiles
for select
to anon, authenticated
using (true);

create policy profiles_insert_own
on public.profiles
for insert
to authenticated
with check (auth.uid() = id);

create policy profiles_update_own
on public.profiles
for update
to authenticated
using (auth.uid() = id)
with check (auth.uid() = id);

-- Crée automatiquement une ligne de profil (vide, à compléter ensuite par
-- l'utilisateur) à chaque nouvelle inscription. security definer + search_path
-- fixé : nécessaire pour écrire dans public.profiles depuis un trigger sur
-- auth.users, où le contexte auth.uid() de l'appelant n'est pas encore celui
-- du nouvel utilisateur.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id)
  values (new.id)
  on conflict (id) do nothing;

  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row
execute function public.handle_new_user();

commit;
