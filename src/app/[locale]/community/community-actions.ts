"use server";

import { getTranslations } from "next-intl/server";
import { createClient } from "@/lib/supabase/server";
import { reencodeUserPhoto } from "../../../server/images/reencode-user-photo";
import { isDatabaseRateLimitError } from "../../../server/rate-limit/database-rate-limit";
import { createInMemoryRateLimiter } from "../../../server/rate-limit/in-memory-rate-limiter";
import type { BuilderSelectionIds } from "../builder/builder-battery-selection";
import { isBuilderSelectionEmpty } from "../builder/builder-selection-state";

const USER_SAVED_BUILDS_TABLE = "user_saved_builds";
const COMMUNITY_POSTS_TABLE = "community_posts";
const COMMUNITY_POST_PHOTOS_TABLE = "community_post_photos";
const COMMUNITY_POST_COMMENTS_TABLE = "community_post_comments";
const COMMUNITY_POST_LIKES_TABLE = "community_post_likes";
const COMMUNITY_PHOTOS_BUCKET = "community-photos";

const MAX_COMMUNITY_POST_TITLE_LENGTH = 100;
const MIN_COMMUNITY_POST_TITLE_LENGTH = 3;
const MAX_COMMUNITY_POST_STORY_LENGTH = 5000;
const MAX_COMMUNITY_POST_PHOTOS = 10;
const MIN_COMMENT_LENGTH = 1;
const MAX_COMMENT_LENGTH = 1000;

const MAX_COMMUNITY_PHOTO_SIZE_BYTES = 5 * 1024 * 1024; // 5 MiB, matches the
// bucket's file_size_limit (see migration
// 20260915150000_add_community_photos_storage_bucket.sql).
// Premier filtre sur le type déclaré par le navigateur ; le contenu réel est
// vérifié (et ré-encodé en WebP) par reencodeUserPhoto.
const COMMUNITY_PHOTO_ACCEPTED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

// Même politique que build-photos/updateBuildDescription : les mutations de
// texte tolèrent 60 requêtes/min, l'upload de photo (coût stockage/bande
// passante) est plus restreint à 10/min.
const CREATE_COMMUNITY_POST_RATE_LIMIT = createInMemoryRateLimiter({
  windowMs: 60_000,
  maxRequests: 20,
});
const UPDATE_COMMUNITY_POST_RATE_LIMIT = createInMemoryRateLimiter({
  windowMs: 60_000,
  maxRequests: 60,
});
const DELETE_COMMUNITY_POST_RATE_LIMIT = createInMemoryRateLimiter({
  windowMs: 60_000,
  maxRequests: 20,
});
const UPLOAD_COMMUNITY_POST_PHOTO_RATE_LIMIT = createInMemoryRateLimiter({
  windowMs: 60_000,
  maxRequests: 10,
});
const DELETE_COMMUNITY_POST_PHOTO_RATE_LIMIT = createInMemoryRateLimiter({
  windowMs: 60_000,
  maxRequests: 20,
});
const CREATE_COMMENT_RATE_LIMIT = createInMemoryRateLimiter({
  windowMs: 60_000,
  maxRequests: 20,
});
const DELETE_COMMENT_RATE_LIMIT = createInMemoryRateLimiter({
  windowMs: 60_000,
  maxRequests: 20,
});
// Un like est l'action la plus légère du site (une seule ligne, aucun
// contenu à valider) : même palier que les mutations de texte simples
// (updateBuildDescription, updateCommunityPost), plus permissif que
// créer/supprimer un post ou un commentaire.
const LIKE_POST_RATE_LIMIT = createInMemoryRateLimiter({
  windowMs: 60_000,
  maxRequests: 60,
});
const UNLIKE_POST_RATE_LIMIT = createInMemoryRateLimiter({
  windowMs: 60_000,
  maxRequests: 60,
});

