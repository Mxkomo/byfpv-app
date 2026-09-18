"use client";

import { useEffect } from "react";
import { createClient } from "@/lib/supabase/client";
import {
  mergeSavedBuilds,
  parseCloudSavedBuildRecords,
} from "./saved-builder-configurations-cloud-merge";
import {
  resolveSavedBuilderConfigurationsForUser,
  type SavedBuilderConfiguration,
} from "./saved-builder-configurations";
import type { BuilderCatalogs } from "./load-builder-catalogs";

function getBrowserStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

const USER_SAVED_BUILDS_TABLE = "user_saved_builds";

type UserSavedBuildRow = {
  build_id: string;
  name: string;
  selection: unknown;
  created_at: string;
  updated_at: string;
};

function parseCloudRows(
  rows: UserSavedBuildRow[],
  catalogs: Pick<BuilderCatalogs, "fcEscStacks" | "historicalFcEscStacks">,
) {
  return parseCloudSavedBuildRecords(
    rows.map((row) => ({
      id: row.build_id,
      name: row.name,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      selection: row.selection,
    })),
    catalogs,
  );
}

export function useSyncBuildsToCloud({
  isHydrated,
  catalogs,
  getBuilds,
  commitBuilds,
}: {
  isHydrated: boolean;
  catalogs: Pick<BuilderCatalogs, "fcEscStacks" | "historicalFcEscStacks">;
  getBuilds: () => SavedBuilderConfiguration[];
  commitBuilds: (builds: SavedBuilderConfiguration[]) => void;
}) {
  useEffect(() => {
    if (!isHydrated) {
      return;
    }

    const supabase = createClient();
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      const userId = session?.user.id;

      if (event !== "SIGNED_IN" || !userId) {
        return;
      }

      void (async () => {
        const { data, error } = await supabase
          .from(USER_SAVED_BUILDS_TABLE)
          .select("build_id, name, selection, created_at, updated_at")
          .eq("user_id", userId);

        if (error) {
          console.error("Échec du chargement des configurations cloud.", error);
          return;
        }

        const cloudBuilds = parseCloudRows(
          (data ?? []) as UserSavedBuildRow[],
          catalogs,
        );

        // Re-checked here (not just on mount, see
        // saved-builder-configurations-provider.tsx) in case this SIGNED_IN
        // event fires before that effect has settled: if the locally
        // cached builds were last synced for a *different* account, they
        // must never reach the upload step below under this account's
        // user_id.
        const storage = getBrowserStorage();
        const localBuilds = storage
          ? resolveSavedBuilderConfigurationsForUser({
              storage,
              currentUserId: userId,
              catalogs,
            }).builds
          : getBuilds();
        const mergedBuilds = mergeSavedBuilds(localBuilds, cloudBuilds);

        commitBuilds(mergedBuilds);

        const cloudIds = new Set(cloudBuilds.map((build) => build.id));
        const mergedIds = new Set(mergedBuilds.map((build) => build.id));
        const buildsToUpload = localBuilds.filter(
          (build) => !cloudIds.has(build.id) && mergedIds.has(build.id),
        );

        if (buildsToUpload.length === 0) {
          return;
        }

        const { error: upsertError } = await supabase
          .from(USER_SAVED_BUILDS_TABLE)
          .upsert(
            buildsToUpload.map((build) => ({
              user_id: userId,
              build_id: build.id,
              name: build.name,
              selection: build.selection,
            })),
            { onConflict: "user_id,build_id" },
          );

        if (upsertError) {
          console.error(
            "Échec de l'envoi des configurations locales vers le cloud.",
            upsertError,
          );
        }
      })();
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [isHydrated, catalogs, getBuilds, commitBuilds]);
}
