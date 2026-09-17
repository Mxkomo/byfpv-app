"use client";

import { useEffect, useMemo, useState } from "react";
import { useBuilderSelection } from "./builder-selection-provider";
import { sanitizeBuilderSelectionIds } from "./builder-selection-sanitizer";
import {
  areBuilderSelectionIdsEqual,
  createEmptyBuilderSelectionIds,
} from "./builder-selection-state";
import type { BuilderCatalogs } from "./load-builder-catalogs";

/** Sanitizing a persisted selection combines untrusted `localStorage`
 * content with the current catalog and runs directly in the render body
 * (see `sanitizeBuilderSelectionIds`/its compatibility evaluators). A
 * stale selection pointing at data the catalog no longer supports the
 * same way can throw there; without this guard that crashes the whole
 * builder route with no indication to the user that their picks were
 * lost, and "Retry" would just throw again since the bad selection is
 * still in storage. */
export function sanitizeBuilderSelectionIdsSafely(
  selection: ReturnType<typeof createEmptyBuilderSelectionIds>,
  catalogs: BuilderCatalogs,
) {
  try {
    return { selection: sanitizeBuilderSelectionIds(selection, catalogs), hadError: false };
  } catch (error) {
    console.error("Échec de la validation de la sélection du builder :", error);
    return { selection: createEmptyBuilderSelectionIds(), hadError: true };
  }
}

export function useSanitizedBuilderSelection(catalogs: BuilderCatalogs) {
  const { selection, setSelection, resetSelection, isHydrated } =
    useBuilderSelection();
  const [wasReset, setWasReset] = useState(false);

  const { selection: sanitizedSelection, hadError } = useMemo(
    () =>
      isHydrated
        ? sanitizeBuilderSelectionIdsSafely(selection, catalogs)
        : { selection, hadError: false },
    [catalogs, isHydrated, selection],
  );

  // Adjusting state during rendering (React's documented escape hatch for
  // deriving state from a changing value) rather than in the effect below:
  // `wasReset` must persist once set even after `resetSelection()` clears
  // `hadError` on the next render, so it can't be a plain derived value.
  if (hadError && !wasReset) {
    setWasReset(true);
  }

  useEffect(() => {
    if (!isHydrated) {
      return;
    }

    if (hadError) {
      resetSelection();
      return;
    }

    if (!areBuilderSelectionIdsEqual(selection, sanitizedSelection)) {
      setSelection(sanitizedSelection);
    }
  }, [hadError, isHydrated, resetSelection, sanitizedSelection, selection, setSelection]);

  return {
    selection: sanitizedSelection,
    isReady: isHydrated,
    wasReset,
  };
}
