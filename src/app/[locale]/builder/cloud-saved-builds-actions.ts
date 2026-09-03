"use server";

import { createClient } from "@/lib/supabase/server";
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
const USER_SAVED_BUILDS_LIMIT_REACHED_ERROR = `La limite de ${USER_SAVED_BUILDS_LIMIT} configurations sauvegardées dans le cloud est atteinte.`;

export type CloudSavedBuildRecord = {
  id: string;
  name: string;
  selection: unknown;
  createdAt: string;
  updatedAt: string;
};

type UserSavedBuildRow = {
  build_id: string;
  name: string;
  selection: unknown;
  created_at: string;
  updated_at: string;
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
    .select("build_id, name, selection, created_at, updated_at")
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
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      ok: false,
      error: "Connecte-toi pour partager cette configuration.",
    };
  }

  const rateLimitResult =
    SHARE_SAVED_BUILDER_CONFIGURATION_RATE_LIMIT.consume(user.id);

  if (!rateLimitResult.allowed) {
    return {
      ok: false,
      error: "Trop de sauvegardes en peu de temps : réessaie dans une minute.",
    };
  }

  const { data: existingBuilds, error: existingBuildsError } = await supabase
    .from(USER_SAVED_BUILDS_TABLE)
    .select("build_id")
    .eq("user_id", user.id);

  if (existingBuildsError) {
    return { ok: false, error: "Échec du partage de la configuration." };
  }

  const isExistingBuild = existingBuilds.some(
    (row) => row.build_id === build.id,
  );

  if (!isExistingBuild && existingBuilds.length >= USER_SAVED_BUILDS_LIMIT) {
    return { ok: false, error: USER_SAVED_BUILDS_LIMIT_REACHED_ERROR };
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
      return { ok: false, error: USER_SAVED_BUILDS_LIMIT_REACHED_ERROR };
    }

    return { ok: false, error: "Échec du partage de la configuration." };
  }

  return { ok: true };
}
