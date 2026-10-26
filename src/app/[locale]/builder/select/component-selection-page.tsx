"use client";

import { useLocale, useTranslations } from "next-intl";
import { Link } from "../../../../i18n/navigation";
import { useSearchParams } from "next/navigation";
import { useRouter } from "../../../../i18n/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { formatNullableComponentPrice } from "../../../../features/builder/format-component-price";
import {
  createBuilderPublicMarketOfferTargetKey,
  getBestKnownBuilderPublicMarketOfferPriceCents,
  getBuilderPublicMarketOfferPurchase,
  type BuilderPublicMarketOffer,
} from "../../../../features/builder/builder-public-market-offer";
import { createBuilderComponentDetailPath } from "../builder-component-detail";
import {
  applyBuilderSelectionChange,
  filterSelectionOptionsBySearch,
  getSelectionPageState,
  type SelectableComponentRouteSlug,
  type SelectionPageOption,
} from "../builder-selection-adapters";
import type { BuilderCatalogs } from "../load-builder-catalogs";
import { useSanitizedBuilderSelection } from "../use-sanitized-builder-selection";
import { useBuilderSelection } from "../builder-selection-provider";
import { BuilderComparisonToggle } from "../builder-comparison-entrypoints";
import { FilterBar } from "./filter-bar";
import {
  clearFilterValues,
  hasActiveFilterValues,
  parseFilterValuesFromSearchParams,
  setRangeValue,
  toggleChipValue,
  writeFilterValuesToUrl,
  type FilterBarValues,
} from "./filter-bar-state";
import {
  buildSelectionFilterBarFilters,
  filterSelectionOptionsByFilterValues,
  getSelectionFilterDefinitions,
} from "./component-selection-filters";

function ComponentCardImage({ option }: { option: SelectionPageOption }) {
  const t = useTranslations("Common");
  const tCard = useTranslations("CatalogComponentCard");
  const component = option.component;
  const imageLabel = t("componentImageAlt", {
    brand: component.brand,
    model: component.model,
  });

  return (
    <div
      className="h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-[var(--byfpv-surface)] bg-cover bg-center sm:h-24 sm:w-24"
      role={component.imageUrl ? "img" : undefined}
      aria-label={component.imageUrl ? imageLabel : undefined}
      style={
        component.imageUrl
          ? { backgroundImage: `url(${component.imageUrl})` }
          : {}
      }
    >
      {component.imageUrl ? (
        <span className="sr-only">{imageLabel}</span>
      ) : (
        <span className="flex h-full items-center justify-center px-1 text-center text-[10px] font-medium leading-tight text-[var(--byfpv-muted)]">
          {tCard("imageComingSoon")}
        </span>
      )}
    </div>
  );
}

