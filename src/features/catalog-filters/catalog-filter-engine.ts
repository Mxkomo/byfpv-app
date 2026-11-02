// Moteur de filtres commun (catalogue et Builder,
// docs/filters-redesign-2026-11-02.md). Fonctions pures, sans i18n : les
// libellés passent par un traducteur injecté.
//
// Une ligne de résultat est un produit : une famille (ses variantes) ou une
// fiche seule. Une ligne est retenue quand UNE MÊME variante satisfait tous
// les filtres actifs — une famille MMCX RHCP + SMA LHCP ne répond pas à
// « MMCX + LHCP ».
import { toFacetKey } from "./facet-values";

export const UNKNOWN_FILTER_VALUE = "unknown";

export const CATALOG_FILTER_SORTS = ["relevance", "price-asc", "price-desc", "name"] as const;
export type CatalogFilterSort = (typeof CATALOG_FILTER_SORTS)[number];

export type FilterTranslator = (key: string, values?: Record<string, string | number>) => string;
export type FilterLabelContext = { t: FilterTranslator; locale: string };

/** Ce que le moteur sait d'une fiche : le composant, son prix affiché
 * (meilleure offre, sinon prix catalogue) et s'il a une offre. */
export type FilterEntryBase = {
  component: { id: string; slug: string; brand: string; model: string };
  priceCents: number | null;
  hasOffer: boolean;
};

export type ChoiceFilterDefinition<E> = {
  kind: "choice";
  key: string;
  /** Clé de message sous CatalogFilters.labels. */
  labelKey: string;
  /** Valeurs (normalisées, affichables) d'une fiche ; [] = non renseigné. */
  getValues: (entry: E) => readonly string[];
  formatValue?: (value: string, context: FilterLabelContext) => string;
  compareValues?: (first: string, second: string) => number;
  /** Lit une valeur d'un ancien lien (valeur brute du catalogue). */
  normalizeUrlValue?: (raw: string) => readonly string[];
  /** Nombre d'options visibles avant « Voir plus ». */
  maxVisibleOptions?: number;
  collapsedByDefault?: boolean;
};

export type RangeFilterDefinition<E> = {
  kind: "range";
  key: string;
  labelKey: string;
  /** Unité affichée ; "currency" = euros. */
  unit: string;
  step: number;
  getValue: (entry: E) => number | null;
  collapsedByDefault?: boolean;
};

export type ToggleFilterDefinition<E> = {
  kind: "toggle";
  key: string;
  labelKey: string;
  hintKey?: string;
  test: (entry: E) => boolean;
};

export type FilterDefinition<E> =
  | ChoiceFilterDefinition<E>
  | RangeFilterDefinition<E>
  | ToggleFilterDefinition<E>;

export type FilterRange = { min: number | null; max: number | null };

export type CatalogFilterState = {
  query: string;
  sort: CatalogFilterSort;
  choices: Readonly<Record<string, readonly string[]>>;
  ranges: Readonly<Record<string, FilterRange>>;
  toggles: Readonly<Record<string, true>>;
};

export const EMPTY_CATALOG_FILTER_STATE: CatalogFilterState = {
  query: "",
  sort: "relevance",
  choices: {},
  ranges: {},
  toggles: {},
};

export function hasActiveFilters(state: CatalogFilterState) {
  return (
    state.query !== "" ||
    Object.keys(state.choices).length > 0 ||
    Object.keys(state.ranges).length > 0 ||
    Object.keys(state.toggles).length > 0
  );
}

// ---- Modifications d'état (immuables) ---------------------------------------

export function toggleChoiceValue(state: CatalogFilterState, key: string, value: string): CatalogFilterState {
  const current = state.choices[key] ?? [];
  const next = current.includes(value) ? current.filter((entry) => entry !== value) : [...current, value];
  const choices = { ...state.choices };
  if (next.length === 0) delete choices[key];
  else choices[key] = next;
  return { ...state, choices };
}

