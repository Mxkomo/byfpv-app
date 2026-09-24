"use client";

import { useTranslations } from "next-intl";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { BuilderSelectionIds } from "./builder-battery-selection";
import type { BuilderSelectionStorage } from "./builder-selection-persistence";
import {
  addSavedBuilderConfiguration,
  deleteSavedBuilderConfiguration,
  duplicateSavedBuilderConfiguration,
  readSavedBuilderConfigurations,
  renameSavedBuilderConfiguration,
  replaceSavedBuilderConfigurationSelection,
  resolveSavedBuilderConfigurationsForUser,
  validateSavedBuilderConfigurationName,
  writeSavedBuilderConfigurations,
  type SavedBuilderConfiguration,
} from "./saved-builder-configurations";
import { isBuilderSelectionEmpty } from "./builder-selection-state";
import type { BuilderCatalogs } from "./load-builder-catalogs";
import { createClient } from "@/lib/supabase/client";
import { loadCloudSavedBuilds } from "./cloud-saved-builds-actions";
import {
  mergeSavedBuilds,
  parseCloudSavedBuildRecords,
} from "./saved-builder-configurations-cloud-merge";
import { useSyncBuildsToCloud } from "./use-sync-builds-to-cloud";

type SavedBuilderConfigurationActionResult =
  | { ok: true }
  | { ok: false; error: string };

export type CloudBuildDetails = {
  description: string | null;
  photoUrl: string | null;
};

type SavedBuilderConfigurationsContextValue = {
  builds: SavedBuilderConfiguration[];
  isHydrated: boolean;
  // Description/photo are cloud-only (require a user_saved_builds row, so
  // a build that was never shared publicly simply has no entry here) —
  // kept separate from SavedBuilderConfiguration, whose exact-keys parsing
  // (see saved-builder-configurations.ts) also backs plain localStorage
  // builds that know nothing about either field.
  cloudDetailsByBuildId: Record<string, CloudBuildDetails>;
  setCloudBuildDetails: (buildId: string, details: CloudBuildDetails) => void;
  saveBuild: (
    name: string,
    selection: BuilderSelectionIds,
  ) => SavedBuilderConfigurationActionResult;
  renameBuild: (id: string, name: string) => SavedBuilderConfigurationActionResult;
  deleteBuild: (id: string) => void;
  duplicateBuild: (id: string) => SavedBuilderConfigurationActionResult;
  replaceBuild: (
    id: string,
    selection: BuilderSelectionIds,
  ) => SavedBuilderConfigurationActionResult;
};

const SavedBuilderConfigurationsContext =
  createContext<SavedBuilderConfigurationsContextValue | null>(null);

let fallbackSavedBuildIdCounter = 0;

function getBrowserStorage(): BuilderSelectionStorage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

// build_id est unique pour TOUS les utilisateurs (il sert d'URL de partage
// /build/<build_id>, voir migration 20260925120000) : le repli ne doit pas
// pouvoir produire le même id sur deux navigateurs.
function createRandomSuffix() {
  try {
    const bytes = crypto.getRandomValues(new Uint8Array(8));
    return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  } catch {
    return Math.random().toString(36).slice(2, 12);
  }
}

function createId() {
  try {
    // randomUUID n'existe qu'en contexte sécurisé (HTTPS ou localhost).
    return crypto.randomUUID();
  } catch {
    fallbackSavedBuildIdCounter += 1;
    return `saved-${Date.now()}-${fallbackSavedBuildIdCounter}-${createRandomSuffix()}`;
  }
}

function nowIso() {
  return new Date().toISOString();
}