function validateCommunityPostFields(title: string, story: string | null) {
  const trimmedTitle = title.trim();
  const trimmedStory = story?.trim() ?? "";

  if (
    trimmedTitle.length < MIN_COMMUNITY_POST_TITLE_LENGTH ||
    trimmedTitle.length > MAX_COMMUNITY_POST_TITLE_LENGTH
  ) {
    return { ok: false as const, errorKey: "titleInvalid" as const };
  }

  if (trimmedStory.length > MAX_COMMUNITY_POST_STORY_LENGTH) {
    return { ok: false as const, errorKey: "storyTooLong" as const };
  }

  return {
    ok: true as const,
    title: trimmedTitle,
    story: trimmedStory.length === 0 ? null : trimmedStory,
  };
}

export type CommunityEligibleBuild = {
  id: string;
  name: string;
  selection: unknown;
};

// Un post communautaire porte désormais sa propre copie de la sélection
// (voir migration 20260915160000) : le build source n'a plus besoin d'être
// public pour servir de point de départ, puisque le post ne dépend plus de
// user_saved_builds pour son affichage.
export async function listOwnCommunityEligibleBuilds(): Promise<
  CommunityEligibleBuild[]
> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return [];
  }

  const { data, error } = await supabase
    .from(USER_SAVED_BUILDS_TABLE)
    .select("id, name, selection")
    .eq("user_id", user.id)
    .order("updated_at", { ascending: false });

  if (error || !data) {
    return [];
  }

  return data as CommunityEligibleBuild[];
}

export type CreateCommunityPostResult =
  | { ok: true; postId: string }
  | { ok: false; error: string };

export async function createCommunityPost(
  selection: BuilderSelectionIds,
  title: string,
  story: string | null,
  savedBuildId?: string | null,
): Promise<CreateCommunityPostResult> {
  const t = await getTranslations("Community.errors");
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, error: t("signInRequired") };
  }

  const rateLimitResult = CREATE_COMMUNITY_POST_RATE_LIMIT.consume(user.id);
  if (!rateLimitResult.allowed) {
    return { ok: false, error: t("tooManyRequests") };
  }

  const validation = validateCommunityPostFields(title, story);
  if (!validation.ok) {
    return { ok: false, error: t(validation.errorKey) };
  }

  if (isBuilderSelectionEmpty(selection)) {
    return { ok: false, error: t("emptySelection") };
  }

  // savedBuildId n'est plus qu'une référence informative ("copié depuis ce
  // build") — voir migration 20260915160000 — mais on vérifie tout de même
  // sa propriété quand il est fourni, pour ne jamais enregistrer une
  // référence vers le build de quelqu'un d'autre.
  if (savedBuildId) {
    const { data: ownedBuild, error: ownedBuildError } = await supabase
      .from(USER_SAVED_BUILDS_TABLE)
      .select("id")
      .eq("id", savedBuildId)
      .eq("user_id", user.id)
      .maybeSingle<{ id: string }>();

    if (ownedBuildError || !ownedBuild) {
      return { ok: false, error: t("buildNotFound") };
    }
  }

  const { data, error } = await supabase
    .from(COMMUNITY_POSTS_TABLE)
    .insert({
      user_id: user.id,
      saved_build_id: savedBuildId ?? null,
      title: validation.title,
      story: validation.story,
      selection,
    })
    .select("id")
    .single<{ id: string }>();

  if (isDatabaseRateLimitError(error)) {
    return { ok: false, error: t("tooManyRequests") };
  }

  if (error || !data) {
    return { ok: false, error: t("createFailed") };
  }

  return { ok: true, postId: data.id };
}

export type UpdateCommunityPostResult =
  | { ok: true }
  | { ok: false; error: string };

