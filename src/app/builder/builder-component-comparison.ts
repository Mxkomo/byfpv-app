import {
  getBuilderComponentRoute,
  isBuilderComponentRouteSlug,
  type BuilderComponentRouteSlug,
} from "../../features/builder/builder-component-routes";
import {
  createBuilderComponentDetailPath,
  resolveBuilderComponentDetail,
  type BuilderComponentDetail,
} from "./builder-component-detail";
import {
  resolveBuilderCatalogEntryState,
  type BuilderCatalogEntry,
  type BuilderCatalogEntryState,
} from "./builder-catalog-browser";
import type { SelectionPageState } from "./builder-selection-adapters";
import type { BuilderCatalogs } from "./load-builder-catalogs";

export type BuilderComponentComparisonQuery = {
  category: BuilderComponentRouteSlug | null;
  componentSlugs: string[];
};

export type ParsedBuilderComponentComparisonQuery = {
  query: BuilderComponentComparisonQuery;
  isInvalid: boolean;
};

export type BuilderComponentComparisonResolution = {
  category: BuilderComponentRouteSlug | null;
  categoryLabel: string | null;
  details: BuilderComponentDetail[];
  ignoredComponentSlugs: string[];
  isInvalid: boolean;
};

export type BuilderComponentComparisonRow = {
  key: string;
  label: string;
  values: Array<string | null>;
  isDifferent: boolean;
};

function normalizeBuilderComponentComparisonSlugs(values: string[]) {
  const componentSlugs: string[] = [];
  let isInvalid = false;

  for (const value of values) {
    if (value.trim() === "") {
      isInvalid = true;
      continue;
    }

    if (componentSlugs.includes(value)) {
      isInvalid = true;
      continue;
    }

    if (componentSlugs.length >= 4) {
      isInvalid = true;
      continue;
    }

    componentSlugs.push(value);
  }

  return { componentSlugs, isInvalid };
}

export function areBuilderComponentComparisonValuesDifferent(
  values: Array<string | number | null>,
) {
  if (values.length === 0) {
    return false;
  }

  const firstValue = values[0] ?? null;

  return values.some((value) => (value ?? null) !== firstValue);
}

export function parseBuilderComponentComparisonQuery(
  searchParams: URLSearchParams,
): ParsedBuilderComponentComparisonQuery {
  let isInvalid = false;
  const categoryValues = searchParams.getAll("category");
  const componentValues = searchParams.getAll("component");
  const hasComponentWithoutCategory =
    categoryValues.length === 0 && componentValues.length > 0;
  const categoryValue =
    categoryValues.length === 1 && isBuilderComponentRouteSlug(categoryValues[0])
      ? categoryValues[0]
      : null;

  if (
    categoryValues.length > 1 ||
    hasComponentWithoutCategory ||
    (categoryValues.length === 1 && categoryValue === null)
  ) {
    isInvalid = true;
  }

  if (!categoryValue) {
    return {
      query: {
        category: null,
        componentSlugs: [],
      },
      isInvalid,
    };
  }

  const componentCandidates =
    normalizeBuilderComponentComparisonSlugs(componentValues);

  return {
    query: {
      category: categoryValue,
      componentSlugs: componentCandidates.componentSlugs,
    },
    isInvalid: isInvalid || componentCandidates.isInvalid,
  };
}

export function createBuilderComponentComparisonPath(
  query: BuilderComponentComparisonQuery,
) {
  if (!query.category || !isBuilderComponentRouteSlug(query.category)) {
    return "/builder/compare";
  }

  const searchParams = new URLSearchParams();
  const componentSlugs = normalizeBuilderComponentComparisonSlugs(
    query.componentSlugs,
  ).componentSlugs;

  if (componentSlugs.length === 0) {
    return "/builder/compare";
  }

  searchParams.set("category", query.category);

  for (const componentSlug of componentSlugs) {
    searchParams.append("component", componentSlug);
  }

  return `/builder/compare?${searchParams.toString()}`;
}

export function createBuilderComponentComparisonEntry(
  detail: BuilderComponentDetail,
): BuilderCatalogEntry {
  const detailPath = createBuilderComponentDetailPath(
    detail.categorySlug,
    detail.componentSlug,
  );

  if (!detailPath) {
    throw new Error(`Chemin de fiche invalide pour ${detail.componentSlug}.`);
  }

  return {
    categorySlug: detail.categorySlug,
    categoryLabel: detail.categoryLabel,
    componentId: detail.componentId,
    componentSlug: detail.componentSlug,
    brand: detail.brand,
    model: detail.model,
    description: detail.description,
    imageUrl: detail.imageUrl,
    priceCents: detail.priceCents,
    weightGrams: detail.weightGrams,
    formattedWeight: detail.formattedWeight,
    detailPath,
  };
}

export function resolveBuilderComponentComparisonEntryState(
  detail: BuilderComponentDetail,
  pageState: SelectionPageState | undefined,
): BuilderCatalogEntryState {
  return resolveBuilderCatalogEntryState(
    createBuilderComponentComparisonEntry(detail),
    pageState,
  );
}

export function resolveBuilderComponentComparison(
  query: BuilderComponentComparisonQuery,
  catalogs: BuilderCatalogs,
): BuilderComponentComparisonResolution {
  if (!query.category || !isBuilderComponentRouteSlug(query.category)) {
    return {
      category: null,
      categoryLabel: null,
      details: [],
      ignoredComponentSlugs: [],
      isInvalid: Boolean(query.category),
    };
  }

  const route = getBuilderComponentRoute(query.category);
  const details: BuilderComponentDetail[] = [];
  const ignoredComponentSlugs: string[] = [];
  const normalizedSlugs = normalizeBuilderComponentComparisonSlugs(
    query.componentSlugs,
  );
  const seenResolvedComponentIds = new Set<string>();
  let isInvalid = normalizedSlugs.isInvalid;

  for (const componentSlug of normalizedSlugs.componentSlugs) {
    const detail = resolveBuilderComponentDetail(
      query.category,
      componentSlug,
      catalogs,
    );

    if (!detail) {
      ignoredComponentSlugs.push(componentSlug);
      isInvalid = true;
      continue;
    }

    if (seenResolvedComponentIds.has(detail.componentId)) {
      ignoredComponentSlugs.push(componentSlug);
      isInvalid = true;
      continue;
    }

    seenResolvedComponentIds.add(detail.componentId);
    details.push(detail);
  }

  return {
    category: query.category,
    categoryLabel: route?.title ?? null,
    details,
    ignoredComponentSlugs,
    isInvalid,
  };
}

export function createBuilderComponentComparisonRows(
  details: BuilderComponentDetail[],
): BuilderComponentComparisonRow[] {
  const keys: string[] = [];
  const labels = new Map<string, string>();

  for (const detail of details) {
    for (const row of detail.specificationRows) {
      if (!labels.has(row.key)) {
        keys.push(row.key);
        labels.set(row.key, row.label);
      }
    }
  }

  return keys.map((key) => {
    const values = details.map(
      (detail) =>
        detail.specificationRows.find((row) => row.key === key)?.value ?? null,
    );

    return {
      key,
      label: labels.get(key) ?? key,
      values,
      isDifferent: areBuilderComponentComparisonValuesDifferent(values),
    };
  });
}