export function SavedBuilderConfigurationsProvider({
  children,
  catalogs,
}: {
  children: ReactNode;
  catalogs: BuilderCatalogs;
}) {
  const t = useTranslations("Builder.saved.errors");
  const [builds, setBuilds] = useState<SavedBuilderConfiguration[]>([]);
  const [isHydrated, setIsHydrated] = useState(false);
  const buildsRef = useRef<SavedBuilderConfiguration[]>([]);
  const [cloudDetailsByBuildId, setCloudDetailsByBuildId] = useState<
    Record<string, CloudBuildDetails>
  >({});

  const setCloudBuildDetails = useCallback(
    (buildId: string, details: CloudBuildDetails) => {
      setCloudDetailsByBuildId((current) => ({
        ...current,
        [buildId]: details,
      }));
    },
    [],
  );

  const commitBuilds = useCallback((nextBuilds: SavedBuilderConfiguration[]) => {
    buildsRef.current = nextBuilds;
    setBuilds(nextBuilds);
  }, []);

  const getBuilds = useCallback(() => buildsRef.current, []);

  useEffect(() => {
    let isActive = true;

    queueMicrotask(async () => {
      if (!isActive) {
        return;
      }

      const storage = getBrowserStorage();
      let localBuilds: SavedBuilderConfiguration[] = [];

      if (storage) {
        // Local builds carry no owner of their own — on a shared/borrowed
        // browser they may belong to whoever was signed in here before.
        // Resolve against the *currently* signed-in user before trusting
        // them as "mine": a mismatch discards the stale cache instead of
        // merging (and later re-uploading, via useSyncBuildsToCloud) a
        // previous account's builds into this one. Anonymous visitors
        // (no user) skip this check entirely — there is no account to
        // leak into yet.
        try {
          const supabase = createClient();
          const {
            data: { user },
          } = await supabase.auth.getUser();

          if (!isActive) {
            return;
          }

          localBuilds = user
            ? resolveSavedBuilderConfigurationsForUser({
                storage,
                currentUserId: user.id,
                catalogs,
              }).builds
            : readSavedBuilderConfigurations(storage, catalogs);
        } catch {
          localBuilds = readSavedBuilderConfigurations(storage, catalogs);
        }
      }

      if (!isActive) {
        return;
      }

      commitBuilds(localBuilds);
      setIsHydrated(true);

      try {
        const cloudRecords = await loadCloudSavedBuilds();

        if (!isActive) {
          return;
        }

        setCloudDetailsByBuildId(
          Object.fromEntries(
            cloudRecords.map((record) => [
              record.id,
              { description: record.description, photoUrl: record.photoUrl },
            ]),
          ),
        );

        if (cloudRecords.length <= localBuilds.length) {
          return;
        }

        const cloudBuilds = parseCloudSavedBuildRecords(cloudRecords, catalogs);

        if (!isActive || cloudBuilds.length === 0) {
          return;
        }

        commitBuilds(mergeSavedBuilds(localBuilds, cloudBuilds));
      } catch {
        // Le localStorage reste la source de vérité si le chargement cloud échoue.
      }
    });

    return () => {
      isActive = false;
    };
  }, [catalogs, commitBuilds]);

  useSyncBuildsToCloud({
    isHydrated,
    catalogs,
    getBuilds,
    commitBuilds,
  });

  useEffect(() => {
    if (!isHydrated) {
      return;
    }

    const storage = getBrowserStorage();

    if (storage) {
      writeSavedBuilderConfigurations(storage, builds);
    }
  }, [builds, isHydrated]);

  const saveBuild = useCallback(
    (name: string, selection: BuilderSelectionIds) => {
      if (!isHydrated) {
        return { ok: false, error: t("restoring") } as const;
      }

      if (!validateSavedBuilderConfigurationName(name)) {
        return { ok: false, error: t("invalidName") } as const;
      }

      if (isBuilderSelectionEmpty(selection)) {
        return { ok: false, error: t("emptyConfiguration") } as const;
      }

      const currentBuilds = buildsRef.current;
      const result = addSavedBuilderConfiguration({
        builds: currentBuilds,
        name,
        selection,
        generateId: createId,
        now: nowIso,
      });

      if (!result.ok && currentBuilds.length >= 30) {
        return {
          ok: false,
          error: t("limitReached"),
        } as const;
      }

      if (!result.ok) {
        return { ok: false, error: t(result.error) } as const;
      }

      commitBuilds(result.builds);

      return { ok: true } as const;
    },
    [commitBuilds, isHydrated, t],
  );

  const renameBuild = useCallback((id: string, name: string) => {
    if (!validateSavedBuilderConfigurationName(name)) {
      return { ok: false, error: t("invalidName") } as const;
    }

    commitBuilds(
      renameSavedBuilderConfiguration({
        builds: buildsRef.current,
        id,
        name,
        now: nowIso,
      }),
    );

    return { ok: true } as const;
  }, [commitBuilds, t]);

  const deleteBuild = useCallback((id: string) => {
    commitBuilds(deleteSavedBuilderConfiguration(buildsRef.current, id));
  }, [commitBuilds]);

  const duplicateBuild = useCallback(
    (id: string) => {
      if (!isHydrated) {
        return { ok: false, error: t("restoring") } as const;
      }

      const result = duplicateSavedBuilderConfiguration({
        builds: buildsRef.current,
        id,
        generateId: createId,
        now: nowIso,
      });

      if (!result.ok) {
        return { ok: false, error: t(result.error) } as const;
      }

      commitBuilds(result.builds);

      return { ok: true } as const;
    },
    [commitBuilds, isHydrated, t],
  );

  const replaceBuild = useCallback(
    (id: string, selection: BuilderSelectionIds) => {
      if (isBuilderSelectionEmpty(selection)) {
        return { ok: false, error: t("emptyConfiguration") } as const;
      }

      commitBuilds(
        replaceSavedBuilderConfigurationSelection({
          builds: buildsRef.current,
          id,
          selection,
          now: nowIso,
        }),
      );

      return { ok: true } as const;
    },
    [commitBuilds, t],
  );

  return (
    <SavedBuilderConfigurationsContext.Provider
      value={{
        builds,
        isHydrated,
        cloudDetailsByBuildId,
        setCloudBuildDetails,
        saveBuild,
        renameBuild,
        deleteBuild,
        duplicateBuild,
        replaceBuild,
      }}
    >
      {children}
    </SavedBuilderConfigurationsContext.Provider>
  );
}

export function useSavedBuilderConfigurations() {
  const context = useContext(SavedBuilderConfigurationsContext);

  if (!context) {
    throw new Error(
      "useSavedBuilderConfigurations doit être utilisé dans SavedBuilderConfigurationsProvider.",
    );
  }

  return context;
}
