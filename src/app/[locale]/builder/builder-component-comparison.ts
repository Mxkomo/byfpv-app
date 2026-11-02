import {
  getBuilderProductRoute,
  isBuilderProductRouteSlug,
  type BuilderProductRouteSlug,
} from "../../../features/builder/builder-component-routes";
import { formatBuilderWeight } from "../../../features/builder/builder-result";
import {
  createBuilderComponentDetailPath,
  resolveBuilderComponentDetail,
  type BuilderComponentDetail,
} from "./builder-component-detail";
import {
  resolveBuilderCatalogEntryState,
  type BuilderCatalogEntry,
  type BuilderCatalogEntryState,
} from "./builder-catalog-entry-state";
import type { SelectionPageState } from "./builder-selection-adapters";
import type { BuilderCatalogs } from "./load-builder-catalogs";
import {
  createFcEscStackComparisonRows,
  mapFcEscStackComparisonItem,
  type FcEscStackComparisonItem,
} from "./compare/fc-esc-stack-comparison";
import { createTranslator } from "next-intl";
import type { CompatTranslator } from "../../../features/compatibility/resolve-compatibility-message";
import messagesFr from "../../../../messages/fr.json";

/** The public /build/[buildId] share route (src/app/build/[buildId]/page.tsx)
 * lives outside the [locale] segment and stays 100% French by design, so it
 * binds a real next-intl translator to the French messages directly instead
 * of following next-intl's routing locale. */
export function createFrenchCompatTranslator(): CompatTranslator {
  // next-intl's inferred key type only accepts its own literal union of
  // namespaced keys, but resolveCompatibilityMessage builds `Compat.<code>`
  // keys dynamically — same relaxation CompatTranslator already applies to
  // useTranslations()'s return type.
  return createTranslator({
    locale: "fr",
    messages: messagesFr,
  }) as CompatTranslator;
}

const SPECS_KEYS = new Set(Object.keys(messagesFr.Builder.specs));
const GROUP_PREFIX: Record<"fc" | "esc", string> = { fc: "FC", esc: "ESC" };

// specificationRows carry labelKeys pointing at Builder.specs (Section 5 of
// the i18n rollout) — but the FC+ESC stack comparator's own rows store their
// already-resolved label text in the same field instead (see
// resolveFcEscStackComparisonDetail below), so this falls back to the raw
// value when it isn't a known Builder.specs key.
function resolveComparisonLabel(
  row: { labelKey: string; groupKey?: "fc" | "esc" },
  t: CompatTranslator,
) {
  const label = SPECS_KEYS.has(row.labelKey)
    ? t(`Builder.specs.${row.labelKey}`)
    : row.labelKey;

  return row.groupKey ? `${GROUP_PREFIX[row.groupKey]} — ${label}` : label;
}

export type BuilderComponentComparisonQuery = {
  category: BuilderProductRouteSlug | null;
  componentSlugs: string[];
};

export type ParsedBuilderComponentComparisonQuery = {
  query: BuilderComponentComparisonQuery;
  isInvalid: boolean;
};

export type BuilderComponentComparisonResolution = {
  category: BuilderProductRouteSlug | null;
  categoryLabel: string | null;
  details: BuilderComparisonDetail[];
  ignoredComponentSlugs: string[];
  isInvalid: boolean;
};

export type FcEscStackComparisonDetail = FcEscStackComparisonItem & {
  categorySlug: "fc-esc-stack";
  categoryLabel: string;
  selectionRoute: "/builder/select/fc-esc-stack";
  componentId: string;
  componentSlug: string;
  weightGrams: number;
  formattedWeight: string;
  specificationRows: BuilderComponentDetail["specificationRows"];
};

export type BuilderComparisonDetail =
  BuilderComponentDetail | FcEscStackComparisonDetail;

export type BuilderComponentComparisonRow = {
  key: string;
  label: string;
  values: Array<string | null>;
  isDifferent: boolean;
};

