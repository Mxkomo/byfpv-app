begin;

-- Un CHECK constraint SQL ne peut pas porter sur un agrégat inter-lignes
-- (nombre de builds existants pour un utilisateur) : Postgres l'évalue par
-- ligne, sans accès aux autres lignes de la table. La limite de 30 builds
-- par utilisateur (cohérente avec MAX_SAVED_BUILDER_CONFIGURATIONS côté
-- localStorage, voir saved-builder-configurations.ts) est donc appliquée
-- via un trigger BEFORE INSERT, seul mécanisme SQL permettant cette
-- vérification. On distingue explicitement l'ajout d'un nouveau build de la
-- mise à jour d'un build déjà sauvegardé (upsert sur user_id+build_id) pour
-- ne jamais bloquer la modification d'un build existant une fois la limite
-- atteinte.
create or replace function public.enforce_user_saved_builds_limit()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  is_new_build boolean;
  existing_build_count integer;
begin
  select not exists (
    select 1
    from public.user_saved_builds existing
    where existing.user_id = new.user_id
      and existing.build_id = new.build_id
  ) into is_new_build;

  if is_new_build then
    select count(*)
    into existing_build_count
    from public.user_saved_builds existing
    where existing.user_id = new.user_id;

    if existing_build_count >= 30 then
      raise exception using
        errcode = '23514',
        constraint = 'user_saved_builds_limit_reached',
        message = 'La limite de 30 configurations sauvegardées dans le cloud est atteinte.';
    end if;
  end if;

  return new;
end;
$$;

create trigger user_saved_builds_enforce_limit
before insert on public.user_saved_builds
for each row
execute function public.enforce_user_saved_builds_limit();

commit;