export function setRangeValue(state: CatalogFilterState, key: string, range: FilterRange): CatalogFilterState {
  const ranges = { ...state.ranges };
  if (range.min === null && range.max === null) delete ranges[key];
  else ranges[key] = range;
  return { ...state, ranges };
}

export function setToggleValue(state: CatalogFilterState, key: string, checked: boolean): CatalogFilterState {
  const toggles = { ...state.toggles };
  if (checked) toggles[key] = true;
  else delete toggles[key];
  return { ...state, toggles };
}

export function clearFilters(state: CatalogFilterState): CatalogFilterState {
  return { ...EMPTY_CATALOG_FILTER_STATE, sort: state.sort };
}

// ---- Lignes (familles) --------------------------------------------------------

export type FilterFamilyRef = { slug: string; name: string; brand: string };

export type FilterRow<E extends FilterEntryBase> = {
  key: string;
  family: FilterFamilyRef | null;
  entries: E[];
};

/** Regroupe les fiches par famille, dans l'ordre de première apparition. */
export function buildFilterRows<E extends FilterEntryBase>(
  entries: readonly E[],
  getFamily: (entry: E) => FilterFamilyRef | null,
): FilterRow<E>[] {
  const rows = new Map<string, FilterRow<E>>();

  for (const entry of entries) {
    const family = getFamily(entry);
    const key = family ? `family:${family.slug}` : `component:${entry.component.id}`;
    const row = rows.get(key);
    if (row) row.entries.push(entry);
    else rows.set(key, { key, family, entries: [entry] });
  }

  return [...rows.values()];
}

// ---- Correspondance ---------------------------------------------------------

function normalizeSearchText(value: string) {
  return value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();
}

function matchesQuery(entry: FilterEntryBase, familyName: string | null, query: string) {
  if (query === "") return true;
  const haystack = normalizeSearchText(
    `${entry.component.brand} ${entry.component.model} ${familyName ?? ""}`,
  );
  return normalizeSearchText(query)
    .split(/\s+/)
    .filter(Boolean)
    .every((word) => haystack.includes(word));
}

function choiceKeys<E>(definition: ChoiceFilterDefinition<E>, entry: E) {
  const keys = definition.getValues(entry).map(toFacetKey);
  return keys.length === 0 ? [UNKNOWN_FILTER_VALUE] : keys;
}

function matchesDefinition<E>(definition: FilterDefinition<E>, entry: E, state: CatalogFilterState) {
  if (definition.kind === "choice") {
    const selected = state.choices[definition.key];
    if (!selected || selected.length === 0) return true;
    return choiceKeys(definition, entry).some((key) => selected.includes(key));
  }

  if (definition.kind === "range") {
    const range = state.ranges[definition.key];
    if (!range) return true;
    const value = definition.getValue(entry);
    if (value === null) return false;
    return (range.min === null || value >= range.min) && (range.max === null || value <= range.max);
  }

  return !state.toggles[definition.key] || definition.test(entry);
}

/** Une fiche satisfait-elle la recherche et tous les filtres (sauf
 * `exceptKey`, pour les comptes disjonctifs) ? */
export function entryMatchesFilters<E extends FilterEntryBase>(
  entry: E,
  definitions: readonly FilterDefinition<E>[],
  state: CatalogFilterState,
  options: { familyName?: string | null; exceptKey?: string } = {},
) {
  return (
    matchesQuery(entry, options.familyName ?? null, state.query) &&
    definitions.every(
      (definition) => definition.key === options.exceptKey || matchesDefinition(definition, entry, state),
    )
  );
}

export type FilterRowMatch<E extends FilterEntryBase> = {
  row: FilterRow<E>;
  /** Variantes qui satisfont tous les filtres (au moins une). */
  matching: E[];
};

