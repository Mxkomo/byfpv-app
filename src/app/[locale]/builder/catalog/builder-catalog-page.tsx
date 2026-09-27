"use client";

import { useLocale, useTranslations } from "next-intl";
import { Link } from "../../../../i18n/navigation";
import { useSearchParams } from "next/navigation";
import { useRouter } from "../../../../i18n/navigation";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import {
  BUILDER_COMPONENT_ROUTES,
  type BuilderComponentRouteSlug,
} from "../../../../features/builder/builder-component-routes";
import { formatBuilderWeight } from "../../../../features/builder/builder-result";
import { formatComponentPrice } from "../../../../features/builder/format-component-price";
import type { BuilderPublicMarketOffer } from "../../../../features/builder/builder-public-market-offer";
import {
  applyBuilderSelectionChange,
  getSelectionPageState,
} from "../builder-selection-adapters";
import { BuilderComparisonToggle } from "../builder-comparison-entrypoints";
import { useBuilderSelection } from "../builder-selection-provider";
import {
  createBuilderCatalogEntries,
  createBuilderCatalogPath,
  filterBuilderCatalogEntryStates,
  getBuilderCatalogEntryStates,
  parseBuilderCatalogQuery,
  resolveBuilderCatalogEntryState,
  sortBuilderCatalogEntryStates,
  type BuilderCatalogEntryState,
  type BuilderCatalogSort,
  type BuilderCatalogStatus,
} from "../builder-catalog-browser";
import type { BuilderCatalogs } from "../load-builder-catalogs";
import { useSanitizedBuilderSelection } from "../use-sanitized-builder-selection";
import { createSpecValueLabels } from "../spec-value-labels";
import type { CompatTranslator } from "../../../../features/compatibility/resolve-compatibility-message";
import type { BuilderSelectionIds } from "../builder-battery-selection";

/** Computes every catalog entry's compatibility state against the current
 * selection up front (one bulk pass, not per-card) and would otherwise run
 * directly in a useMemo callback — same failure mode as
 * `sanitizeBuilderSelectionIds` (use-sanitized-builder-selection.ts). Left
 * unguarded, any exception here (via getSelectionPageState's own
 * `if (!route) throw`) crashed the whole component catalog page; since
 * this is one computation for the entire entry list rather than a
 * per-card `.map()`, a single card can't be isolated the way the saved
 * builds / FC+ESC stack list pages are — the whole page falls back
 * together, like the dashboard's own fix. */
export function getBuilderCatalogEntryStatesSafely({
  entries,
  selection,
  catalogs,
  t,
}: {
  entries: Parameters<typeof getBuilderCatalogEntryStates>[0]["entries"];
  selection: BuilderSelectionIds;
  catalogs: BuilderCatalogs;
  t: CompatTranslator;
}): { states: BuilderCatalogEntryState[]; hadError: false } | { states: null; hadError: true } {
  try {
    return {
      states: getBuilderCatalogEntryStates({ entries, selection, catalogs, t }),
      hadError: false,
    };
  } catch (error) {
    console.error(
      "Échec du calcul des états du catalogue du builder :",
      error,
    );
    return { states: null, hadError: true };
  }
}

const SORT_OPTIONS = [
  "name-asc",
  "name-desc",
  "price-asc",
  "price-desc",
  "weight-asc",
  "weight-desc",
] as const satisfies readonly BuilderCatalogSort[];

const STATUS_OPTIONS = [
  "all",
  "compatible",
  "incompatible",
  "selected",
] as const satisfies readonly BuilderCatalogStatus[];

function getStatusKey(state: BuilderCatalogEntryState) {
  if (state.isSelected) return "selected";
  if (state.canSelect) return "compatible";
  if (state.isIncompatible) return "incompatible";
  return "unavailable";
}

function getButtonKey(state: BuilderCatalogEntryState) {
  if (state.isSelected) return "selected";
  if (state.canSelect) return "select";
  if (state.isIncompatible) return "incompatible";
  return "unavailable";
}

