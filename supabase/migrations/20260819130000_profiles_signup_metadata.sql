begin;

-- Permet de préremplir le profil (pseudo, style de vol, pays) dès la création
-- du compte à partir des métadonnées passées à supabase.auth.signUp(). Utile
-- quand la confirmation email est active : aucune session n'existe encore
-- juste après signUp(), donc la Server Action de complétion du profil
-- (src/app/auth/actions.ts) ne peut pas s'exécuter tout de suite. Le trigger
-- garantit que les valeurs choisies à l'inscription ne sont pas perdues.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, username, flying_style, country_code)
  values (
    new.id,
    nullif(trim(new.raw_user_meta_data ->> 'username'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'flying_style'), ''),
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'country_code'), ''), 'FR')
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

commit;