export async function updateCommunityPost(
  postId: string,
  title: string,
  story: string | null,
): Promise<UpdateCommunityPostResult> {
  const t = await getTranslations("Community.errors");
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, error: t("signInRequired") };
  }

  const rateLimitResult = UPDATE_COMMUNITY_POST_RATE_LIMIT.consume(user.id);
  if (!rateLimitResult.allowed) {
    return { ok: false, error: t("tooManyRequests") };
  }

  const validation = validateCommunityPostFields(title, story);
  if (!validation.ok) {
    return { ok: false, error: t(validation.errorKey) };
  }

  const { data, error } = await supabase
    .from(COMMUNITY_POSTS_TABLE)
    .update({ title: validation.title, story: validation.story })
    .eq("id", postId)
    .eq("user_id", user.id)
    .select("id");

  if (error) {
    return { ok: false, error: t("updateFailed") };
  }

  if (!data || data.length === 0) {
    return { ok: false, error: t("postNotFound") };
  }

  return { ok: true };
}

export type DeleteCommunityPostResult =
  | { ok: true }
  | { ok: false; error: string };

export async function deleteCommunityPost(
  postId: string,
): Promise<DeleteCommunityPostResult> {
  const t = await getTranslations("Community.errors");
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, error: t("signInRequired") };
  }

  const rateLimitResult = DELETE_COMMUNITY_POST_RATE_LIMIT.consume(user.id);
  if (!rateLimitResult.allowed) {
    return { ok: false, error: t("tooManyRequests") };
  }

  const { data, error } = await supabase
    .from(COMMUNITY_POSTS_TABLE)
    .delete()
    .eq("id", postId)
    .eq("user_id", user.id)
    .select("id");

  if (error) {
    return { ok: false, error: t("deleteFailed") };
  }

  if (!data || data.length === 0) {
    return { ok: false, error: t("postNotFound") };
  }

  // Le ON DELETE CASCADE supprime les lignes community_post_photos, mais pas
  // les fichiers Storage sous-jacents : on les retire du dossier
  // {user_id}/{postId}/ séparément, en best-effort après le succès de la
  // suppression en base (un échec de nettoyage Storage ne doit pas faire
  // échouer la suppression du post, déjà actée côté données).
  const { data: objects } = await supabase.storage
    .from(COMMUNITY_PHOTOS_BUCKET)
    .list(`${user.id}/${postId}`);

  if (objects && objects.length > 0) {
    await supabase.storage
      .from(COMMUNITY_PHOTOS_BUCKET)
      .remove(objects.map((object) => `${user.id}/${postId}/${object.name}`));
  }

  return { ok: true };
}

export type UploadCommunityPostPhotoResult =
  | { ok: true; photoId: string; photoUrl: string }
  | { ok: false; error: string };

