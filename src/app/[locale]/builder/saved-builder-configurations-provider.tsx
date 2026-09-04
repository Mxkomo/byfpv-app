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
  validateSavedBuilderConfigurationName,
  writeSavedBuilderConfigurations,
  type SavedBuilderConfiguration,
} from "./saved-builder-configurations";
import { isBuilderSelectionEmpty } from "./builder-selection-state";
import type { BuilderCatalogs } from "./load-builder-catalogs";
import { loadCloudSavedBuilds } from "./cloud-saved-builds-actions";
import {
  mergeSavedBuilds,
  parseCloudSavedBuildRecords,
} from "./saved-builder-configurations-cloud-merge";
import { useSyncBuildsToCloud } from "./use-sync-builds-to-cloud";

type SavedBuilderConfigurationActionResult =
  | { ok: true }
  | { ok: false; error: string };

type SavedBuilderConfigurationsContextValue = {
  builds: SavedBuilderConfiguration[];
  isHydrated: boolean;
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

function createId() {
  try {
    return crypto.randomUUID();
  } catch {
    fallbackSavedBuildIdCounter += 1;
    return `saved-${Date.now()}-${fallbackSavedBuildIdCounter}`;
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
      const localBuilds = storage
        ? readSavedBuilderConfigurations(storage, catalogs)
        : [];

      commitBuilds(localBuilds);
      setIsHydrated(true);

      try {
        const cloudRecords = await loadCloudSavedBuilds();

        if (!isActive || cloudRecords.length <= localBuilds.length) {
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