export function createBuilderComparisonDetailPath(
  detail: BuilderComparisonDetail,
) {
  return detail.categorySlug === "fc-esc-stack"
    ? `/builder/components/fc-esc-stack/${encodeURIComponent(detail.slug)}`
    : createBuilderComponentDetailPath(
        detail.categorySlug,
        detail.componentSlug,
      );
}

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
    categoryValues.length === 1 && isBuilderProductRouteSlug(categoryValues[0])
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
  if (!query.category || !isBuilderProductRouteSlug(query.category)) {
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
  t: CompatTranslator,
  locale: string,
): BuilderComponentComparisonResolution {
  if (!query.category || !isBuilderProductRouteSlug(query.category)) {
    return {
      category: null,
      categoryLabel: null,
      details: [],
      ignoredComponentSlugs: [],
      isInvalid: Boolean(query.category),
    };
  }

  const route = getBuilderProductRoute(query.category);
  const details: BuilderComparisonDetail[] = [];
  const ignoredComponentSlugs: string[] = [];
  const normalizedSlugs = normalizeBuilderComponentComparisonSlugs(
    query.componentSlugs,
  );
  const seenResolvedComponentIds = new Set<string>();
  let isInvalid = normalizedSlugs.isInvalid;

  for (const componentSlug of normalizedSlugs.componentSlugs) {
    const detail =
      query.category === "fc-esc-stack"
        ? resolveFcEscStackComparisonDetail(componentSlug, catalogs, t, locale)
        : resolveBuilderComponentDetail(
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
  details: BuilderComparisonDetail[],
  t: CompatTranslator,
): BuilderComponentComparisonRow[] {
  const keys: string[] = [];
  const labels = new Map<string, string>();

  for (const detail of details) {
    for (const row of detail.specificationRows) {
      if (!labels.has(row.key)) {
        keys.push(row.key);
        labels.set(row.key, resolveComparisonLabel(row, t));
      }
    }
  }

  return keys.map((key) => {
    const values = details.map((detail) => {
      const row = detail.specificationRows.find((item) => item.key === key);
      if (!row) return null;

      return row.booleanValue === undefined
        ? row.value
        : t(row.booleanValue ? "SpecValue.yes" : "SpecValue.no");
    });

    return {
      key,
      label: labels.get(key) ?? key,
      values,
      isDifferent: areBuilderComponentComparisonValuesDifferent(values),
    };
  });
}

function resolveFcEscStackComparisonDetail(
  componentSlug: string,
  catalogs: BuilderCatalogs,
  t: CompatTranslator,
  locale: string,
): FcEscStackComparisonDetail | null {
  const decodedSlug = (() => {
    try {
      return decodeURIComponent(componentSlug);
    } catch {
      return null;
    }
  })();
  const stack =
    catalogs.fcEscStacks.find(
      (candidate) => candidate.slug === componentSlug,
    ) ??
    (decodedSlug && decodedSlug !== componentSlug
      ? catalogs.fcEscStacks.find((candidate) => candidate.slug === decodedSlug)
      : undefined);

  if (!stack) {
    return null;
  }

  const item = mapFcEscStackComparisonItem(stack);
  const specificationRows = createFcEscStackComparisonRows([item], t, locale).map(
    (row) => ({
      key: row.key,
      // Not a real Builder.specs key — the FC+ESC stack comparator's rows
      // are already-resolved label text (see resolveComparisonLabel's
      // fallback).
      labelKey: row.label,
      value: row.values[0] ?? t("Builder.filters.unknownValue"),
    }),
  );

  return {
    ...item,
    categorySlug: "fc-esc-stack",
    categoryLabel: t("Builder.categories.fc-esc-stack"),
    selectionRoute: "/builder/select/fc-esc-stack",
    componentId: item.id,
    componentSlug: item.slug,
    weightGrams: item.totalWeightGrams,
    formattedWeight: formatBuilderWeight(item.totalWeightGrams),
    specificationRows,
  };
}