function DetailList({
  details,
}: {
  details: { labelKey: string; value: string }[];
}) {
  const t = useTranslations("Builder.specs");

  return (
    <dl className="grid gap-3 text-sm sm:grid-cols-2">
      {details.map((detail) => (
        <div key={detail.labelKey} className="min-w-0">
          <dt className="font-medium text-[var(--byfpv-muted)]">
            {t(detail.labelKey)}
          </dt>
          <dd className="mt-1 break-words font-semibold text-[var(--byfpv-text)]">
            {detail.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function ComponentCard({
  option,
  componentType,
  offer,
  onSelect,
}: {
  option: SelectionPageOption;
  componentType: SelectableComponentRouteSlug;
  offer: BuilderPublicMarketOffer | null;
  onSelect: (componentId: string) => void;
}) {
  const t = useTranslations("Builder.selectionPage");
  const tCard = useTranslations("CatalogComponentCard");
  const tSpec = useTranslations("SpecValue");
  const locale = useLocale();
  const component = option.component;
  const offerPriceCents = getBestKnownBuilderPublicMarketOfferPriceCents(offer);
  const isListingPrice = offerPriceCents !== null && offer?.scope === "listing";
  const tPack = useTranslations("OfferPack");
  const purchase = getBuilderPublicMarketOfferPurchase(
    offer && offerPriceCents !== null ? { ...offer, priceCents: offerPriceCents } : null,
  );
  const detailPath = createBuilderComponentDetailPath(
    componentType,
    component.slug,
  );
  const isIncompatible = option.compatibilityStatus === "incompatible";
  const status = t(`compatibilityStatus.${option.compatibilityStatus}`);
  const statusBadgeClassName =
    option.compatibilityStatus === "compatible"
      ? "bg-[var(--byfpv-surface-raised)] text-[var(--byfpv-success)]"
      : option.compatibilityStatus === "warning" ||
          option.compatibilityStatus === "missing-data"
        ? "bg-[var(--byfpv-surface-raised)] text-amber-400"
        : "bg-[var(--byfpv-surface-raised)] text-[var(--byfpv-danger)]";
  const buttonLabel = option.isSelected ? t("selected") : t("select");
  const messages =
    option.compatibilityStatus === "compatible"
      ? option.compatibilityMessages
      : option.incompatibilityMessages;
  const keySpecsLine = option.primaryDetails
    .map((detail) => detail.value)
    .join(" · ");

  return (
    <article className="flex min-w-0 flex-col gap-3 rounded-xl border border-[var(--byfpv-border)] bg-[var(--byfpv-surface)] p-4">
      <div className="flex gap-3">
        <ComponentCardImage option={option} />

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold uppercase tracking-wide text-[var(--byfpv-muted)]">
                {component.brand}
              </p>
              <h2 className="mt-0.5 truncate text-base font-bold text-[var(--byfpv-text)]">
                {component.model}
              </h2>
            </div>
            <span
              className={`shrink-0 rounded-full px-2 py-1 text-[11px] font-semibold ${statusBadgeClassName}`}
            >
              {status}
            </span>
          </div>

          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-lg font-bold text-[var(--byfpv-accent-text)]">
              {formatNullableComponentPrice(
                offerPriceCents ?? component.priceCents,
                tSpec("unknownPrice"),
                locale,
              )}
            </span>
          </div>
          {isListingPrice ? (
            <p className="text-xs text-[var(--byfpv-muted)]">
              {tCard("listingPrice")}
            </p>
          ) : null}
          {purchase?.kind === "packs" ? (
            <p className="text-xs text-[var(--byfpv-muted)]">
              {tPack("lotOf", { count: purchase.packUnitCount })}
            </p>
          ) : purchase?.kind === "unverified-pack" ? (
            <p className="text-xs text-[var(--byfpv-muted)]">
              {tPack("unverifiedShort")}
            </p>
          ) : null}

          {keySpecsLine ? (
            <p className="mt-1 truncate text-xs text-[var(--byfpv-muted)]">
              {keySpecsLine}
            </p>
          ) : null}
        </div>
      </div>

      {messages.length > 0 ? (
        <ul className="space-y-1 text-xs leading-5 text-[var(--byfpv-muted)]">
          {messages.map((message) => (
            <li key={message} className="break-words">
              {message}
            </li>
          ))}
        </ul>
      ) : null}

      {option.secondaryDetails.length > 0 ? (
        <details className="group border-t border-[var(--byfpv-border)] pt-2 text-xs">
          <summary className="flex cursor-pointer list-none items-center gap-1.5 font-medium text-[var(--byfpv-muted)] [&::-webkit-details-marker]:hidden">
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              width="14"
              height="14"
              fill="none"
              className="inline-block shrink-0 transition-transform group-open:rotate-90"
            >
              <path
                d="M9 6l6 6-6 6"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            {t("viewDetails")}
          </summary>
          <div className="mt-3">
            <DetailList details={option.secondaryDetails} />
          </div>
        </details>
      ) : null}

      <div className="flex items-center gap-2 border-t border-[var(--byfpv-border)] pt-3">
        <button
          type="button"
          disabled={isIncompatible}
          aria-pressed={option.isSelected}
          onClick={() => onSelect(component.id)}
          className={`flex min-h-10 flex-1 items-center justify-center rounded-lg px-3 text-sm font-semibold outline-none transition-colors focus:ring-2 focus:ring-[var(--byfpv-accent)] disabled:cursor-not-allowed disabled:opacity-50 ${
            option.isSelected
              ? "bg-[var(--byfpv-accent)] text-[var(--byfpv-bg)]"
              : "border border-[color:var(--byfpv-accent)]/40 bg-[color:var(--byfpv-accent)]/10 text-[var(--byfpv-text)] hover:border-[var(--byfpv-accent)] hover:bg-[color:var(--byfpv-accent)]/20 hover:text-[var(--byfpv-accent-text)]"
          }`}
        >
          {isIncompatible ? t("incompatible") : buttonLabel}
        </button>
        {detailPath ? (
          <Link
            href={detailPath}
            className="flex min-h-10 items-center justify-center rounded-lg border border-[var(--byfpv-border)] px-3 text-sm font-semibold text-[var(--byfpv-muted)] outline-none transition-colors hover:border-[var(--byfpv-accent)] hover:text-[var(--byfpv-accent-text)] focus:ring-2 focus:ring-[var(--byfpv-accent)]"
          >
            {t("viewSheet")}
          </Link>
        ) : null}
        <BuilderComparisonToggle
          compact
          product={{
            category: componentType,
            slug: component.slug,
            brand: component.brand,
            model: component.model,
          }}
        />
      </div>
    </article>
  );
}

function ComponentSelectionPageError({
  onReset,
}: {
  onReset: () => void;
}) {
  const t = useTranslations("Builder.selectionPage");

  return (
    <main className="byfpv-builder-page px-5 py-8 sm:px-8">
      <section className="byfpv-builder-container flex flex-col gap-8">
        <header className="max-w-3xl">
          <Link
            href="/builder"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--byfpv-text)] underline-offset-4 hover:text-[var(--byfpv-accent-text)] hover:underline focus:outline-none focus:ring-2 focus:ring-zinc-300"
          >
            <span aria-hidden="true">←</span> {t("backToConfiguration")}
          </Link>
          <p
            role="alert"
            className="mt-6 rounded-md border border-zinc-200 bg-zinc-50 p-5 text-sm font-semibold leading-6 text-zinc-700"
          >
            {t("loadError")}
          </p>
          <button
            type="button"
            onClick={onReset}
            className="mt-4 inline-flex min-h-10 items-center justify-center rounded-md border border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] px-4 py-2 text-sm font-semibold text-[var(--byfpv-text)]"
          >
            {t("loadErrorReset")}
          </button>
        </header>
      </section>
    </main>
  );
}

/** Building the options list combines the persisted selection with the
 * current catalog's compatibility rules and runs directly in the render
 * body — same failure mode as `sanitizeBuilderSelectionIds`
 * (use-sanitized-builder-selection.ts), just for this page's own list
 * instead of the shared selection. Left unguarded, any exception here
 * crashed the whole route to Next's generic error boundary with no way
 * back short of a full reset from another page. */
function getSelectionPageStateSafely(
  params: Parameters<typeof getSelectionPageState>[0],
) {
  try {
    return { pageState: getSelectionPageState(params), hadError: false as const };
  } catch (error) {
    console.error(
      "Échec du calcul des options de sélection du builder :",
      error,
    );
    return { pageState: null, hadError: true as const };
  }
}

function ComponentSelectionPageLoading() {
  const t = useTranslations("Builder.selectionPage");

  return (
    <main className="byfpv-builder-page px-5 py-8 sm:px-8">
      <section className="byfpv-builder-container flex flex-col gap-8">
        <header className="max-w-3xl">
          <Link
            href="/builder"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--byfpv-text)] underline-offset-4 hover:text-[var(--byfpv-accent-text)] hover:underline focus:outline-none focus:ring-2 focus:ring-zinc-300"
          >
            <span aria-hidden="true">←</span> {t("backToConfiguration")}
          </Link>
          <h1 className="mt-6 text-4xl font-bold tracking-normal text-zinc-950 sm:text-5xl">
            {t("loadingTitle")}
          </h1>
          <p
            aria-live="polite"
            className="mt-6 rounded-md border border-zinc-200 bg-zinc-50 p-5 text-sm font-semibold leading-6 text-zinc-700"
          >
            {t("restoring")}
          </p>
        </header>
      </section>
    </main>
  );
}

function ComponentSelectionPageContent({
  componentType,
  catalogs,
  marketOffers = {},
}: {
  componentType: SelectableComponentRouteSlug;
  catalogs: BuilderCatalogs;
  marketOffers?: Record<string, BuilderPublicMarketOffer>;
}) {
  const t = useTranslations("Builder.selectionPage");
  const tFilters = useTranslations("Builder.filters");
  const tRoot = useTranslations();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { setSelection, resetSelection } = useBuilderSelection();
  const { selection, isReady } = useSanitizedBuilderSelection(catalogs);
  const [searchQuery, setSearchQuery] = useState("");
  const filterDefinitions = getSelectionFilterDefinitions(componentType);
  const [filterValues, setFilterValues] = useState<FilterBarValues>(() =>
    parseFilterValuesFromSearchParams(searchParams, filterDefinitions),
  );
  const previousComponentTypeRef = useRef(componentType);

  useEffect(() => {
    if (previousComponentTypeRef.current === componentType) {
      return;
    }

    previousComponentTypeRef.current = componentType;
    setSearchQuery("");
    setFilterValues(clearFilterValues());
  }, [componentType]);

  // Synchronise l'URL avec l'état des filtres après le rendu, jamais depuis
  // l'intérieur d'un updater passé à setFilterValues : window.history.
  // replaceState y était auparavant appelé synchronement à l'intérieur de
  // l'updater (voir handleToggleChip/handleRangeChange plus bas), un effet
  // de bord qui déclenchait une mise à jour du routeur Next.js pendant le
  // traitement de la mise à jour d'état de ce composant — d'où l'avertissement
  // React "Cannot update a component (Router) while rendering a different
  // component (ComponentSelectionPageContent)" observé lors de l'audit.
  useEffect(() => {
    writeFilterValuesToUrl(filterValues);
  }, [filterValues]);

  if (!isReady) {
    return <ComponentSelectionPageLoading />;
  }

  const { pageState, hadError } = getSelectionPageStateSafely({
    slug: componentType,
    selection,
    catalogs,
    t: tRoot,
  });

  if (hadError || !pageState) {
    return <ComponentSelectionPageError onReset={resetSelection} />;
  }

  const filterBarFilters = buildSelectionFilterBarFilters(
    filterDefinitions,
    pageState.options,
    tFilters,
    tFilters("unknownValue"),
  );
  const searchedOptions = filterSelectionOptionsBySearch(
    pageState.options,
    searchQuery,
  );
  const visibleOptions = filterSelectionOptionsByFilterValues(
    searchedOptions,
    filterDefinitions,
    filterValues,
  );

  const handleSelect = (componentId: string) => {
    const nextSelection = applyBuilderSelectionChange(
      selection,
      componentType,
      componentId,
    );

    setSelection(nextSelection);
    router.push("/builder");
  };

  const handleToggleChip = (key: string, value: string) => {
    setFilterValues((current) => toggleChipValue(current, key, value));
  };

  const handleRangeChange = (
    key: string,
    bound: "min" | "max",
    value: string,
  ) => {
    setFilterValues((current) => setRangeValue(current, key, bound, value));
  };

  const handleClearFilters = () => {
    setFilterValues(clearFilterValues());
  };

  return (
    <main className="byfpv-builder-page px-5 py-8 sm:px-8">
      <section className="byfpv-builder-container flex flex-col gap-8">
        <header className="max-w-3xl">
          <Link
            href="/builder"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--byfpv-text)] underline-offset-4 hover:text-[var(--byfpv-accent-text)] hover:underline focus:outline-none focus:ring-2 focus:ring-zinc-300"
          >
            <span aria-hidden="true">←</span> {t("backToConfiguration")}
          </Link>
          <h1 className="mt-6 text-4xl font-bold tracking-normal text-zinc-950 sm:text-5xl">
            {t(`title.${componentType}`)}
          </h1>
          <p className="mt-5 text-lg leading-8 text-zinc-700">
            {t("description")}
          </p>
          <p className="mt-3 text-sm font-semibold text-zinc-600">
            {t("optionsVisible", { count: visibleOptions.length })}
          </p>
        </header>

        {pageState.message ? (
          <div className="flex flex-col items-start gap-3 rounded-md border border-zinc-200 bg-zinc-50 p-5">
            <p className="text-sm font-semibold leading-6 text-zinc-700">
              {pageState.message}
            </p>
            {pageState.changePrerequisiteRedirect ? (
              <Link
                href={pageState.changePrerequisiteRedirect.path}
                className="byfpv-accent-button inline-flex min-h-9 items-center justify-center px-4 text-sm"
              >
                {t(
                  `changePrerequisite.${pageState.changePrerequisiteRedirect.prerequisiteKey}`,
                )}
              </Link>
            ) : null}
          </div>
        ) : null}

        <div>
          <label
            htmlFor="builder-component-search"
            className="text-sm font-semibold text-zinc-700"
          >
            {t("searchLabel")}
          </label>
          <input
            id="builder-component-search"
            type="search"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder={
              componentType === "frame"
                ? t("framePlaceholder")
                : t("genericSearchPlaceholder")
            }
            className="mt-2 min-h-12 w-full rounded-md border border-zinc-300 px-4 py-2 text-base text-zinc-950 outline-none focus:border-zinc-950 focus:ring-2 focus:ring-zinc-300"
          />
        </div>

        <FilterBar
          filters={filterBarFilters}
          values={filterValues}
          resultCount={visibleOptions.length}
          hasActiveFilters={hasActiveFilterValues(filterValues)}
          onToggleChip={handleToggleChip}
          onRangeChange={handleRangeChange}
          onClear={handleClearFilters}
        />

        {visibleOptions.length === 0 ? (
          <p className="rounded-md border border-zinc-200 bg-zinc-50 p-5 text-sm font-semibold text-zinc-700">
            {componentType === "frame"
              ? t("frameEmptySearchMessage")
              : t("genericEmptySearchMessage")}
          </p>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {visibleOptions.map((option) => (
              <ComponentCard
                key={option.component.id}
                option={option}
                componentType={componentType}
                offer={
                  marketOffers[
                    createBuilderPublicMarketOfferTargetKey(
                      "component",
                      option.component.id,
                    )
                  ] ?? null
                }
                onSelect={handleSelect}
              />
            ))}
          </div>
        )}
      </section>
    </main>
  );
}

export function ComponentSelectionPage(props: {
  componentType: SelectableComponentRouteSlug;
  catalogs: BuilderCatalogs;
  marketOffers?: Record<string, BuilderPublicMarketOffer>;
}) {
  return (
    <Suspense fallback={<ComponentSelectionPageLoading />}>
      <ComponentSelectionPageContent {...props} />
    </Suspense>
  );
}
