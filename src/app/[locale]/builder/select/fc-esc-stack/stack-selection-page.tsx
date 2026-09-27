"use client";

import { useLocale, useTranslations } from "next-intl";
import { Link } from "../../../../../i18n/navigation";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useRouter } from "../../../../../i18n/navigation";
import {
  removeFcEscStack,
  selectFcEscStack,
} from "../../builder-fc-esc-stack-selection";
import type { BuilderCatalogs } from "../../load-builder-catalogs";
import { useBuilderSelection } from "../../builder-selection-provider";
import { useSanitizedBuilderSelection } from "../../use-sanitized-builder-selection";
import {
  evaluateFcEscStackCompatibility,
  type FcEscStackCompatibility,
} from "../../fc-esc-stack-compatibility";
import { formatNullableComponentPrice } from "../../../../../features/builder/format-component-price";
import {
  createBuilderPublicMarketOfferTargetKey,
  getBestKnownBuilderPublicMarketOfferPriceCents,
  type BuilderPublicMarketOffer,
} from "../../../../../features/builder/builder-public-market-offer";
import { FcEscStackSelectionEmptyState } from "./stack-selection-empty-state";
import { BuilderComparisonToggle } from "../../builder-comparison-entrypoints";
import { FilterBar } from "../filter-bar";
import {
  clearFilterValues,
  hasActiveFilterValues,
  parseFilterValuesFromSearchParams,
  setRangeValue,
  toggleChipValue,
  writeFilterValuesToUrl,
  type FilterBarValues,
} from "../filter-bar-state";
import {
  buildFilterBarFilters,
  itemMatchesFilters,
} from "../component-facet-filters";
import { STACK_FILTER_DEFINITIONS } from "./stack-selection-filters";

/** Combines the current selection with the catalog's compatibility rules
 * for one stack and would otherwise run directly in a `.map()` over every
 * visible stack — same failure mode as `sanitizeBuilderSelectionIds`
 * (use-sanitized-builder-selection.ts), one card among many. React does
 * not isolate a `.map()`'d child's render exception from its siblings on
 * its own, so the try/catch has to wrap each stack's own computation for
 * one stack's bad data to fail without taking the whole page (and every
 * other stack card) down with it. */
export function evaluateFcEscStackCompatibilitySafely(
  params: Parameters<typeof evaluateFcEscStackCompatibility>[0],
): { compatibility: FcEscStackCompatibility; hadError: false } | { compatibility: null; hadError: true } {
  try {
    return { compatibility: evaluateFcEscStackCompatibility(params), hadError: false };
  } catch (error) {
    console.error(
      `Échec du calcul de compatibilité pour la stack ${params.stack.id} :`,
      error,
    );
    return { compatibility: null, hadError: true };
  }
}

function FcEscStackSelectionLoading() {
  const t = useTranslations("Builder.selectionPage.stack");

  return (
    <main className="byfpv-builder-page px-5 py-8 sm:px-8">
      <section className="byfpv-builder-container">
        <p role="status" className="text-[var(--byfpv-muted)]">
          {t("loading")}
        </p>
      </section>
    </main>
  );
}

