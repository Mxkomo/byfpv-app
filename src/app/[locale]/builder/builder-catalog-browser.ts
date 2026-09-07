import {
  BUILDER_COMPONENT_ROUTES,
  getBuilderComponentRoute,
  isBuilderComponentRouteSlug,
  type BuilderComponentRouteSlug,
} from "../../../features/builder/builder-component-routes";
import { formatBuilderWeight } from "../../../features/builder/builder-result";
import {
  createBuilderPublicMarketOfferTargetKey,
  getBestKnownBuilderPublicMarketOfferPriceCents,
  type BuilderPublicMarketOffer,
} from "../../../features/builder/builder-public-market-offer";
import {
  createBuilderComponentDetailPath,
  getBuilderComponentWeightGrams,
} from "./builder-component-detail";
import type { BuilderSelectionIds } from "./builder-battery-selection";
import {
  getCatalogComponentForRoute,
  getSelectionPageState,
  type BuilderCatalogComponent,
  type SelectionPageState,
} from "./builder-selection-adapters";
import type { BuilderCatalogs } from "./load-builder-catalogs";
import type { CompatTranslator } from "../../../features/compatibility/resolve-compatibility-message";

export const BUILDER_CATALOG_SORT_VALUES = [
  "name-asc",
  "name-desc",
  "price-asc",
  "price-desc",
  "weight-asc",
  "weight-desc",
] as const;

export const BUILDER_CATALOG_STATUS_VALUES = [
  "all",
  "compatible",
  "incompatible",
  "selected",
] as const;

export type BuilderCatalogSort = (typeof BUILDER_CATALOG_SORT_VALUES)[number];
export type BuilderCatalogStatus =
  (typeof BUILDER_CATALOG_STATUS_VALUES)[number];

export type BuilderCatalogQuery = {
  query: string;
  category: BuilderComponentRouteSlug | null;
  sort: BuilderCatalogSort;
  status: BuilderCatalogStatus;
};

export type ParsedBuilderCatalogQuery = {
  query: BuilderCatalogQuery;
  isInvalid: boolean;
};

export type BuilderCatalogEntry = {
  categorySlug: BuilderComponentRouteSlug;
  categoryLabel: string;
  componentId: string;
  componentSlug: string;
  brand: string;
  model: string;
  description: string;
  imageUrl: string | null;
  priceCents: number | null;
  weightGrams: number | null;
  formattedWeight: string | null;
  detailPath: string;
};

export type BuilderCatalogEntryState = {
  entry: BuilderCatalogEntry;
  option: BuilderCatalogComponent | null;
  isSelected: boolean;
  isCompatible: boolean;
  isDisabled: boolean;
  canSelect: boolean;
  isIncompatible: boolean;
  isUnavailable: boolean;
  messages: string[];
};

const DEFAULT_BUILDER_CATALOG_QUERY: BuilderCatalogQuery = {
  query: "",
  category: null,
  sort: "name-asc",
  status: "all",
};

function isBuilderCatalogSort(value: string): value is BuilderCatalogSort {
  return BUILDER_CATALOG_SORT_VALUES.includes(value as BuilderCatalogSort);
}

function isBuilderCatalogStatus(value: string): value is BuilderCatalogStatus {
  return BUILDER_CATALOG_STATUS_VALUES.includes(value as BuilderCatalogStatus);
}

function getSingleParam(
  searchParams: URLSearchParams,
  key: "q" | "category" | "sort" | "status",
) {
  const values = searchParams.getAll(key);
  const hasDuplicate = values.length > 1;

  return {
    value: hasDuplicate ? null : values[0] ?? null,
    isInvalid: hasDuplicate,
  };
}

export function normalizeBuilderCatalogSearchText(value: string) {
  return value
    .trim()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("fr-FR");
}

