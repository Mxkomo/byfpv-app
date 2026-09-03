"use client";

import { useEffect, useMemo } from "react";
import { useBuilderSelection } from "./builder-selection-provider";
import { sanitizeBuilderSelectionIds } from "./builder-selection-sanitizer";
import { areBuilderSelectionIdsEqual } from "./builder-selection-state";
import type { BuilderCatalogs } from "./load-builder-catalogs";

export function useSanitizedBuilderSelection(catalogs: BuilderCatalogs) {
  const { selection, setSelection, isHydrated } = useBuilderSelection();
  const sanitizedSelection = useMemo(
    () =>
      isHydrated ? sanitizeBuilderSelectionIds(selection, catalogs) : selection,
    [catalogs, isHydrated, selection],
  );

  useEffect(() => {
    if (!isHydrated) {
      return;
    }

    if (!areBuilderSelectionIdsEqual(selection, sanitizedSelection)) {
      setSelection(sanitizedSelection);
    }
  }, [isHydrated, sanitizedSelection, selection, setSelection]);

  return {
    selection: sanitizedSelection,
    isReady: isHydrated,
  };
}