function FcEscStackSelectionContent({
  catalogs,
  marketOffers = {},
}: {
  catalogs: BuilderCatalogs;
  marketOffers?: Record<string, BuilderPublicMarketOffer>;
}) {
  const t = useTranslations("Builder.selectionPage");
  const tCommon = useTranslations("Common");
  const tCard = useTranslations("CatalogComponentCard");
  const tFilters = useTranslations("Builder.filters");
  const tRoot = useTranslations();
  const locale = useLocale();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { setSelection } = useBuilderSelection();
  const { selection, isReady } = useSanitizedBuilderSelection(catalogs);
  const [filterValues, setFilterValues] = useState<FilterBarValues>(() =>
    parseFilterValuesFromSearchParams(searchParams, STACK_FILTER_DEFINITIONS),
  );
  const blocked = selection.escId !== "" || selection.flightControllerId !== "";
  const stacks = catalogs.fcEscStacks;

  if (!isReady) {
    return <FcEscStackSelectionLoading />;
  }

  const filterBarFilters = buildFilterBarFilters(
    STACK_FILTER_DEFINITIONS,
    stacks,
    tFilters,
    tFilters("unknownValue"),
  );
  const visibleStacks = stacks.filter((stack) =>
    itemMatchesFilters(stack, STACK_FILTER_DEFINITIONS, filterValues),
  );

  const handleToggleChip = (key: string, value: string) => {
    setFilterValues((current) => {
      const next = toggleChipValue(current, key, value);
      writeFilterValuesToUrl(next);
      return next;
    });
  };

  const handleRangeChange = (
    key: string,
    bound: "min" | "max",
    value: string,
  ) => {
    setFilterValues((current) => {
      const next = setRangeValue(current, key, bound, value);
      writeFilterValuesToUrl(next);
      return next;
    });
  };

  const handleClearFilters = () => {
    const next = clearFilterValues();
    setFilterValues(next);
    writeFilterValuesToUrl(next);
  };

  return (
    <main className="byfpv-builder-page px-5 py-8 sm:px-8">
      <section className="byfpv-builder-container">
        <Link
          href="/builder"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--byfpv-text)] underline-offset-4 hover:text-[var(--byfpv-accent-text)] hover:underline"
        >
          <span aria-hidden="true">←</span> {t("backToConfiguration")}
        </Link>
        <h1 className="mt-6 text-[30px] font-bold sm:text-[34px]">
          {t("title.fc-esc-stack")}
        </h1>
        <p className="mt-2 max-w-3xl text-base text-[var(--byfpv-muted)]">
          {t("stack.description")}
        </p>
        {blocked ? (
          <p className="byfpv-builder-panel mt-5 p-4 text-sm text-[var(--byfpv-muted)]">
            {t("stack.standaloneBlocked")}
          </p>
        ) : null}
        {selection.fcEscStackId ? (
          <button
            type="button"
            className="mt-5 rounded-[10px] border border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] px-4 py-2 text-sm font-semibold"
            onClick={() => setSelection(removeFcEscStack(selection))}
          >
            {t("stack.remove")}
          </button>
        ) : null}
        {stacks.length === 0 ? (
          <FcEscStackSelectionEmptyState />
        ) : (
          <>
            <div className="mt-5">
              <FilterBar
                filters={filterBarFilters}
                values={filterValues}
                resultCount={visibleStacks.length}
                hasActiveFilters={hasActiveFilterValues(filterValues)}
                onToggleChip={handleToggleChip}
                onRangeChange={handleRangeChange}
                onClear={handleClearFilters}
              />
            </div>

            {visibleStacks.length === 0 ? (
              <p className="byfpv-builder-panel mt-5 p-4 text-sm text-[var(--byfpv-muted)]">
                {t("stack.noResultsForFilters")}
              </p>
            ) : (
              <div className="mt-8 grid gap-4 md:grid-cols-2">
                {visibleStacks.map((stack) => {
                  const { compatibility, hadError } =
                    evaluateFcEscStackCompatibilitySafely({
                      stack,
                      selection,
                      catalogs,
                      t: tRoot,
                    });

                  if (hadError || !compatibility) {
                    return (
                      <article
                        key={stack.id}
                        className="flex min-w-0 flex-col gap-3 rounded-xl border border-[var(--byfpv-border)] bg-[var(--byfpv-surface)] p-4"
                      >
                        <p className="truncate text-xs font-semibold uppercase tracking-wide text-[var(--byfpv-muted)]">
                          {stack.brand}
                        </p>
                        <h2 className="truncate text-base font-bold text-[var(--byfpv-text)]">
                          {stack.model}
                        </h2>
                        <p role="alert" className="text-sm font-semibold text-[var(--byfpv-danger)]">
                          {t("stack.loadError")}
                        </p>
                      </article>
                    );
                  }

                  const isIncompatible =
                    compatibility.status === "incompatible";
                  const isSelected = selection.fcEscStackId === stack.id;
                  const statusLabel = t(
                    `compatibilityStatus.${
                      compatibility.status === "indeterminate"
                        ? "warning"
                        : compatibility.status
                    }`,
                  );
                  const statusBadgeClassName =
                    compatibility.status === "compatible"
                      ? "bg-[var(--byfpv-surface-raised)] text-[var(--byfpv-success)]"
                      : compatibility.status === "incompatible"
                        ? "bg-[var(--byfpv-surface-raised)] text-[var(--byfpv-danger)]"
                        : "bg-[var(--byfpv-surface-raised)] text-amber-400";
                  const offer =
                    marketOffers[
                      createBuilderPublicMarketOfferTargetKey(
                        "bundle",
                        stack.id,
                      )
                    ] ?? null;
                  const offerPriceCents =
                    getBestKnownBuilderPublicMarketOfferPriceCents(offer);
                  const isListingPrice =
                    offerPriceCents !== null && offer?.scope === "listing";
                  const keySpecsLine = `${stack.mountPatternMm} · ${stack.fcEscConnection} · ${stack.totalWeightGrams} g`;

                  return (
                    <article
                      key={stack.id}
                      className="flex min-w-0 flex-col gap-3 rounded-xl border border-[var(--byfpv-border)] bg-[var(--byfpv-surface)] p-4"
                    >
                      <div className="flex gap-3">
                        <div
                          className="h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-[var(--byfpv-surface-raised)] bg-cover bg-center sm:h-24 sm:w-24"
                          role={stack.imageUrl ? "img" : undefined}
                          aria-label={
                            stack.imageUrl
                              ? tCommon("componentImageAlt", {
                                  brand: stack.brand,
                                  model: stack.model,
                                })
                              : undefined
                          }
                          style={
                            stack.imageUrl
                              ? { backgroundImage: `url(${stack.imageUrl})` }
                              : {}
                          }
                        >
                          {stack.imageUrl ? (
                            <span className="sr-only">
                              {tCommon("componentImageAlt", {
                                brand: stack.brand,
                                model: stack.model,
                              })}
                            </span>
                          ) : (
                            <span className="flex h-full items-center justify-center px-1 text-center text-[10px] font-medium leading-tight text-[var(--byfpv-muted)]">
                              {tCard("imageComingSoon")}
                            </span>
                          )}
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="truncate text-xs font-semibold uppercase tracking-wide text-[var(--byfpv-muted)]">
                                {stack.brand}
                              </p>
                              <h2 className="mt-0.5 truncate text-base font-bold text-[var(--byfpv-text)]">
                                {stack.model}
                              </h2>
                            </div>
                            <span
                              className={`shrink-0 rounded-full px-2 py-1 text-[11px] font-semibold ${statusBadgeClassName}`}
                            >
                              {statusLabel}
                            </span>
                          </div>

                          <div className="mt-2 flex items-baseline gap-2">
                            <span className="text-lg font-bold text-[var(--byfpv-accent-text)]">
                              {formatNullableComponentPrice(
                                offerPriceCents ?? stack.priceCents,
                                tRoot("SpecValue.unknownPrice"),
                                locale,
                              )}
                            </span>
                          </div>
                          {isListingPrice ? (
                            <p className="text-xs text-[var(--byfpv-muted)]">
                              {tCard("listingPrice")}
                            </p>
                          ) : null}

                          <p className="mt-1 truncate text-xs text-[var(--byfpv-muted)]">
                            {keySpecsLine}
                          </p>
                        </div>
                      </div>

                      {compatibility.messages.length > 0 ? (
                        <ul className="space-y-1 text-xs leading-5 text-[var(--byfpv-muted)]">
                          {compatibility.messages.map((message) => (
                            <li key={message} className="break-words">
                              {message}
                            </li>
                          ))}
                        </ul>
                      ) : null}

                      <div className="flex items-center gap-2 border-t border-[var(--byfpv-border)] pt-3">
                        <button
                          type="button"
                          disabled={blocked || isIncompatible}
                          aria-pressed={isSelected}
                          onClick={() => {
                            setSelection(selectFcEscStack(selection, stack.id));
                            router.push("/builder");
                          }}
                          className={`flex min-h-10 flex-1 items-center justify-center rounded-lg px-3 text-sm font-semibold outline-none transition-colors focus:ring-2 focus:ring-[var(--byfpv-accent)] disabled:cursor-not-allowed disabled:opacity-50 ${
                            isSelected
                              ? "bg-[var(--byfpv-accent)] text-[var(--byfpv-bg)]"
                              : "border border-[color:var(--byfpv-accent)]/40 bg-[color:var(--byfpv-accent)]/10 text-[var(--byfpv-text)] hover:border-[var(--byfpv-accent)] hover:bg-[color:var(--byfpv-accent)]/20 hover:text-[var(--byfpv-accent-text)]"
                          }`}
                        >
                          {isSelected ? t("selected") : t("select")}
                        </button>
                        <Link
                          href={`/builder/components/fc-esc-stack/${stack.slug}`}
                          className="flex min-h-10 items-center justify-center rounded-lg border border-[var(--byfpv-border)] px-3 text-sm font-semibold text-[var(--byfpv-muted)] outline-none transition-colors hover:border-[var(--byfpv-accent)] hover:text-[var(--byfpv-accent-text)] focus:ring-2 focus:ring-[var(--byfpv-accent)]"
                        >
                          {t("viewSheet")}
                        </Link>
                        <BuilderComparisonToggle
                          compact
                          product={{
                            category: "fc-esc-stack",
                            slug: stack.slug,
                            brand: stack.brand,
                            model: stack.model,
                          }}
                        />
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </>
        )}
      </section>
    </main>
  );
}

export function FcEscStackSelectionPage(props: {
  catalogs: BuilderCatalogs;
  marketOffers?: Record<string, BuilderPublicMarketOffer>;
}) {
  return (
    <Suspense fallback={<FcEscStackSelectionLoading />}>
      <FcEscStackSelectionContent {...props} />
    </Suspense>
  );
}
