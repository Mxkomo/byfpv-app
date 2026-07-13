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

export function BuilderSelectionProvider({
  children,
}: {
  children: ReactNode;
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

      const storage = getBrowserSelectionStorage();
      const restoredSelection = storage
        ? readPersistedBuilderSelection(storage)
        : null;

      if (restoredSelection) {
        setSelection(restoredSelection);
      }

      setIsHydrated(true);
    });

    return () => {
      isActive = false;
    };
  }, []);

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