function ComponentImage({ state }: { state: BuilderCatalogEntryState }) {
  const tCommon = useTranslations("Common");
  const tCard = useTranslations("CatalogComponentCard");
  const entry = state.entry;
  const imageLabel = tCommon("componentImageAlt", {
    brand: entry.brand,
    model: entry.model,
  });

  return (
    <div
      className="flex aspect-[16/9] items-center justify-center rounded-t-md bg-zinc-100 bg-cover bg-center text-sm font-medium text-zinc-500"
      role={entry.imageUrl ? "img" : undefined}
      aria-label={entry.imageUrl ? imageLabel : tCard("imageComingSoon")}
      style={entry.imageUrl ? { backgroundImage: `url(${entry.imageUrl})` } : {}}
    >
      {entry.imageUrl ? (
        <span className="sr-only">{imageLabel}</span>
      ) : (
        tCard("imageComingSoon")
      )}
    </div>
  );
}

function CatalogCard({
  state,
  onSelect,
}: {
  state: BuilderCatalogEntryState;
  onSelect: (state: BuilderCatalogEntryState) => void;
}) {
  const t = useTranslations("Builder.categories");
  const tCard = useTranslations("CatalogComponentCard");
  const tCatalog = useTranslations("BuilderCatalog");
  const locale = useLocale();
  const weightLabels = createSpecValueLabels(useTranslations("SpecValue")).weight;
  const entry = state.entry;

  return (
    <article className="min-w-0 overflow-hidden rounded-md border border-zinc-200 bg-white shadow-sm">
      <ComponentImage state={state} />

      <div className="flex flex-col gap-4 p-5">
        <header className="min-w-0">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="break-words text-sm font-semibold text-zinc-500">
                {t(entry.categorySlug)}
              </p>
              <h2 className="mt-1 break-words text-xl font-bold tracking-normal text-zinc-950">
                {entry.brand} {entry.model}
              </h2>
            </div>
            <p className="rounded-md bg-zinc-100 px-2 py-1 text-xs font-semibold text-zinc-700">
              {tCatalog(`entryStatus.${getStatusKey(state)}`)}
            </p>
          </div>
          <p className="mt-2 break-words text-sm font-semibold text-zinc-800">
            {entry.priceCents === null
              ? tCatalog("priceUnknown")
              : formatComponentPrice(entry.priceCents, locale)}
          </p>
          <p className="mt-1 break-words text-sm font-semibold text-zinc-800">
            {entry.weightGrams === null
              ? tCatalog("weightUnknown")
              : formatBuilderWeight(entry.weightGrams, weightLabels)}
          </p>
          {entry.description ? (
            <p className="mt-3 break-words text-sm leading-6 text-zinc-700">
              {entry.description}
            </p>
          ) : null}
        </header>

        {state.messages.length > 0 ? (
          <ul className="list-disc space-y-2 pl-5 text-sm leading-6 text-zinc-700">
            {state.messages.map((message) => (
              <li key={message} className="break-words">
                {message}
              </li>
            ))}
          </ul>
        ) : null}

        <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:flex-wrap">
          <button
            type="button"
            disabled={!state.canSelect}
            aria-pressed={state.isSelected}
            onClick={() => onSelect(state)}
            className={`min-h-11 min-w-0 rounded-md border px-4 py-2 text-sm font-semibold outline-none transition-colors focus:ring-2 focus:ring-zinc-300 disabled:cursor-not-allowed disabled:border-zinc-200 disabled:bg-zinc-100 disabled:text-zinc-500 ${
              state.isSelected
                ? "border-zinc-950 bg-zinc-950 text-white"
                : "border-zinc-950 text-zinc-950 hover:bg-zinc-950 hover:text-white"
            }`}
          >
            {tCatalog(`entryButton.${getButtonKey(state)}`)}
          </button>
          <Link
            href={entry.detailPath}
            className="inline-flex min-h-11 min-w-0 items-center justify-center rounded-md border border-zinc-300 px-4 py-2 text-sm font-semibold text-zinc-800 outline-none transition-colors hover:border-zinc-950 hover:text-zinc-950 focus:ring-2 focus:ring-zinc-300"
          >
            {tCard("viewDetails")}
          </Link>
          {entry.categorySlug === "digital-vtx-system" ? null : (
            <BuilderComparisonToggle
              compact
              product={{
                category: entry.categorySlug,
                slug: entry.componentSlug,
                brand: entry.brand,
                model: entry.model,
              }}
            />
          )}
        </div>
      </div>
    </article>
  );
}

