begin;

-- Un post communautaire doit rester lisible et modifiable même si le build
-- source est supprimé ou change : il porte désormais sa propre copie de la
-- sélection (même structure jsonb que user_saved_builds.selection), au lieu
-- de dépendre systématiquement d'un user_saved_builds existant.
alter table public.community_posts
  add column selection jsonb;

-- Backfill défensif pour d'éventuelles lignes déjà créées avec l'ancien
-- schéma (aucune donnée réelle n'existe encore à ce stade, la Phase A
-- n'ayant pas été déployée) : copie la sélection depuis le build lié.
update public.community_posts
set selection = user_saved_builds.selection
from public.user_saved_builds
where community_posts.saved_build_id = user_saved_builds.id
  and community_posts.selection is null;

alter table public.community_posts
  alter column selection set not null;

-- saved_build_id devient une référence purement informative ("copié depuis
-- ce build") : optionnelle, et ne doit plus entraîner la suppression du post
-- si le build source disparaît.
alter table public.community_posts
  alter column saved_build_id drop not null;

alter table public.community_posts
  drop constraint community_posts_saved_build_id_fkey;

alter table public.community_posts
  add constraint community_posts_saved_build_id_fkey
    foreign key (saved_build_id)
    references public.user_saved_builds(id)
    on delete set null;

commit;
