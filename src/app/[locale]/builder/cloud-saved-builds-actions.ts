"use server";

import { getTranslations } from "next-intl/server";
import { createClient } from "@/lib/supabase/server";
import { reencodeUserPhoto } from "../../../server/images/reencode-user-photo";
import { createInMemoryRateLimiter } from "../../../server/rate-limit/in-memory-rate-limiter";

const USER_SAVED_BUILDS_TABLE = "user_saved_builds";

// Anti-abus avant l'ouverture publique de ByFPV (voir audit sécurité) : un
// utilisateur authentifié ne peut pas saturer user_saved_builds en boucle.
const SHARE_SAVED_BUILDER_CONFIGURATION_RATE_LIMIT = createInMemoryRateLimiter(
  { windowMs: 60_000, maxRequests: 60 },
);

// Cohérent avec MAX_SAVED_BUILDER_CONFIGURATIONS (saved-builder-configurations.ts)
// et avec le trigger public.enforce_user_saved_builds_limit (voir migration
// 20260829120000_limit_user_saved_builds_per_user.sql), qui applique la même
// limite au niveau base de données comme filet de sécurité.
const USER_SAVED_BUILDS_LIMIT = 30;

export type CloudSavedBuildRecord = {
  id: string;
  name: string;
  selection: unknown;
  createdAt: string;
  updatedAt: string;
  description: string | null;
  photoUrl: string | null;
};

type UserSavedBuildRow = {
  build_id: string;
  name: string;
  selection: unknown;
  created_at: string;
  updated_at: string;
  description: string | null;
  photo_url: string | null;
};

export async function loadCloudSavedBuilds(): Promise<CloudSavedBuildRecord[]> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return [];
  }

  const { data, error } = await supabase
    .from(USER_SAVED_BUILDS_TABLE)
    .select("build_id, name, selection, created_at, updated_at, description, photo_url")
    .eq("user_id", user.id)
    .order("updated_at", { ascending: false });

  if (error || !data) {
    return [];
  }

  return (data as UserSavedBuildRow[]).map((row) => ({
    id: row.build_id,
    name: row.name,
    selection: row.selection,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    description: row.description,
    photoUrl: row.photo_url,
  }));
}

export type ShareSavedBuilderConfigurationResult =
  | { ok: true }
  | { ok: false; error: string };

export async function shareSavedBuilderConfiguration(build: {
  id: string;
  name: string;
  selection: unknown;
}): Promise<ShareSavedBuilderConfigurationResult> {
  const t = await getTranslations("Builder.saved.errors");
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      ok: false,
      error: t("signInRequired"),
    };
  }

  const rateLimitResult =
    SHARE_SAVED_BUILDER_CONFIGURATION_RATE_LIMIT.consume(user.id);

  if (!rateLimitResult.allowed) {
    return {
      ok: false,
      error: t("tooManyShares"),
    };
  }

  const { data: existingBuilds, error: existingBuildsError } = await supabase
    .from(USER_SAVED_BUILDS_TABLE)
    .select("build_id")
    .eq("user_id", user.id);

  if (existingBuildsError) {
    return { ok: false, error: t("shareFailed") };
  }

  const isExistingBuild = existingBuilds.some(
    (row) => row.build_id === build.id,
  );
  const cloudLimitReachedError = t("cloudLimitReached", {
    limit: USER_SAVED_BUILDS_LIMIT,
  });

  if (!isExistingBuild && existingBuilds.length >= USER_SAVED_BUILDS_LIMIT) {
    return { ok: false, error: cloudLimitReachedError };
  }

  const { error } = await supabase.from(USER_SAVED_BUILDS_TABLE).upsert(
    {
      user_id: user.id,
      build_id: build.id,
      name: build.name,
      selection: build.selection,
      is_public: true,
    },
    { onConflict: "user_id,build_id" },
  );

  if (error) {
    // Filet de sécurité si la limite a été atteinte entre la vérification
    // ci-dessus et l'upsert (ex. requêtes concurrentes) : le trigger
    // public.enforce_user_saved_builds_limit lève un check_violation (23514).
    if (error.code === "23514") {
      return { ok: false, error: cloudLimitReachedError };
    }

    return { ok: false, error: t("shareFailed") };
  }

  return { ok: true };
}

const BUILD_PHOTOS_BUCKET = "build-photos";
const MAX_BUILD_PHOTO_SIZE_BYTES = 5 * 1024 * 1024; // 5 MiB, matches the
// bucket's file_size_limit (see migration
// 20260915130000_add_build_photos_storage_bucket.sql) — checked here too so
// oversized uploads fail fast with a clear message instead of a raw storage
// error.
// Premier filtre sur le type déclaré par le navigateur ; le contenu réel est
// vérifié (et ré-encodé en WebP) par reencodeUserPhoto.
const BUILD_PHOTO_ACCEPTED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

// Anti-abus : l'upload d'image est plus coûteux (bande passante, stockage)
// qu'une simple écriture de ligne, fenêtre plus stricte que le partage.
const UPLOAD_BUILD_PHOTO_RATE_LIMIT = createInMemoryRateLimiter({
  windowMs: 60_000,
  maxRequests: 10,
});