export function BuilderCatalogPage({
  catalogs,
  marketOffers = {},
}: {
  catalogs: BuilderCatalogs;
  marketOffers?: Record<string, BuilderPublicMarketOffer>;
}) {
  const t = useTranslations("Builder");
  const tCategories = useTranslations("Builder.categories");
  const tRoot = useTranslations();
  const tCatalog = useTranslations("BuilderCatalog");
  const router = useRouter();
  const searchParams = useSearchParams();
  const { setSelection, resetSelection } = useBuilderSelection();
  const { selection, isReady } = useSanitizedBuilderSelection(catalogs);
  const selectionRef = useRef(selection);
  const summaryRef = useRef<HTMLParagraphElement>(null);
  const parsedQuery = useMemo(
    () => parseBuilderCatalogQuery(searchParams),
    [searchParams],
  );
  const [selectionMessage, setSelectionMessage] = useState("");

  useEffect(() => {
    selectionRef.current = selection;
  }, [selection]);

  const entries = useMemo(
    () => createBuilderCatalogEntries(catalogs, marketOffers),
    [catalogs, marketOffers],
  );
  const { states, hadError } = useMemo(
    () =>
      isReady
        ? getBuilderCatalogEntryStatesSafely({
            entries,
            selection,
            catalogs,
            t: tRoot,
          })
        : { states: [], hadError: false as const },
    [catalogs, entries, isReady, selection, tRoot],
  );
  const visibleStates = useMemo(() => {
    const filteredStates = filterBuilderCatalogEntryStates(
      states ?? [],
      parsedQuery.query,
    );
    return sortBuilderCatalogEntryStates(filteredStates, parsedQuery.query.sort);
  }, [parsedQuery.query, states]);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const category = String(formData.get("category") ?? "");
    const sort = String(formData.get("sort") ?? "name-asc");
    const status = String(formData.get("status") ?? "all");

    router.replace(
      createBuilderCatalogPath({
        query: String(formData.get("q") ?? ""),
        category: category === "" ? null : (category as BuilderComponentRouteSlug),
        sort: sort as BuilderCatalogSort,
        status: status as BuilderCatalogStatus,
      }),
    );
    requestAnimationFrame(() => summaryRef.current?.focus({ preventScroll: true }));
  };

  const handleSelect = (state: BuilderCatalogEntryState) => {
    const categorySlug = state.entry.categorySlug;

    if (categorySlug === "digital-vtx-system") {
      // No builder selection slot for digital-vtx-system — see
      // SelectableComponentRouteSlug.
      return;
    }

    const currentSelection = selectionRef.current;
    const pageState = getSelectionPageState({
      slug: categorySlug,
      selection: currentSelection,
      catalogs,
      t: tRoot,
    });
    const currentState = resolveBuilderCatalogEntryState(state.entry, pageState);

    if (!currentState.canSelect) {
      return;
    }

    const nextSelection = applyBuilderSelectionChange(
      currentSelection,
      categorySlug,
      currentState.entry.componentId,
    );

    selectionRef.current = nextSelection;
    setSelection(nextSelection);
    setSelectionMessage(tCatalog("componentSelected"));
  };

  if (!isReady) {
    return (
      <main className="min-h-screen px-6 py-10 sm:px-10">
        <section className="mx-auto flex max-w-6xl flex-col gap-8">
          <header className="max-w-3xl">
            <Link
              href="/builder"
              className="text-sm font-semibold text-zinc-700 underline-offset-4 hover:underline focus:outline-none focus:ring-2 focus:ring-zinc-300"
            >
              {tCatalog("backToConfiguration")}
            </Link>
            <h1 className="mt-6 text-4xl font-bold tracking-normal text-zinc-950 sm:text-5xl">
              {tCatalog("title")}
            </h1>
            <p
              aria-live="polite"
              className="mt-6 rounded-md border border-zinc-200 bg-zinc-50 p-5 text-sm font-semibold leading-6 text-zinc-700"
            >
              {tCatalog("restoring")}
            </p>
          </header>
        </section>
      </main>
    );
  }

  if (hadError || !states) {
    return (
      <main className="min-h-screen px-6 py-10 sm:px-10">
        <section className="mx-auto flex max-w-6xl flex-col gap-8">
          <header className="max-w-3xl">
            <Link
              href="/builder"
              className="text-sm font-semibold text-zinc-700 underline-offset-4 hover:underline focus:outline-none focus:ring-2 focus:ring-zinc-300"
            >
              {tCatalog("backToConfiguration")}
            </Link>
            <h1 className="mt-6 text-4xl font-bold tracking-normal text-zinc-950 sm:text-5xl">
              {tCatalog("title")}
            </h1>
            <p
              role="alert"
              className="mt-6 rounded-md border border-zinc-200 bg-zinc-50 p-5 text-sm font-semibold leading-6 text-zinc-700"
            >
              {tCatalog("loadError")}
            </p>
            <button
              type="button"
              onClick={resetSelection}
              className="mt-4 inline-flex min-h-11 items-center justify-center rounded-md border border-zinc-950 px-4 py-2 text-sm font-semibold text-zinc-950 outline-none transition-colors hover:bg-zinc-950 hover:text-white focus:ring-2 focus:ring-zinc-300"
            >
              {tCatalog("resetConfiguration")}
            </button>
          </header>
        </section>
      </main>
    );
  }

  const activeCategory = parsedQuery.query.category
    ? BUILDER_COMPONENT_ROUTES.find(
        (route) => route.slug === parsedQuery.query.category,
      )
    : null;

  return (
    <main className="min-h-screen px-6 py-10 sm:px-10">
      <section className="mx-auto flex max-w-6xl flex-col gap-8">
        <header className="max-w-3xl">
          <Link
            href="/builder"
            className="text-sm font-semibold text-zinc-700 underline-offset-4 hover:underline focus:outline-none focus:ring-2 focus:ring-zinc-300"
          >
            {tCatalog("backToConfiguration")}
          </Link>
          <h1 className="mt-6 text-4xl font-bold tracking-normal text-zinc-950 sm:text-5xl">
            {tCatalog("title")}
          </h1>
          <p className="mt-5 text-lg leading-8 text-zinc-700">
            {tCatalog("subtitle")}
          </p>
        </header>

        {parsedQuery.isInvalid ? (
          <p
            role="status"
            className="rounded-md border border-zinc-200 bg-zinc-50 p-4 text-sm font-semibold leading-6 text-zinc-700"
          >
            {tCatalog("invalidQuery")}
          </p>
        ) : null}

        <form
          key={createBuilderCatalogPath(parsedQuery.query)}
          onSubmit={handleSubmit}
          className="grid gap-4 rounded-md border border-zinc-200 bg-white p-5 md:grid-cols-2 xl:grid-cols-4"
        >
          <div className="min-w-0 md:col-span-2 xl:col-span-1">
            <label
              htmlFor="builder-catalog-search"
              className="text-sm font-semibold text-zinc-700"
            >
              {tCatalog("searchLabel")}
            </label>
            <input
              id="builder-catalog-search"
              name="q"
              type="search"
              maxLength={100}
              defaultValue={parsedQuery.query.query}
              className="mt-2 min-h-12 w-full rounded-md border border-zinc-300 px-4 py-2 text-base text-zinc-950 outline-none focus:border-zinc-950 focus:ring-2 focus:ring-zinc-300"
            />
          </div>

          <div className="min-w-0">
            <label
              htmlFor="builder-catalog-category"
              className="text-sm font-semibold text-zinc-700"
            >
              {tCatalog("categoryLabel")}
            </label>
            <select
              id="builder-catalog-category"
              name="category"
              defaultValue={parsedQuery.query.category ?? ""}
              className="mt-2 min-h-12 w-full rounded-md border border-zinc-300 px-4 py-2 text-base text-zinc-950 outline-none focus:border-zinc-950 focus:ring-2 focus:ring-zinc-300"
            >
              <option value="">{tCatalog("allCategories")}</option>
              {BUILDER_COMPONENT_ROUTES.map((route) => (
                <option key={route.slug} value={route.slug}>
                  {tCategories(route.slug)}
                </option>
              ))}
            </select>
          </div>

          <div className="min-w-0">
            <label
              htmlFor="builder-catalog-sort"
              className="text-sm font-semibold text-zinc-700"
            >
              {tCatalog("sortLabel")}
            </label>
            <select
              id="builder-catalog-sort"
              name="sort"
              defaultValue={parsedQuery.query.sort}
              className="mt-2 min-h-12 w-full rounded-md border border-zinc-300 px-4 py-2 text-base text-zinc-950 outline-none focus:border-zinc-950 focus:ring-2 focus:ring-zinc-300"
            >
              {SORT_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {tCatalog(`sort.${option}`)}
                </option>
              ))}
            </select>
          </div>

          <div className="min-w-0">
            <label
              htmlFor="builder-catalog-status"
              className="text-sm font-semibold text-zinc-700"
            >
              {tCatalog("statusLabel")}
            </label>
            <select
              id="builder-catalog-status"
              name="status"
              defaultValue={parsedQuery.query.status}
              className="mt-2 min-h-12 w-full rounded-md border border-zinc-300 px-4 py-2 text-base text-zinc-950 outline-none focus:border-zinc-950 focus:ring-2 focus:ring-zinc-300"
            >
              {STATUS_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {tCatalog(`statusFilter.${option}`)}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-2 md:col-span-2 xl:col-span-4 xl:flex-row">
            <button
              type="submit"
              className="inline-flex min-h-11 items-center justify-center rounded-md border border-zinc-950 px-4 py-2 text-sm font-semibold text-zinc-950 outline-none transition-colors hover:bg-zinc-950 hover:text-white focus:ring-2 focus:ring-zinc-300"
            >
              {tCatalog("applyFilters")}
            </button>
            <Link
              href="/builder/catalog"
              className="inline-flex min-h-11 items-center justify-center rounded-md border border-zinc-300 px-4 py-2 text-sm font-semibold text-zinc-800 outline-none transition-colors hover:border-zinc-950 hover:text-zinc-950 focus:ring-2 focus:ring-zinc-300"
            >
              {tCatalog("resetFilters")}
            </Link>
          </div>
        </form>

        <section className="flex flex-col gap-2">
          <p
            ref={summaryRef}
            tabIndex={-1}
            aria-live="polite"
            className="rounded-md border border-zinc-200 bg-zinc-50 p-4 text-sm font-semibold leading-6 text-zinc-700"
          >
            {visibleStates.length === 0
              ? tCatalog("noResults")
              : tCatalog("resultSummary", {
                  visible: visibleStates.length,
                  total: entries.length,
                })}
          </p>
          {parsedQuery.query.query ? (
            <p className="text-sm leading-6 text-zinc-600">
              {tCatalog("activeSearch", { query: parsedQuery.query.query })}
            </p>
          ) : null}
          {activeCategory ? (
            <p className="text-sm leading-6 text-zinc-600">
              {t("catalogActiveCategory", {
                category: tCategories(activeCategory.slug),
              })}
            </p>
          ) : null}
          <p aria-live="polite" className="text-sm font-semibold text-zinc-700">
            {selectionMessage}
          </p>
        </section>

        {visibleStates.length === 0 ? null : (
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {visibleStates.map((state) => (
              <CatalogCard
                key={`${state.entry.categorySlug}:${state.entry.componentId}`}
                state={state}
                onSelect={handleSelect}
              />
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
