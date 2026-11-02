"use client";

import { useSearchParams } from "next/navigation";
import { useCallback, useMemo } from "react";
import type { CatalogFilterState, FilterDefinition } from "../catalog-filter-engine";
import { parseCatalogFilterState, serializeCatalogFilterState, type ParseFilterOptions } from "../catalog-filter-url";

export type FilterHistoryMode = "push" | "replace";

/** Paramètres d'URL appartenant aux filtres (actuels et anciens noms). */
function ownedParamKeys<E>(definitions: readonly FilterDefinition<E>[], options: ParseFilterOptions) {
  const keys = new Set(["q", "sort", ...Object.keys(options.legacyKeys ?? {})]);
  for (const key of [...definitions.map((definition) => definition.key), ...Object.keys(options.legacyKeys ?? {})]) {
    keys.add(key);
    keys.add(`${key}_min`);
    keys.add(`${key}_max`);
  }
  return keys;
}

/** L'état des filtres vit dans l'URL : lu depuis useSearchParams, écrit avec
 * l'API History native, que Next synchronise avec useSearchParams sans
 * recharger la page. Un choix discret (case, pastille, tri) ajoute une
 * entrée d'historique (« push ») : le retour arrière défait le dernier
 * filtre. La frappe (recherche, plages) remplace l'entrée courante. */
export function useCatalogFilterUrlState<E>(
  definitions: readonly FilterDefinition<E>[],
  options: ParseFilterOptions = {},
): [CatalogFilterState, (next: CatalogFilterState, mode?: FilterHistoryMode) => void] {
  const searchParams = useSearchParams();
  const serializedParams = searchParams.toString();
  const { legacyKeys } = options;

  const state = useMemo(
    () => parseCatalogFilterState(new URLSearchParams(serializedParams), definitions, { legacyKeys }),
    [serializedParams, definitions, legacyKeys],
  );

  const update = useCallback(
    (next: CatalogFilterState, mode: FilterHistoryMode = "push") => {
      const params = new URLSearchParams(window.location.search);
      for (const key of ownedParamKeys(definitions, { legacyKeys })) params.delete(key);
      for (const [key, value] of serializeCatalogFilterState(next, definitions)) params.append(key, value);
      const query = params.toString();
      const url = `${window.location.pathname}${query ? `?${query}` : ""}${window.location.hash}`;
      if (url === `${window.location.pathname}${window.location.search}${window.location.hash}`) return;
      window.history[mode === "push" ? "pushState" : "replaceState"](null, "", url);
    },
    [definitions, legacyKeys],
  );

  return [state, update];
}