function buildPhotoStoragePathFromPublicUrl(publicUrl: string): string | null {
  const marker = `/object/public/${BUILD_PHOTOS_BUCKET}/`;
  const index = publicUrl.indexOf(marker);
  return index === -1 ? null : publicUrl.slice(index + marker.length);
}

export type UploadBuildPhotoResult =
  | { ok: true; photoUrl: string }
  | { ok: false; error: string };

export async function uploadBuildPhoto(
  buildId: string,
  formData: FormData,
): Promise<UploadBuildPhotoResult> {
  const t = await getTranslations("Builder.saved.errors");
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, error: t("signInRequired") };
  }

  const rateLimitResult = UPLOAD_BUILD_PHOTO_RATE_LIMIT.consume(user.id);
  if (!rateLimitResult.allowed) {
    return { ok: false, error: t("tooManyShares") };
  }

  const file = formData.get("photo");
  if (!(file instanceof File) || file.size === 0) {
    return { ok: false, error: t("photoRequired") };
  }

  if (!BUILD_PHOTO_ACCEPTED_MIME_TYPES.has(file.type)) {
    return { ok: false, error: t("photoUnsupportedFormat") };
  }

  if (file.size > MAX_BUILD_PHOTO_SIZE_BYTES) {
    return { ok: false, error: t("photoTooLarge") };
  }

  const { data: existingBuild, error: existingBuildError } = await supabase
    .from(USER_SAVED_BUILDS_TABLE)
    .select("photo_url")
    .eq("user_id", user.id)
    .eq("build_id", buildId)
    .maybeSingle<{ photo_url: string | null }>();

  if (existingBuildError || !existingBuild) {
    return { ok: false, error: t("buildNotFound") };
  }

  // Le type déclaré par le navigateur n'est qu'un premier filtre : le
  // contenu doit réellement se décoder en image, et il est ré-encodé (WebP,
  // métadonnées EXIF/GPS supprimées) avant d'être stocké.
  const reencoded = await reencodeUserPhoto(await file.arrayBuffer());
  if (!reencoded.ok) {
    return { ok: false, error: t("photoUnsupportedFormat") };
  }

  const path = `${user.id}/${buildId}.${reencoded.photo.extension}`;
  const previousPath = existingBuild.photo_url
    ? buildPhotoStoragePathFromPublicUrl(existingBuild.photo_url)
    : null;

  const { error: uploadError } = await supabase.storage
    .from(BUILD_PHOTOS_BUCKET)
    .upload(path, reencoded.photo.data, {
      contentType: reencoded.photo.contentType,
      upsert: true,
    });

  if (uploadError) {
    return { ok: false, error: t("photoUploadFailed") };
  }

  const {
    data: { publicUrl },
  } = supabase.storage.from(BUILD_PHOTOS_BUCKET).getPublicUrl(path);

  const { error: updateError } = await supabase
    .from(USER_SAVED_BUILDS_TABLE)
    .update({ photo_url: publicUrl })
    .eq("user_id", user.id)
    .eq("build_id", buildId);

  if (updateError) {
    return { ok: false, error: t("photoUploadFailed") };
  }

  // Le remplacement par un fichier de même extension écrase déjà l'objet en
  // place (upsert). Ce n'est qu'un changement de format (ex. png -> webp)
  // qui laisse un fichier orphelin sous l'ancien chemin — supprimé une fois
  // le nouveau photo_url confirmé en base, jamais avant (en cas d'échec de
  // l'upload ou de l'update, l'ancienne photo doit rester intacte).
  if (previousPath && previousPath !== path) {
    await supabase.storage.from(BUILD_PHOTOS_BUCKET).remove([previousPath]);
  }

  return { ok: true, photoUrl: publicUrl };
}

const MAX_BUILD_DESCRIPTION_LENGTH = 1000;

// Même fenêtre que le partage : une simple écriture de texte, pas de coût
// stockage/bande passante additionnel contrairement à uploadBuildPhoto.
const UPDATE_BUILD_DESCRIPTION_RATE_LIMIT = createInMemoryRateLimiter({
  windowMs: 60_000,
  maxRequests: 60,
});

export type UpdateBuildDescriptionResult =
  | { ok: true }
  | { ok: false; error: string };

export async function updateBuildDescription(
  buildId: string,
  description: string,
): Promise<UpdateBuildDescriptionResult> {
  const t = await getTranslations("Builder.saved.errors");
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, error: t("signInRequired") };
  }

  const rateLimitResult = UPDATE_BUILD_DESCRIPTION_RATE_LIMIT.consume(user.id);
  if (!rateLimitResult.allowed) {
    return { ok: false, error: t("tooManyShares") };
  }

  const trimmed = description.trim();
  if (trimmed.length > MAX_BUILD_DESCRIPTION_LENGTH) {
    return { ok: false, error: t("descriptionTooLong") };
  }

  const { data, error } = await supabase
    .from(USER_SAVED_BUILDS_TABLE)
    .update({ description: trimmed.length === 0 ? null : trimmed })
    .eq("user_id", user.id)
    .eq("build_id", buildId)
    .select("build_id");

  if (error) {
    return { ok: false, error: t("descriptionUpdateFailed") };
  }

  if (!data || data.length === 0) {
    return { ok: false, error: t("buildNotFound") };
  }

  return { ok: true };
}