export function filterRows<E extends FilterEntryBase>(
  rows: readonly FilterRow<E>[],
  definitions: readonly FilterDefinition<E>[],
  state: CatalogFilterState,
): FilterRowMatch<E>[] {
  return rows.flatMap((row) => {
    const matching = row.entries.filter((entry) =>
      entryMatchesFilters(entry, definitions, state, { familyName: row.family?.name }),
    );
    return matching.length > 0 ? [{ row, matching }] : [];
  });
}

// ---- Panneau : options et comptes ------------------------------------------

export type ChoiceFacetOption = { value: string; label: string; count: number; isSelected: boolean };

export type FacetView =
  | {
      kind: "choice";
      key: string;
      labelKey: string;
      options: ChoiceFacetOption[];
      maxVisibleOptions: number | null;
      collapsedByDefault: boolean;
      activeCount: number;
    }
  | {
      kind: "range";
      key: string;
      labelKey: string;
      unit: string;
      step: number;
      bounds: { min: number; max: number };
      value: FilterRange | null;
      collapsedByDefault: boolean;
      activeCount: number;
    }
  | {
      kind: "toggle";
      key: string;
      labelKey: string;
      hintKey: string | null;
      count: number;
      isChecked: boolean;
      activeCount: number;
    };

function countRows<E extends FilterEntryBase>(
  rows: readonly FilterRow<E>[],
  definitions: readonly FilterDefinition<E>[],
  state: CatalogFilterState,
  exceptKey: string,
  extra: (entry: E) => boolean,
) {
  return rows.filter((row) =>
    row.entries.some(
      (entry) =>
        extra(entry) &&
        entryMatchesFilters(entry, definitions, state, { familyName: row.family?.name, exceptKey }),
    ),
  ).length;
}

/** Les filtres utiles pour ces fiches, avec leurs options et le nombre de
 * produits qu'on obtiendrait en ajoutant chaque option (les autres filtres
 * restant appliqués). Un filtre sans au moins deux valeurs connues n'est pas
 * proposé, sauf s'il est actif (lien partagé). */
export function describeFacets<E extends FilterEntryBase>(
  rows: readonly FilterRow<E>[],
  definitions: readonly FilterDefinition<E>[],
  state: CatalogFilterState,
  context: FilterLabelContext,
): FacetView[] {
  const entries = rows.flatMap((row) => row.entries);
  const facets: FacetView[] = [];

  for (const definition of definitions) {
    if (definition.kind === "choice") {
      const labels = new Map<string, string>();
      let hasUnknown = false;
      for (const entry of entries) {
        const values = definition.getValues(entry);
        if (values.length === 0) hasUnknown = true;
        for (const value of values) {
          const key = toFacetKey(value);
          if (!labels.has(key)) labels.set(key, value);
        }
      }

      const selected = state.choices[definition.key] ?? [];
      if (labels.size < 2 && selected.length === 0) continue;

      const compare = definition.compareValues ?? compareFilterValues;
      const values = [...labels.entries()].sort(([, first], [, second]) => compare(first, second));
      const options: ChoiceFacetOption[] = values.map(([key, value]) => ({
        value: key,
        label: definition.formatValue ? definition.formatValue(value, context) : value,
        count: countRows(rows, definitions, state, definition.key, (entry) =>
          choiceKeys(definition, entry).includes(key),
        ),
        isSelected: selected.includes(key),
      }));
      if (hasUnknown) {
        options.push({
          value: UNKNOWN_FILTER_VALUE,
          label: context.t("unknownValue"),
          count: countRows(rows, definitions, state, definition.key, (entry) =>
            choiceKeys(definition, entry).includes(UNKNOWN_FILTER_VALUE),
          ),
          isSelected: selected.includes(UNKNOWN_FILTER_VALUE),
        });
      }

      facets.push({
        kind: "choice",
        key: definition.key,
        labelKey: definition.labelKey,
        options,
        maxVisibleOptions: definition.maxVisibleOptions ?? null,
        collapsedByDefault: definition.collapsedByDefault ?? false,
        activeCount: options.filter((option) => option.isSelected).length,
      });
      continue;
    }

    if (definition.kind === "range") {
      const values = entries.map(definition.getValue).filter((value): value is number => value !== null);
      const value = state.ranges[definition.key] ?? null;
      if (values.length === 0 || (Math.min(...values) === Math.max(...values) && !value)) continue;
      facets.push({
        kind: "range",
        key: definition.key,
        labelKey: definition.labelKey,
        unit: definition.unit,
        step: definition.step,
        bounds: { min: Math.floor(Math.min(...values)), max: Math.ceil(Math.max(...values)) },
        value,
        collapsedByDefault: definition.collapsedByDefault ?? false,
        activeCount: value ? 1 : 0,
      });
      continue;
    }

    const passing = entries.filter(definition.test).length;
    const isChecked = state.toggles[definition.key] === true;
    if ((passing === 0 || passing === entries.length) && !isChecked) continue;
    facets.push({
      kind: "toggle",
      key: definition.key,
      labelKey: definition.labelKey,
      hintKey: definition.hintKey ?? null,
      count: countRows(rows, definitions, state, definition.key, definition.test),
      isChecked,
      activeCount: isChecked ? 1 : 0,
    });
  }

  return facets;
}