export async function uploadCommunityPostPhoto(
  postId: string,
  formData: FormData,
  index: number,
): Promise<UploadCommunityPostPhotoResult> {
  const t = await getTranslations("Community.errors");
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, error: t("signInRequired") };
  }

  const rateLimitResult = UPLOAD_COMMUNITY_POST_PHOTO_RATE_LIMIT.consume(
    user.id,
  );
  if (!rateLimitResult.allowed) {
    return { ok: false, error: t("tooManyRequests") };
  }

  const file = formData.get("photo");
  if (!(file instanceof File) || file.size === 0) {
    return { ok: false, error: t("photoRequired") };
  }

  if (!COMMUNITY_PHOTO_ACCEPTED_MIME_TYPES.has(file.type)) {
    return { ok: false, error: t("photoUnsupportedFormat") };
  }

  if (file.size > MAX_COMMUNITY_PHOTO_SIZE_BYTES) {
    return { ok: false, error: t("photoTooLarge") };
  }

  const { data: ownedPost, error: ownedPostError } = await supabase
    .from(COMMUNITY_POSTS_TABLE)
    .select("id")
    .eq("id", postId)
    .eq("user_id", user.id)
    .maybeSingle<{ id: string }>();

  if (ownedPostError || !ownedPost) {
    return { ok: false, error: t("postNotFound") };
  }

  const { count: existingPhotoCount, error: countError } = await supabase
    .from(COMMUNITY_POST_PHOTOS_TABLE)
    .select("id", { count: "exact", head: true })
    .eq("post_id", postId);

  if (countError) {
    return { ok: false, error: t("photoUploadFailed") };
  }

  if ((existingPhotoCount ?? 0) >= MAX_COMMUNITY_POST_PHOTOS) {
    return { ok: false, error: t("photoLimitReached") };
  }

  // Le type déclaré par le navigateur n'est qu'un premier filtre : le
  // contenu doit réellement se décoder en image, et il est ré-encodé (WebP,
  // métadonnées EXIF/GPS supprimées) avant d'être stocké.
  const reencoded = await reencodeUserPhoto(await file.arrayBuffer());
  if (!reencoded.ok) {
    return { ok: false, error: t("photoUnsupportedFormat") };
  }

  const path = `${user.id}/${postId}/${index}.${reencoded.photo.extension}`;
  const { error: uploadError } = await supabase.storage
    .from(COMMUNITY_PHOTOS_BUCKET)
    .upload(path, reencoded.photo.data, {
      contentType: reencoded.photo.contentType,
      upsert: true,
    });

  if (uploadError) {
    return { ok: false, error: t("photoUploadFailed") };
  }

  const {
    data: { publicUrl },
  } = supabase.storage.from(COMMUNITY_PHOTOS_BUCKET).getPublicUrl(path);

  const { data: photoRow, error: insertError } = await supabase
    .from(COMMUNITY_POST_PHOTOS_TABLE)
    .insert({ post_id: postId, photo_url: publicUrl, display_order: index })
    .select("id")
    .single<{ id: string }>();

  if (insertError || !photoRow) {
    // La photo est déjà en Storage mais sa ligne n'existe pas : on la
    // retire pour ne pas laisser un fichier orphelin sans référence.
    await supabase.storage.from(COMMUNITY_PHOTOS_BUCKET).remove([path]);

    if (isDatabaseRateLimitError(insertError)) {
      return { ok: false, error: t("tooManyRequests") };
    }

    return {
      ok: false,
      error:
        insertError?.code === "check_violation" ||
        insertError?.message?.includes("10 photos")
          ? t("photoLimitReached")
          : t("photoUploadFailed"),
    };
  }

  return { ok: true, photoId: photoRow.id, photoUrl: publicUrl };
}

export type DeleteCommunityPostPhotoResult =
  | { ok: true }
  | { ok: false; error: string };

function communityPhotoStoragePathFromPublicUrl(
  publicUrl: string,
): string | null {
  const marker = `/object/public/${COMMUNITY_PHOTOS_BUCKET}/`;
  const index = publicUrl.indexOf(marker);
  return index === -1 ? null : publicUrl.slice(index + marker.length);
}

export async function deleteCommunityPostPhoto(
  photoId: string,
): Promise<DeleteCommunityPostPhotoResult> {
  const t = await getTranslations("Community.errors");
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, error: t("signInRequired") };
  }

  const rateLimitResult = DELETE_COMMUNITY_POST_PHOTO_RATE_LIMIT.consume(
    user.id,
  );
  if (!rateLimitResult.allowed) {
    return { ok: false, error: t("tooManyRequests") };
  }

  const { data: photo, error: photoError } = await supabase
    .from(COMMUNITY_POST_PHOTOS_TABLE)
    .select("id, photo_url, post_id")
    .eq("id", photoId)
    .maybeSingle<{ id: string; photo_url: string; post_id: string }>();

  if (photoError || !photo) {
    return { ok: false, error: t("photoNotFound") };
  }

  const { data: ownedPost, error: ownedPostError } = await supabase
    .from(COMMUNITY_POSTS_TABLE)
    .select("id")
    .eq("id", photo.post_id)
    .eq("user_id", user.id)
    .maybeSingle<{ id: string }>();

  if (ownedPostError || !ownedPost) {
    return { ok: false, error: t("photoNotFound") };
  }

  const { error: deleteError } = await supabase
    .from(COMMUNITY_POST_PHOTOS_TABLE)
    .delete()
    .eq("id", photoId);

  if (deleteError) {
    return { ok: false, error: t("photoDeleteFailed") };
  }

  const path = communityPhotoStoragePathFromPublicUrl(photo.photo_url);
  if (path) {
    await supabase.storage.from(COMMUNITY_PHOTOS_BUCKET).remove([path]);
  }

  return { ok: true };
}

