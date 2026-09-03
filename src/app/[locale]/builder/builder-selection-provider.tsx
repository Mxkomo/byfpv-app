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

    if (storage) {
      removePersistedBuilderSelection(storage);
    }
  }, []);

  return (
    <BuilderSelectionContext.Provider
      value={{ selection, setSelection, resetSelection, isHydrated }}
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