/** Ordre naturel : nombres croissants ("5" < "30.5x30.5"), puis texte. */
export function compareFilterValues(first: string, second: string) {
  return first.localeCompare(second, "en", { numeric: true, sensitivity: "base" });
}

/** Retire de l'état les valeurs qui n'existent pas dans les filtres
 * proposés (ancien lien, valeur disparue du catalogue) : un filtre fantôme
 * ne doit jamais vider la liste sans pastille pour le retirer. */
export function sanitizeFilterState(state: CatalogFilterState, facets: readonly FacetView[]): CatalogFilterState {
  const choices: Record<string, string[]> = {};
  for (const [key, values] of Object.entries(state.choices)) {
    const facet = facets.find((candidate) => candidate.kind === "choice" && candidate.key === key);
    if (facet?.kind !== "choice") continue;
    const known = values.filter((value) => facet.options.some((option) => option.value === value));
    if (known.length > 0) choices[key] = known;
  }
  const ranges: Record<string, FilterRange> = {};
  for (const [key, range] of Object.entries(state.ranges)) {
    if (facets.some((facet) => facet.kind === "range" && facet.key === key)) ranges[key] = range;
  }
  const toggles: Record<string, true> = {};
  for (const key of Object.keys(state.toggles)) {
    if (facets.some((facet) => facet.kind === "toggle" && facet.key === key)) toggles[key] = true;
  }
  return { ...state, choices, ranges, toggles };
}

// ---- Pastilles des filtres actifs ------------------------------------------

export type ActiveFilterChip = {
  id: string;
  /** Libellé du filtre (clé CatalogFilters.labels), null pour la recherche. */
  labelKey: string | null;
  valueLabel: string;
  remove: (state: CatalogFilterState) => CatalogFilterState;
};

export function describeActiveFilters(
  state: CatalogFilterState,
  facets: readonly FacetView[],
  formatRange: (range: FilterRange, unit: string) => string,
): ActiveFilterChip[] {
  const chips: ActiveFilterChip[] = [];

  if (state.query !== "") {
    chips.push({
      id: "query",
      labelKey: null,
      valueLabel: state.query,
      remove: (current) => ({ ...current, query: "" }),
    });
  }

  for (const facet of facets) {
    if (facet.kind === "choice") {
      for (const option of facet.options.filter((candidate) => candidate.isSelected)) {
        chips.push({
          id: `${facet.key}:${option.value}`,
          labelKey: facet.labelKey,
          valueLabel: option.label,
          remove: (current) => toggleChoiceValue(current, facet.key, option.value),
        });
      }
    } else if (facet.kind === "range" && facet.value) {
      chips.push({
        id: facet.key,
        labelKey: facet.labelKey,
        valueLabel: formatRange(facet.value, facet.unit),
        remove: (current) => setRangeValue(current, facet.key, { min: null, max: null }),
      });
    } else if (facet.kind === "toggle" && facet.isChecked) {
      chips.push({
        id: facet.key,
        labelKey: facet.labelKey,
        valueLabel: "",
        remove: (current) => setToggleValue(current, facet.key, false),
      });
    }
  }

  return chips;
}