export type CreateCommentResult =
  | { ok: true; commentId: string }
  | { ok: false; error: string };

export async function createComment(
  postId: string,
  content: string,
): Promise<CreateCommentResult> {
  const t = await getTranslations("Community.errors");
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, error: t("signInRequired") };
  }

  const rateLimitResult = CREATE_COMMENT_RATE_LIMIT.consume(user.id);
  if (!rateLimitResult.allowed) {
    return { ok: false, error: t("tooManyRequests") };
  }

  const trimmed = content.trim();
  if (trimmed.length < MIN_COMMENT_LENGTH || trimmed.length > MAX_COMMENT_LENGTH) {
    return { ok: false, error: t("commentInvalid") };
  }

  const { data, error } = await supabase
    .from(COMMUNITY_POST_COMMENTS_TABLE)
    .insert({ post_id: postId, user_id: user.id, content: trimmed })
    .select("id")
    .single<{ id: string }>();

  if (isDatabaseRateLimitError(error)) {
    return { ok: false, error: t("tooManyRequests") };
  }

  if (error || !data) {
    return { ok: false, error: t("commentCreateFailed") };
  }

  return { ok: true, commentId: data.id };
}

export type DeleteCommentResult =
  | { ok: true }
  | { ok: false; error: string };

export async function deleteComment(
  commentId: string,
): Promise<DeleteCommentResult> {
  const t = await getTranslations("Community.errors");
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, error: t("signInRequired") };
  }

  const rateLimitResult = DELETE_COMMENT_RATE_LIMIT.consume(user.id);
  if (!rateLimitResult.allowed) {
    return { ok: false, error: t("tooManyRequests") };
  }

  const { data, error } = await supabase
    .from(COMMUNITY_POST_COMMENTS_TABLE)
    .delete()
    .eq("id", commentId)
    .eq("user_id", user.id)
    .select("id");

  if (error) {
    return { ok: false, error: t("commentDeleteFailed") };
  }

  if (!data || data.length === 0) {
    return { ok: false, error: t("commentNotFound") };
  }

  return { ok: true };
}

export type LikePostResult = { ok: true } | { ok: false; error: string };

export async function likePost(postId: string): Promise<LikePostResult> {
  const t = await getTranslations("Community.errors");
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, error: t("signInRequired") };
  }

  const rateLimitResult = LIKE_POST_RATE_LIMIT.consume(user.id);
  if (!rateLimitResult.allowed) {
    return { ok: false, error: t("tooManyRequests") };
  }

  const { error } = await supabase
    .from(COMMUNITY_POST_LIKES_TABLE)
    .insert({ post_id: postId, user_id: user.id });

  // Un like déjà posé (violation de la clé primaire composite post_id+
  // user_id, code Postgres 23505) n'est pas une erreur du point de vue de
  // l'UI : le résultat voulu (post liké par cet utilisateur) est déjà
  // atteint, on répond donc ok plutôt que d'exposer un conflit interne.
  if (isDatabaseRateLimitError(error)) {
    return { ok: false, error: t("tooManyRequests") };
  }

  if (error && error.code !== "23505") {
    return { ok: false, error: t("likeFailed") };
  }

  return { ok: true };
}

export type UnlikePostResult = { ok: true } | { ok: false; error: string };

export async function unlikePost(postId: string): Promise<UnlikePostResult> {
  const t = await getTranslations("Community.errors");
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, error: t("signInRequired") };
  }

  const rateLimitResult = UNLIKE_POST_RATE_LIMIT.consume(user.id);
  if (!rateLimitResult.allowed) {
    return { ok: false, error: t("tooManyRequests") };
  }

  const { error } = await supabase
    .from(COMMUNITY_POST_LIKES_TABLE)
    .delete()
    .eq("post_id", postId)
    .eq("user_id", user.id);

  if (error) {
    return { ok: false, error: t("unlikeFailed") };
  }

  return { ok: true };
}
