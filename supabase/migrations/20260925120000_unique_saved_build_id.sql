-- build_id unique pour tous les utilisateurs (audit sécurité du
-- 2026-09-23, M1).
--
-- La page de partage /build/<build_id> cherche le build public par son
-- seul build_id, alors que l'unicité n'était garantie que par
-- (user_id, build_id) : un autre utilisateur pouvait créer un build public
-- avec le même build_id qu'un lien déjà partagé, ce qui cassait ce lien
-- (deux lignes -> 404) ou le détournait (si l'auteur d'origine le
-- repassait en privé, le lien affichait le contenu de l'autre).
--
-- Rendre build_id globalement unique garde toutes les URL déjà partagées
-- valides et rend ces deux attaques impossibles : une seconde ligne avec
-- le même build_id est refusée. Les build_id sont des UUID aléatoires
-- générés dans le navigateur, révélés seulement une fois la ligne créée
-- (lien de partage) : ils ne peuvent pas être réservés à l'avance.
--
-- La contrainte (user_id, build_id) existante est conservée : c'est la
-- cible ON CONFLICT des upserts (partage, synchronisation cloud).

begin;

do $$
declare
  duplicated_build_ids integer;
begin
  select count(*) into duplicated_build_ids
  from (
    select build_id
    from public.user_saved_builds
    group by build_id
    having count(*) > 1
  ) duplicates;

  if duplicated_build_ids > 0 then
    raise exception using
      message = pg_catalog.format(
        '%s build_id partagé(s) par plusieurs lignes de user_saved_builds : '
          || 'les dédoublonner avant cette migration (voir '
          || 'scripts/session-verify-user-table-hardening-2026-09-24.sql).',
        duplicated_build_ids
      );
  end if;
end;
$$;

alter table public.user_saved_builds
  add constraint user_saved_builds_build_id_key unique (build_id);

commit;
