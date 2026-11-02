// État des filtres <-> paramètres d'URL. Clés neutres, identiques en FR et
// en EN : `q`, `sort`, une clé par filtre (valeurs séparées par des virgules),
// `<clé>_min` / `<clé>_max` pour une plage, `<clé>=1` pour une bascule.
// Les anciens liens restent lisibles : valeur brute du catalogue ("MMCX",
// "5.5-6.0 GHz") ramenée à la valeur normalisée, anciennes clés renommées.
import { toFacetKey } from "./facet-values";
import {
  CATALOG_FILTER_SORTS,
  EMPTY_CATALOG_FILTER_STATE,
  UNKNOWN_FILTER_VALUE,
  type CatalogFilterSort,
  type CatalogFilterState,
  type FilterDefinition,
  type FilterRange,
} from "./catalog-filter-engine";

const MAX_QUERY_LENGTH = 100;

function parseNumber(raw: string | null) {
  if (raw === null || raw.trim() === "") return null;
  const value = Number(raw.trim().replace(",", "."));
  return Number.isFinite(value) ? value : null;
}

function isSort(value: string | null): value is CatalogFilterSort {
  return value !== null && (CATALOG_FILTER_SORTS as readonly string[]).includes(value);
}

export type ParseFilterOptions = {
  /** Ancienne clé d'URL -> clé actuelle (ex. max_battery_cells -> cells). */
  legacyKeys?: Readonly<Record<string, string>>;
};

export function parseCatalogFilterState<E>(
  params: URLSearchParams,
  definitions: readonly FilterDefinition<E>[],
  options: ParseFilterOptions = {},
): CatalogFilterState {
  const choices: Record<string, string[]> = {};
  const ranges: Record<string, FilterRange> = {};
  const toggles: Record<string, true> = {};
  const legacyKeysFor = (key: string) =>
    Object.entries(options.legacyKeys ?? {})
      .filter(([, current]) => current === key)
      .map(([legacy]) => legacy);

  for (const definition of definitions) {
    const keys = [definition.key, ...legacyKeysFor(definition.key)];

    if (definition.kind === "choice") {
      const values = new Set<string>();
      for (const key of keys) {
        for (const raw of (params.get(key) ?? "").split(",")) {
          const value = raw.trim();
          if (value === "") continue;
          const normalized =
            value === UNKNOWN_FILTER_VALUE
              ? [value]
              : [toFacetKey(value), ...(definition.normalizeUrlValue?.(value) ?? []).map(toFacetKey)];
          for (const key of normalized) values.add(key);
        }
      }
      if (values.size > 0) choices[definition.key] = [...values];
    } else if (definition.kind === "range") {
      for (const key of keys) {
        const min = parseNumber(params.get(`${key}_min`));
        const max = parseNumber(params.get(`${key}_max`));
        if (min !== null || max !== null) {
          ranges[definition.key] = min !== null && max !== null && min > max ? { min: max, max: min } : { min, max };
          break;
        }
      }
    } else if (keys.some((key) => params.get(key) === "1")) {
      toggles[definition.key] = true;
    }
  }

  const sort = params.get("sort");
  return {
    query: (params.get("q") ?? "").trim().slice(0, MAX_QUERY_LENGTH),
    sort: isSort(sort) ? sort : EMPTY_CATALOG_FILTER_STATE.sort,
    choices,
    ranges,
    toggles,
  };
}

/** Paramètres dans l'ordre des filtres, pour une URL stable. */
export function serializeCatalogFilterState<E>(
  state: CatalogFilterState,
  definitions: readonly FilterDefinition<E>[],
): URLSearchParams {
  const params = new URLSearchParams();
  if (state.query !== "") params.set("q", state.query);

  for (const definition of definitions) {
    if (definition.kind === "choice") {
      const values = state.choices[definition.key];
      if (values && values.length > 0) params.set(definition.key, values.join(","));
    } else if (definition.kind === "range") {
      const range = state.ranges[definition.key];
      if (range?.min != null) params.set(`${definition.key}_min`, String(range.min));
      if (range?.max != null) params.set(`${definition.key}_max`, String(range.max));
    } else if (state.toggles[definition.key]) {
      params.set(definition.key, "1");
    }
  }

  if (state.sort !== EMPTY_CATALOG_FILTER_STATE.sort) params.set("sort", state.sort);
  return params;
}
