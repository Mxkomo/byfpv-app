"use client";

import {
  createContext,
  useContext,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from "react";
import type { BuilderSelectionIds } from "./builder-battery-selection";
import { createEmptyBuilderSelectionIds } from "./builder-selection-state";

type BuilderSelectionContextValue = {
  selection: BuilderSelectionIds;
  setSelection: Dispatch<SetStateAction<BuilderSelectionIds>>;
};

const BuilderSelectionContext =
  createContext<BuilderSelectionContextValue | null>(null);

export function BuilderSelectionProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [selection, setSelection] = useState<BuilderSelectionIds>(
    createEmptyBuilderSelectionIds,
  );

  return (
    <BuilderSelectionContext.Provider value={{ selection, setSelection }}>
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