// ---- Variante affichée et tri -------------------------------------------------

export type RankOptions<E> = {
  /** Plus petit = mieux (ex. compatibilité dans le Builder). */
  rank?: (entry: E) => number;
  /** Variante à garder à l'écran quand elle correspond (déjà sélectionnée). */
  isPreferred?: (entry: E) => boolean;
  /** Ordre de repli entre variantes (ordre des axes de famille). */
  fallbackOrder?: (first: E, second: E) => number;
};

function comparePrice(first: number | null, second: number | null) {
  if (first === null && second === null) return 0;
  if (first === null) return 1;
  if (second === null) return -1;
  return first - second;
}

/** La variante qu'une carte affiche : celle déjà choisie si elle correspond,
 * sinon la mieux classée (compatibilité), puis avec un prix, puis la moins
 * chère. */
export function chooseDisplayedEntry<E extends FilterEntryBase>(matching: readonly E[], options: RankOptions<E> = {}): E {
  const preferred = options.isPreferred ? matching.find(options.isPreferred) : undefined;
  if (preferred) return preferred;

  return [...matching].sort(
    (first, second) =>
      (options.rank ? options.rank(first) - options.rank(second) : 0) ||
      comparePrice(first.priceCents, second.priceCents) ||
      (options.fallbackOrder ? options.fallbackOrder(first, second) : 0) ||
      first.component.model.localeCompare(second.component.model),
  )[0]!;
}

export type DisplayedRow<E extends FilterEntryBase> = FilterRowMatch<E> & { displayed: E };

export function rowTitle(row: FilterRow<FilterEntryBase>, displayed: FilterEntryBase) {
  return row.family ? row.family.name : displayed.component.model;
}

export function sortDisplayedRows<E extends FilterEntryBase>(
  rows: readonly DisplayedRow<E>[],
  sort: CatalogFilterSort,
  options: { rank?: (entry: E) => number } = {},
): DisplayedRow<E>[] {
  const byName = (first: DisplayedRow<E>, second: DisplayedRow<E>) =>
    `${first.displayed.component.brand} ${rowTitle(first.row, first.displayed)}`.localeCompare(
      `${second.displayed.component.brand} ${rowTitle(second.row, second.displayed)}`,
      "en",
      { numeric: true, sensitivity: "base" },
    );
  const price = (row: DisplayedRow<E>) => row.displayed.priceCents;
  const byPrice = (direction: 1 | -1) => (first: DisplayedRow<E>, second: DisplayedRow<E>) => {
    const firstPrice = price(first);
    const secondPrice = price(second);
    if (firstPrice === null || secondPrice === null) return comparePrice(firstPrice, secondPrice);
    return (firstPrice - secondPrice) * direction;
  };
  const sorters: Record<CatalogFilterSort, (first: DisplayedRow<E>, second: DisplayedRow<E>) => number> = {
    // Pertinence : les produits qu'on peut acheter d'abord, puis le nom.
    relevance: (first, second) => Number(!first.displayed.hasOffer) - Number(!second.displayed.hasOffer) || byName(first, second),
    "price-asc": (first, second) => byPrice(1)(first, second) || byName(first, second),
    "price-desc": (first, second) => byPrice(-1)(first, second) || byName(first, second),
    name: byName,
  };
  const rank = options.rank;
  return [...rows].sort(
    (first, second) => (rank ? rank(first.displayed) - rank(second.displayed) : 0) || sorters[sort](first, second),
  );
}
