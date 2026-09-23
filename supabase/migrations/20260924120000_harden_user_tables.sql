-- Durcissement des tables utilisateur (suite de l'audit sécurité du
-- 2026-09-23, points E1, E2, M2 et faibles).
--
-- L'API REST Supabase (clé publique + JWT de l'utilisateur) permet
-- d'écrire directement dans ces tables sans passer par les Server
-- Actions : tout ce que les actions valident doit donc aussi être refusé
-- par la base elle-même.
--
-- Toutes les contraintes de ligne sont ajoutées en NOT VALID : elles
-- s'appliquent immédiatement à toute nouvelle écriture (INSERT/UPDATE),
-- sans échouer sur d'éventuelles lignes existantes non conformes. Voir
-- scripts/session-verify-user-table-hardening-2026-09-24.sql pour lister
-- ces lignes puis valider les contraintes (VALIDATE CONSTRAINT).

begin;

-- ---------------------------------------------------------------------------
-- 0. Helpers
-- ---------------------------------------------------------------------------

-- Chemin d'un objet Storage public (ex. "community-photos/<uid>/<post>/0.jpg")
-- extrait d'une URL publique, ou NULL si l'URL n'est pas une URL publique
-- Storage de ce projet. Hôtes acceptés : le projet cloud, et Supabase local
-- (127.0.0.1 / localhost, n'importe quel port) pour que la même migration
-- fonctionne en développement — une URL locale en production ne peut
-- pointer que vers la machine du visiteur lui-même (pas de tracking tiers).
-- Refuse tout caractère permettant d'échapper au chemin attendu (.., %,
-- \, ?, #, espaces).
create or replace function private.storage_public_object_path(url text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when url ~ '^(https://xosulbwabucimueulnee\.supabase\.co|http://(127\.0\.0\.1|localhost):[0-9]{1,5})/storage/v1/object/public/[^\s?#%\\]+$'
      and url !~ '\.\.'
    then pg_catalog.regexp_replace(url, '^[a-z]+://[^/]+/storage/v1/object/public/', '')
    else null
  end
$$;

-- Évaluée dans des contraintes CHECK : les rôles de l'API doivent pouvoir
-- l'exécuter (le schéma private reste non exposé par PostgREST).
revoke all on function private.storage_public_object_path(text) from public;
grant execute on function private.storage_public_object_path(text)
  to anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 1. Contraintes
-- ---------------------------------------------------------------------------

-- 1a. photo_url : uniquement une URL Storage de ce projet, dans le bucket et
-- le dossier attendus (même convention que les Server Actions :
-- community-photos/{user_id}/{post_id}/{index}.{ext} et
-- build-photos/{user_id}/{build_id}.{ext}).
-- coalesce(..., false) : storage_public_object_path renvoie NULL pour une
-- URL refusée, et une contrainte CHECK dont l'expression vaut NULL est
-- considérée comme satisfaite — sans coalesce, toute URL invalide passerait.
alter table public.community_post_photos
  add constraint community_post_photos_photo_url_storage_path check (
    coalesce(
      private.storage_public_object_path(photo_url) ~ (
        '^community-photos/[0-9a-f-]{36}/' || post_id::text || '/[0-9]+\.(jpg|png|webp)$'
      ),
      false
    )
  ) not valid;

alter table public.user_saved_builds
  add constraint user_saved_builds_photo_url_storage_path check (
    photo_url is null
    or coalesce(
      private.storage_public_object_path(photo_url) in (
        'build-photos/' || user_id::text || '/' || build_id || '.jpg',
        'build-photos/' || user_id::text || '/' || build_id || '.png',
        'build-photos/' || user_id::text || '/' || build_id || '.webp'
      ),
      false
    )
  ) not valid;

-- 1b. Longueurs et formats (mêmes limites que l'UI / les Server Actions).
alter table public.user_saved_builds
  add constraint user_saved_builds_name_max_length
    check (char_length(name) <= 80) not valid,
  add constraint user_saved_builds_build_id_format
    check (build_id ~ '^[A-Za-z0-9_-]{1,100}$') not valid,
  add constraint user_saved_builds_selection_shape
    check (
      jsonb_typeof(selection) = 'object'
      and octet_length(selection::text) <= 8192
    ) not valid;

alter table public.community_posts
  add constraint community_posts_selection_shape
    check (
      jsonb_typeof(selection) = 'object'
      and octet_length(selection::text) <= 8192
    ) not valid;

-- Liste identique à COUNTRY_OPTIONS (src/app/[locale]/auth/profile-field-options.ts).
alter table public.profiles
  add constraint profiles_country_code_allowed
    check (
      country_code is null
      or country_code in (
        'FR', 'BE', 'CH', 'DE', 'ES', 'IT', 'GB', 'NL', 'PT', 'LU',
        'US', 'CA', 'AU', 'OTHER'
      )
    ) not valid,
  -- Lettres latines (accents compris), chiffres, "_", "-", "." : pas
  -- d'espaces ni d'alphabets non latins (usurpation par homoglyphes).
  add constraint profiles_username_format
    check (
      username is null
      or username ~ '^[A-Za-z0-9À-ÖØ-öø-ÿ_.-]{3,30}$'
    ) not valid;

alter table public.component_suggestions
  add constraint component_suggestions_product_url_format
    check (
      char_length(product_url) <= 2048
      and product_url ~* '^https?://([a-z0-9-]+\.)*aliexpress\.com(:[0-9]+)?([/?#]|$)'
    ) not valid,
  add constraint component_suggestions_comment_max_length
    check (comment is null or char_length(comment) <= 1000) not valid,
  add constraint component_suggestions_category_max_length
    check (char_length(suggested_category) <= 50) not valid;

-- 1c. created_at / updated_at imposés par le serveur : ignorés en écriture
-- quelle que soit la valeur envoyée par le client.
create or replace function private.set_server_timestamps()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.created_at := pg_catalog.now();
  else
    new.created_at := old.created_at;
  end if;

  new.updated_at := pg_catalog.now();
  return new;
end;
$$;

create or replace function private.set_server_created_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.created_at := pg_catalog.now();
  else
    new.created_at := old.created_at;
  end if;

  return new;
end;
$$;

revoke all on function private.set_server_timestamps() from public;
revoke all on function private.set_server_created_at() from public;

-- Remplace les triggers set_updated_at (BEFORE UPDATE uniquement) des
-- tables utilisateur ; ceux du catalogue restent inchangés.
drop trigger if exists community_posts_set_updated_at on public.community_posts;
drop trigger if exists profiles_set_updated_at on public.profiles;
drop trigger if exists user_saved_builds_set_updated_at on public.user_saved_builds;

create trigger community_posts_server_timestamps
  before insert or update on public.community_posts
  for each row execute function private.set_server_timestamps();
create trigger profiles_server_timestamps
  before insert or update on public.profiles
  for each row execute function private.set_server_timestamps();
create trigger user_saved_builds_server_timestamps
  before insert or update on public.user_saved_builds
  for each row execute function private.set_server_timestamps();

create trigger community_post_comments_server_created_at
  before insert or update on public.community_post_comments
  for each row execute function private.set_server_created_at();
create trigger community_post_likes_server_created_at
  before insert or update on public.community_post_likes
  for each row execute function private.set_server_created_at();
create trigger community_post_photos_server_created_at
  before insert or update on public.community_post_photos
  for each row execute function private.set_server_created_at();
create trigger component_suggestions_server_created_at
  before insert or update on public.component_suggestions
  for each row execute function private.set_server_created_at();

-- 1d. saved_build_id d'un post : uniquement un build appartenant à
-- l'auteur du post. Exécutée avec les droits de l'appelant : un build
-- privé d'un autre utilisateur est de toute façon invisible (RLS), donc
-- refusé.
create or replace function private.enforce_community_post_saved_build_owner()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.saved_build_id is not null and not exists (
    select 1
    from public.user_saved_builds build
    where build.id = new.saved_build_id
      and build.user_id = new.user_id
  ) then
    raise exception using
      errcode = '23514',
      constraint = 'community_posts_saved_build_owner',
      message = 'Le build référencé n''appartient pas à l''auteur du post.';
  end if;

  return new;
end;
$$;

revoke all on function private.enforce_community_post_saved_build_owner() from public;

create trigger community_posts_saved_build_owner
  before insert or update of saved_build_id, user_id on public.community_posts
  for each row execute function private.enforce_community_post_saved_build_owner();

-- ---------------------------------------------------------------------------
-- 2. Droits UPDATE par colonne
-- ---------------------------------------------------------------------------

-- updateCommunityPost ne modifie que title et story.
revoke update on table public.community_posts from anon, authenticated;
grant update (title, story) on table public.community_posts to authenticated;

-- shareSavedBuilderConfiguration et use-sync-builds-to-cloud font un upsert
-- PostgREST (ON CONFLICT DO UPDATE SET <toutes les colonnes envoyées>,
-- y compris user_id et build_id — la policy RLS empêche de changer
-- user_id) ; uploadBuildPhoto met à jour photo_url, updateBuildDescription
-- description.
revoke update on table public.user_saved_builds from anon, authenticated;
grant update (user_id, build_id, name, selection, is_public, description, photo_url)
  on table public.user_saved_builds to authenticated;

-- completeUserProfile ne modifie que ces trois colonnes.
revoke update on table public.profiles from anon, authenticated;
grant update (username, flying_style, country_code)
  on table public.profiles to authenticated;

-- ---------------------------------------------------------------------------
-- 3. Rate limiting en base
-- ---------------------------------------------------------------------------

-- BEFORE INSERT : refuse l'écriture si l'utilisateur authentifié a déjà
-- inséré TG_ARGV[0] lignes dans cette table depuis TG_ARGV[1]. Ignoré
-- quand auth.uid() est NULL (service_role, scripts d'administration).
-- Erreur PT429 : PostgREST la renvoie en HTTP 429 avec le code "PT429".
create or replace function private.enforce_user_insert_rate_limit()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  max_rows integer := tg_argv[0]::integer;
  time_window interval := tg_argv[1]::interval;
  recent_rows integer;
begin
  if current_user_id is null then
    return new;
  end if;

  -- Sérialise les insertions concurrentes d'un même utilisateur sur une
  -- même table (sinon N requêtes parallèles verraient toutes le même
  -- compte).
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(tg_table_name || ':' || current_user_id::text, 0)
  );

  if tg_table_name = 'community_post_photos' then
    select count(*) into recent_rows
    from public.community_post_photos photo
    join public.community_posts post on post.id = photo.post_id
    where post.user_id = current_user_id
      and photo.created_at > pg_catalog.now() - time_window;
  else
    execute pg_catalog.format(
      'select count(*) from %I.%I where user_id = $1 and created_at > pg_catalog.now() - $2',
      tg_table_schema,
      tg_table_name
    )
    into recent_rows
    using current_user_id, time_window;
  end if;

  if recent_rows >= max_rows then
    raise exception using
      errcode = 'PT429',
      message = 'rate_limit_exceeded',
      detail = pg_catalog.format('%s: max %s par %s', tg_table_name, max_rows, time_window);
  end if;

  return new;
end;
$$;

revoke all on function private.enforce_user_insert_rate_limit() from public;

-- Seuils : largement au-dessus d'un usage normal (un post avec 10 photos
-- puis quelques retouches, une conversation animée), mais bloquent un
-- script qui boucle.
create trigger community_posts_rate_limit
  before insert on public.community_posts
  for each row execute function private.enforce_user_insert_rate_limit('10', '1 hour');
create trigger community_post_comments_rate_limit
  before insert on public.community_post_comments
  for each row execute function private.enforce_user_insert_rate_limit('10', '5 minutes');
create trigger community_post_likes_rate_limit
  before insert on public.community_post_likes
  for each row execute function private.enforce_user_insert_rate_limit('60', '10 minutes');
create trigger community_post_photos_rate_limit
  before insert on public.community_post_photos
  for each row execute function private.enforce_user_insert_rate_limit('30', '10 minutes');
create trigger component_suggestions_rate_limit
  before insert on public.component_suggestions
  for each row execute function private.enforce_user_insert_rate_limit('10', '24 hours');

-- Index pour les comptages ci-dessus.
create index if not exists community_posts_user_id_created_at_idx
  on public.community_posts (user_id, created_at);
create index if not exists community_post_comments_user_id_created_at_idx
  on public.community_post_comments (user_id, created_at);
create index if not exists community_post_likes_user_id_created_at_idx
  on public.community_post_likes (user_id, created_at);
create index if not exists component_suggestions_user_id_created_at_idx
  on public.component_suggestions (user_id, created_at);

-- ---------------------------------------------------------------------------
-- 4. Policies RLS : (select auth.uid()), photo_url liée à l'auteur,
--    SELECT unique sur user_saved_builds
-- ---------------------------------------------------------------------------

alter policy community_post_comments_delete_own on public.community_post_comments
  using ((select auth.uid()) = user_id);
alter policy community_post_comments_insert_own on public.community_post_comments
  with check ((select auth.uid()) = user_id);

alter policy community_post_likes_delete_own on public.community_post_likes
  using ((select auth.uid()) = user_id);
alter policy community_post_likes_insert_own on public.community_post_likes
  with check ((select auth.uid()) = user_id);

alter policy community_post_photos_delete_own on public.community_post_photos
  using (exists (
    select 1 from public.community_posts post
    where post.id = community_post_photos.post_id
      and post.user_id = (select auth.uid())
  ));
-- Le 9e segment de l'URL ("https:", "", hôte, storage, v1, object, public,
-- community-photos, <uid>) est le dossier du propriétaire ; la contrainte
-- community_post_photos_photo_url_storage_path garantit la structure.
alter policy community_post_photos_insert_own on public.community_post_photos
  with check (
    exists (
      select 1 from public.community_posts post
      where post.id = community_post_photos.post_id
        and post.user_id = (select auth.uid())
    )
    and pg_catalog.split_part(photo_url, '/', 9) = (select auth.uid())::text
  );

alter policy community_posts_delete_own on public.community_posts
  using ((select auth.uid()) = user_id);
alter policy community_posts_insert_own on public.community_posts
  with check ((select auth.uid()) = user_id);
alter policy community_posts_update_own on public.community_posts
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

alter policy component_suggestions_insert_own on public.component_suggestions
  with check ((select auth.uid()) = user_id);
alter policy component_suggestions_select_own on public.component_suggestions
  using ((select auth.uid()) = user_id);

alter policy profiles_insert_own on public.profiles
  with check ((select auth.uid()) = id);
alter policy profiles_update_own on public.profiles
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

alter policy user_saved_builds_delete_own on public.user_saved_builds
  using ((select auth.uid()) = user_id);
alter policy user_saved_builds_insert_own on public.user_saved_builds
  with check ((select auth.uid()) = user_id);
alter policy user_saved_builds_update_own on public.user_saved_builds
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Une seule policy SELECT (Advisor : multiple_permissive_policies) : ses
-- propres builds, ou n'importe quel build public (anon compris).
drop policy user_saved_builds_select_own on public.user_saved_builds;
drop policy user_saved_builds_select_public on public.user_saved_builds;
create policy user_saved_builds_select_own_or_public
  on public.user_saved_builds
  for select
  to anon, authenticated
  using (is_public or (select auth.uid()) = user_id);

-- ---------------------------------------------------------------------------
-- 5. Storage : plus de listing anonyme des buckets publics
-- ---------------------------------------------------------------------------

-- Les URL /storage/v1/object/public/... d'un bucket public ne passent pas
-- par la RLS : les images restent affichables sans policy SELECT. Une
-- policy SELECT limitée au propriétaire reste nécessaire pour list()
-- (nettoyage à la suppression d'un post), remove() et upload(upsert), qui
-- relisent l'objet.
drop policy build_photos_public_read on storage.objects;
drop policy community_photos_public_read on storage.objects;

create policy build_photos_select_own
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'build-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy community_photos_select_own
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'community-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

alter policy build_photos_insert_own on storage.objects
  with check (
    bucket_id = 'build-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
alter policy build_photos_update_own on storage.objects
  using (
    bucket_id = 'build-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'build-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
alter policy build_photos_delete_own on storage.objects
  using (
    bucket_id = 'build-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
alter policy community_photos_insert_own on storage.objects
  with check (
    bucket_id = 'community-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
alter policy community_photos_update_own on storage.objects
  using (
    bucket_id = 'community-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'community-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
alter policy community_photos_delete_own on storage.objects
  using (
    bucket_id = 'community-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- ---------------------------------------------------------------------------
-- 6. Petits correctifs
-- ---------------------------------------------------------------------------

-- component_slug_aliases : lecture seule pour les rôles de l'API (était
-- GRANT ALL ; seule la RLS empêchait les écritures).
revoke all on table public.component_slug_aliases from anon, authenticated;
grant select on table public.component_slug_aliases to anon, authenticated;

-- RLS sur les deux tables private qui ne l'avaient pas (schéma non exposé,
-- défense en profondeur ; le pipeline d'import écrit en tant que
-- propriétaire des tables, non soumis à la RLS).
alter table private.provider_product_structured_spec_sources enable row level security;
alter table private.provider_product_structured_spec_source_events enable row level security;

-- search_path vide (Advisor : function_search_path_mutable) ; ces
-- fonctions qualifient déjà tous leurs objets.
alter function public.set_updated_at() set search_path = '';
alter function public.check_community_post_photos_limit() set search_path = '';

-- handle_new_user : search_path vide, et assainit les métadonnées
-- d'inscription (fournies par le client) pour que les contraintes de
-- profiles ci-dessus ne puissent jamais faire échouer une inscription —
-- une valeur invalide est simplement ignorée, l'utilisateur la corrige
-- ensuite depuis son profil.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  requested_username text := nullif(pg_catalog.btrim(new.raw_user_meta_data ->> 'username'), '');
  requested_flying_style text := nullif(pg_catalog.btrim(new.raw_user_meta_data ->> 'flying_style'), '');
  requested_country_code text := nullif(pg_catalog.btrim(new.raw_user_meta_data ->> 'country_code'), '');
begin
  insert into public.profiles (id, username, flying_style, country_code)
  values (
    new.id,
    case
      when requested_username ~ '^[A-Za-z0-9À-ÖØ-öø-ÿ_.-]{3,30}$'
        and not exists (
          select 1 from public.profiles existing
          where existing.username = requested_username
        )
      then requested_username
    end,
    case
      when requested_flying_style in ('freestyle', 'racing', 'cinematic', 'long-range', 'autre')
      then requested_flying_style
    end,
    case
      when requested_country_code in (
        'FR', 'BE', 'CH', 'DE', 'ES', 'IT', 'GB', 'NL', 'PT', 'LU',
        'US', 'CA', 'AU', 'OTHER'
      )
      then requested_country_code
      else 'FR'
    end
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

-- Fonctions SECURITY DEFINER appelées uniquement par des triggers : pas
-- d'exécution directe via /rest/v1/rpc (Advisor :
-- anon/authenticated_security_definer_function_executable). Un trigger
-- n'a pas besoin du privilège EXECUTE de l'utilisateur qui écrit.
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.check_community_post_photos_limit() from public, anon, authenticated;

commit;