export function parseBuilderCatalogQuery(
  searchParams: URLSearchParams,
): ParsedBuilderCatalogQuery {
  let isInvalid = false;
  const queryParam = getSingleParam(searchParams, "q");
  const categoryParam = getSingleParam(searchParams, "category");
  const sortParam = getSingleParam(searchParams, "sort");
  const statusParam = getSingleParam(searchParams, "status");

  isInvalid ||= queryParam.isInvalid;
  isInvalid ||= categoryParam.isInvalid;
  isInvalid ||= sortParam.isInvalid;
  isInvalid ||= statusParam.isInvalid;

  const trimmedQuery = (queryParam.value ?? "").trim();
  const query = trimmedQuery.slice(0, 100);

  if (trimmedQuery.length > 100) {
    isInvalid = true;
  }

  const category =
    categoryParam.value && isBuilderComponentRouteSlug(categoryParam.value)
      ? categoryParam.value
      : null;

  if (categoryParam.value && !category) {
    isInvalid = true;
  }

  const sort =
    sortParam.value && isBuilderCatalogSort(sortParam.value)
      ? sortParam.value
      : DEFAULT_BUILDER_CATALOG_QUERY.sort;

  if (sortParam.value && !isBuilderCatalogSort(sortParam.value)) {
    isInvalid = true;
  }

  const status =
    statusParam.value && isBuilderCatalogStatus(statusParam.value)
      ? statusParam.value
      : DEFAULT_BUILDER_CATALOG_QUERY.status;

  if (statusParam.value && !isBuilderCatalogStatus(statusParam.value)) {
    isInvalid = true;
  }

  return {
    query: {
      query,
      category,
      sort,
      status,
    },
    isInvalid,
  };
}

export function getBuilderCatalogEntryKey(entry: BuilderCatalogEntry) {
  return `${entry.categorySlug}:${entry.componentId}`;
}

export function createBuilderCatalogPath(query: BuilderCatalogQuery) {
  const searchParams = new URLSearchParams();
  const normalizedQuery = query.query.trim().slice(0, 100);

  if (normalizedQuery !== "") {
    searchParams.set("q", normalizedQuery);
  }

  if (query.category) {
    searchParams.set("category", query.category);
  }

  if (query.sort !== DEFAULT_BUILDER_CATALOG_QUERY.sort) {
    searchParams.set("sort", query.sort);
  }

  if (query.status !== DEFAULT_BUILDER_CATALOG_QUERY.status) {
    searchParams.set("status", query.status);
  }

  const suffix = searchParams.toString();

  return suffix ? `/builder/catalog?${suffix}` : "/builder/catalog";
}

export function createBuilderCatalogEntries(
  catalogs: BuilderCatalogs,
  marketOffers: Record<string, BuilderPublicMarketOffer> = {},
): BuilderCatalogEntry[] {
  return BUILDER_COMPONENT_ROUTES.flatMap((route) =>
    getCatalogComponentForRoute(route.slug, catalogs).map((component) => {
      const detailPath = createBuilderComponentDetailPath(
        route.slug,
        component.slug,
      );
      const weightGrams = getBuilderComponentWeightGrams(route.slug, component);
      const offer =
        marketOffers[
          createBuilderPublicMarketOfferTargetKey("component", component.id)
        ] ?? null;
      const offerPriceCents = getBestKnownBuilderPublicMarketOfferPriceCents(offer);

      if (!detailPath) {
        throw new Error(`Chemin de fiche invalide pour ${component.slug}.`);
      }

      return {
        categorySlug: route.slug,
        categoryLabel: route.title,
        componentId: component.id,
        componentSlug: component.slug,
        brand: component.brand,
        model: component.model,
        description: component.description ?? "",
        imageUrl: component.imageUrl,
        priceCents: offerPriceCents ?? component.priceCents,
        weightGrams: weightGrams ?? null,
        formattedWeight:
          weightGrams === null || weightGrams === undefined
            ? null
            : formatBuilderWeight(weightGrams),
        detailPath,
      };
    }),
  );
}

function entryMatchesSearch(entry: BuilderCatalogEntry, query: string) {
  const normalizedQuery = normalizeBuilderCatalogSearchText(query);

  if (normalizedQuery === "") {
    return true;
  }

  const terms = normalizedQuery.split(/\s+/).filter(Boolean);
  const haystack = normalizeBuilderCatalogSearchText(
    `${entry.brand} ${entry.model} ${entry.description} ${entry.categoryLabel}`,
  );

  return terms.every((term) => haystack.includes(term));
}

function getTieBreaker(first: BuilderCatalogEntry, second: BuilderCatalogEntry) {
  const firstRoute = getBuilderComponentRoute(first.categorySlug);
  const secondRoute = getBuilderComponentRoute(second.categorySlug);
  const categoryComparison =
    (firstRoute?.position ?? 0) - (secondRoute?.position ?? 0);

  if (categoryComparison !== 0) {
    return categoryComparison;
  }

  const brandComparison = first.brand.localeCompare(second.brand, "fr-FR");

  if (brandComparison !== 0) {
    return brandComparison;
  }

  const modelComparison = first.model.localeCompare(second.model, "fr-FR");

  return modelComparison !== 0
    ? modelComparison
    : first.componentId.localeCompare(second.componentId, "fr-FR");
}

