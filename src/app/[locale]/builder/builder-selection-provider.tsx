"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from "react";
import type { BuilderSelectionIds } from "./builder-battery-selection";
import { createEmptyBuilderSelectionIds } from "./builder-selection-state";
import {
  readPersistedBuilderSelection,
  removePersistedBuilderSelection,
  writePersistedBuilderSelection,
  type BuilderSelectionStorage,
} from "./builder-selection-persistence";
import type { BuilderCatalogs } from "./load-builder-catalogs";

type BuilderSelectionContextValue = {
  selection: BuilderSelectionIds;
  setSelection: Dispatch<SetStateAction<BuilderSelectionIds>>;
  resetSelection: () => void;
  isHydrated: boolean;
  /** id of the saved build currently loaded for in-place editing (via
   * "Charger" on /builder/saved), or null when building from scratch.
   * Deliberately in-memory only (not persisted to storage): it must not
   * outlive the current tab/session, so a refresh, a closed tab, or
   * navigating outside /builder/* (which unmounts this provider) always
   * clears it — no stale "editing build X" state can resurface later and
   * silently overwrite an unrelated build. See resetSelection, which also
   * clears it for the same reason. */
  editingBuildId: string | null;
  setEditingBuildId: (id: string | null) => void;
};

const BuilderSelectionContext =
  createContext<BuilderSelectionContextValue | null>(null);

function getBrowserSelectionStorage(): BuilderSelectionStorage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function initializeBuilderSelectionFromStorage({
  storage,
  catalogs,
  onSelection,
  onReady,
  onError = console.error,
}: {
  storage: BuilderSelectionStorage | null;
  catalogs: BuilderCatalogs;
  onSelection: (selection: BuilderSelectionIds) => void;
  onReady: () => void;
  onError?: (error: unknown) => void;
}) {
  try {
    const restoredSelection = storage
      ? readPersistedBuilderSelection(storage, catalogs)
      : null;

    onSelection(restoredSelection ?? createEmptyBuilderSelectionIds());
  } catch (error) {
    onError(error);
    onSelection(createEmptyBuilderSelectionIds());
  } finally {
    onReady();
  }
}

export function BuilderSelectionProvider({
  children,
  catalogs,
}: {
  children: ReactNode;
  catalogs: BuilderCatalogs;
}) {
  const [selection, setSelection] = useState<BuilderSelectionIds>(
    createEmptyBuilderSelectionIds,
  );
  const [isHydrated, setIsHydrated] = useState(false);
  const [editingBuildId, setEditingBuildId] = useState<string | null>(null);

  useEffect(() => {
    let isActive = true;

    queueMicrotask(() => {
      if (!isActive) {
        return;
      }

      initializeBuilderSelectionFromStorage({
        storage: getBrowserSelectionStorage(),
        catalogs,
        onSelection: setSelection,
        onReady: () => setIsHydrated(true),
      });
    });

    return () => {
      isActive = false;
    };
  }, [catalogs]);

  useEffect(() => {
    if (!isHydrated) {
      return;
    }

    const storage = getBrowserSelectionStorage();

    if (storage) {
      writePersistedBuilderSelection(storage, selection);
    }
  }, [isHydrated, selection]);

  const resetSelection = useCallback(() => {
    const emptySelection = createEmptyBuilderSelectionIds();
    const storage = getBrowserSelectionStorage();

    setSelection(emptySelection);
    setEditingBuildId(null);

    if (storage) {
      removePersistedBuilderSelection(storage);
    }
  }, []);

  return (
    <BuilderSelectionContext.Provider
      value={{
        selection,
        setSelection,
        resetSelection,
        isHydrated,
        editingBuildId,
        setEditingBuildId,
      }}
    >
      {children}
    </BuilderSelectionContext.Provider>
  );
}

export function useBuilderSelection() {
  const context = useContext(BuilderSelectionContext);

  if (!context) {
    throw new Error(
      "useBuilderSelection doit être utilisé dans BuilderSelectionProvider.",
    );
  }

  return context;
}