function compareNullableNumbers(
  first: number | null,
  second: number | null,
  direction: "asc" | "desc",
) {
  if (first === null && second === null) {
    return 0;
  }

  if (first === null) {
    return 1;
  }

  if (second === null) {
    return -1;
  }

  return direction === "asc" ? first - second : second - first;
}

export function sortBuilderCatalogEntries(
  entries: BuilderCatalogEntry[],
  sort: BuilderCatalogSort,
) {
  return [...entries].sort((first, second) => {
    const comparison = (() => {
      switch (sort) {
        case "name-asc":
          return (
            first.brand.localeCompare(second.brand, "fr-FR") ||
            first.model.localeCompare(second.model, "fr-FR")
          );
        case "name-desc":
          return (
            second.brand.localeCompare(first.brand, "fr-FR") ||
            second.model.localeCompare(first.model, "fr-FR")
          );
        case "price-asc":
          return compareNullableNumbers(
            first.priceCents,
            second.priceCents,
            "asc",
          );
        case "price-desc":
          return compareNullableNumbers(
            first.priceCents,
            second.priceCents,
            "desc",
          );
        case "weight-asc":
          return compareNullableNumbers(
            first.weightGrams,
            second.weightGrams,
            "asc",
          );
        case "weight-desc":
          return compareNullableNumbers(
            first.weightGrams,
            second.weightGrams,
            "desc",
          );
      }
    })();

    return comparison || getTieBreaker(first, second);
  });
}

export function sortBuilderCatalogEntryStates(
  states: BuilderCatalogEntryState[],
  sort: BuilderCatalogSort,
) {
  const stateByKey = new Map(
    states.map((state) => [getBuilderCatalogEntryKey(state.entry), state]),
  );

  return sortBuilderCatalogEntries(
    states.map((state) => state.entry),
    sort,
  ).flatMap((entry) => {
    const state = stateByKey.get(getBuilderCatalogEntryKey(entry));

    return state ? [state] : [];
  });
}

export function resolveBuilderCatalogEntryState(
  entry: BuilderCatalogEntry,
  pageState: SelectionPageState | undefined,
): BuilderCatalogEntryState {
  const option =
    pageState?.options.find(
      (candidate) => candidate.component.id === entry.componentId,
    ) ?? null;
  const isSelected = Boolean(option?.isSelected);
  const isCompatible = Boolean(option?.isCompatible);
  const isDisabled = Boolean(option?.isDisabled ?? true);
  const canSelect =
    option !== null && option.isCompatible && !option.isDisabled && !option.isSelected;
  const isIncompatible = option !== null && !option.isCompatible;
  const isUnavailable = !isSelected && !canSelect && !isIncompatible;
  const messages = isIncompatible
    ? option.incompatibilityMessages
    : isUnavailable && pageState?.message
      ? [pageState.message]
      : [];

  return {
    entry,
    option: option?.component ?? null,
    isSelected,
    isCompatible,
    isDisabled,
    canSelect,
    isIncompatible,
    isUnavailable,
    messages,
  };
}

export function getBuilderCatalogEntryStates({
  entries,
  selection,
  catalogs,
  t,
}: {
  entries: BuilderCatalogEntry[];
  selection: BuilderSelectionIds;
  catalogs: BuilderCatalogs;
  t: CompatTranslator;
}): BuilderCatalogEntryState[] {
  const pageStates = new Map<BuilderComponentRouteSlug, SelectionPageState>();

  for (const route of BUILDER_COMPONENT_ROUTES) {
    if (route.slug === "digital-vtx-system") {
      // digital-vtx-system has no builder selection slot — see
      // SelectableComponentRouteSlug.
      continue;
    }

    pageStates.set(
      route.slug,
      getSelectionPageState({
        slug: route.slug,
        selection,
        catalogs,
        t,
      }),
    );
  }

  return entries.map((entry) =>
    resolveBuilderCatalogEntryState(entry, pageStates.get(entry.categorySlug)),
  );
}

export function filterBuilderCatalogEntryStates(
  states: BuilderCatalogEntryState[],
  query: BuilderCatalogQuery,
) {
  return states.filter((state) => {
    if (query.category && state.entry.categorySlug !== query.category) {
      return false;
    }

    if (!entryMatchesSearch(state.entry, query.query)) {
      return false;
    }

    switch (query.status) {
      case "all":
        return true;
      case "compatible":
        return state.canSelect;
      case "incompatible":
        return state.isIncompatible;
      case "selected":
        return state.isSelected;
    }
  });
}
