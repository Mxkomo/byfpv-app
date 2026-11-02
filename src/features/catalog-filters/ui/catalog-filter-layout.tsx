"use client";

import { useLocale, useTranslations } from "next-intl";
import { useRef, type ReactNode } from "react";
import {
  CATALOG_FILTER_SORTS,
  clearFilters,
  describeActiveFilters,
  type CatalogFilterSort,
  type CatalogFilterState,
  type FacetView,
  type FilterRange,
} from "../catalog-filter-engine";
import { CatalogFilterPanel, useRangeUnitLabel, type FilterChange } from "./catalog-filter-panel";

/** Libellé d'une plage active : "≤ 20,00 €", "1 800 – 2 000 KV". */
export function useFormatFilterRange() {
  const t = useTranslations("CatalogFilters");
  const locale = useLocale();
  const unitLabel = useRangeUnitLabel();
  return (range: FilterRange, unit: string) => {
    const format = (value: number) =>
      unit === "currency"
        ? new Intl.NumberFormat(locale, { style: "currency", currency: "EUR" }).format(value)
        : `${new Intl.NumberFormat(locale).format(value)} ${unitLabel(unit)}`;
    if (range.min !== null && range.max !== null) return t("rangeBetween", { min: format(range.min), max: format(range.max) });
    if (range.min !== null) return t("rangeFrom", { value: format(range.min) });
    return t("rangeTo", { value: format(range.max ?? 0) });
  };
}

function useActiveChips(state: CatalogFilterState, facets: readonly FacetView[]) {
  const t = useTranslations("CatalogFilters");
  const formatRange = useFormatFilterRange();
  return describeActiveFilters(state, facets, formatRange).map((chip) => ({
    ...chip,
    text:
      chip.labelKey === null
        ? t("searchChip", { query: chip.valueLabel })
        : chip.valueLabel === ""
          ? t(`labels.${chip.labelKey}`)
          : t("chipLabel", { label: t(`labels.${chip.labelKey}`), value: chip.valueLabel }),
  }));
}

/** Pastilles des filtres actifs. Retirer une pastille rend le focus à la
 * suivante (ou au résumé des résultats), jamais au début de la page. */
export function ActiveFilterPills({
  state,
  facets,
  onChange,
  fallbackFocusId,
  className = "",
}: {
  state: CatalogFilterState;
  facets: readonly FacetView[];
  onChange: FilterChange;
  fallbackFocusId: string;
  className?: string;
}) {
  const t = useTranslations("CatalogFilters");
  const chips = useActiveChips(state, facets);
  const listRef = useRef<HTMLUListElement>(null);

  if (chips.length === 0) return null;

  const remove = (index: number) => {
    onChange(chips[index]!.remove(state));
    requestAnimationFrame(() => {
      const buttons = listRef.current?.querySelectorAll<HTMLButtonElement>("button[data-filter-chip]");
      const next = buttons?.[Math.min(index, (buttons?.length ?? 1) - 1)];
      (next ?? document.getElementById(fallbackFocusId))?.focus();
    });
  };

  return (
    <ul ref={listRef} className={`flex gap-2 ${className}`}>
      {chips.map((chip, index) => (
        <li key={chip.id} className="shrink-0">
          <button
            type="button"
            data-filter-chip
            aria-label={t("removeFilter", { label: chip.text })}
            onClick={() => remove(index)}
            className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-[color:var(--byfpv-accent)]/60 bg-[color:var(--byfpv-accent)]/10 py-1 pl-3 pr-1.5 text-xs font-semibold text-[var(--byfpv-text)] hover:bg-[color:var(--byfpv-accent)]/25"
          >
            {chip.text}
            <span aria-hidden="true" className="grid h-5 w-5 place-items-center rounded-full bg-white/10 text-[10px]">
              ✕
            </span>
          </button>
        </li>
      ))}
      {chips.length > 1 ? (
        <li className="shrink-0 self-center">
          <button
            type="button"
            onClick={() => {
              onChange(clearFilters(state));
              document.getElementById(fallbackFocusId)?.focus();
            }}
            className="px-1 text-xs font-semibold text-[var(--byfpv-accent-text)] underline-offset-4 hover:underline"
          >
            {t("clearAll")}
          </button>
        </li>
      ) : null}
    </ul>
  );
}

function SortSelect({
  id,
  state,
  onChange,
  relevanceLabel,
  className,
}: {
  id: string;
  state: CatalogFilterState;
  onChange: FilterChange;
  relevanceLabel?: string;
  className: string;
}) {
  const t = useTranslations("CatalogFilters");
  return (
    <select
      id={id}
      value={state.sort}
      onChange={(event) => onChange({ ...state, sort: event.target.value as CatalogFilterSort })}
      className={className}
    >
      {CATALOG_FILTER_SORTS.map((sort) => (
        <option key={sort} value={sort}>
          {sort === "relevance" && relevanceLabel ? relevanceLabel : t(`sort.${sort}`)}
        </option>
      ))}
    </select>
  );
}

/** Mise en page commune : colonne de filtres (ordinateur), barre « Filtres
 * | Tri » collante et dialogue plein écran (mobile), résumé annoncé aux
 * lecteurs d'écran, pastilles, puis les résultats. */
export function CatalogFilterLayout({
  idPrefix,
  facets,
  state,
  onChange,
  productCount,
  variantCount,
  relevanceLabel,
  children,
}: {
  idPrefix: string;
  facets: readonly FacetView[];
  state: CatalogFilterState;
  onChange: FilterChange;
  productCount: number;
  variantCount: number;
  relevanceLabel?: string;
  children: ReactNode;
}) {
  const t = useTranslations("CatalogFilters");
  const dialogRef = useRef<HTMLDialogElement>(null);
  const openerRef = useRef<HTMLButtonElement>(null);
  const activeCount = useActiveChips(state, facets).length;
  const summaryId = `${idPrefix}-summary`;
  const resultsId = `${idPrefix}-results`;
  const selectClassName =
    "min-h-10 rounded-lg border border-[var(--byfpv-border)] bg-[var(--byfpv-surface)] px-3 text-sm font-semibold text-[var(--byfpv-text)] outline-none focus:border-[var(--byfpv-accent)]";

  const closeDialog = () => dialogRef.current?.close();

  return (
    <div className="grid gap-6 lg:grid-cols-[260px_minmax(0,1fr)] lg:gap-8">
      <a
        href={`#${resultsId}`}
        className="sr-only focus:not-sr-only focus:w-fit focus:rounded-md focus:bg-[var(--byfpv-accent)] focus:px-3 focus:py-2 focus:text-sm focus:font-semibold focus:text-[var(--byfpv-bg)] lg:col-span-2"
      >
        {t("skipToResults")}
      </a>

      <aside
        aria-label={t("heading")}
        className="hidden lg:sticky lg:top-4 lg:block lg:max-h-[calc(100vh-2rem)] lg:self-start lg:overflow-y-auto lg:pr-1"
      >
        <CatalogFilterPanel idPrefix={`${idPrefix}-side`} facets={facets} state={state} onChange={onChange} />
      </aside>

      <div id={resultsId} tabIndex={-1} className="flex min-w-0 flex-col gap-4 outline-none">
        <div className="sticky top-0 z-20 -mx-5 flex gap-2 border-b border-[var(--byfpv-border)] bg-[var(--byfpv-bg)] px-5 py-2.5 sm:-mx-8 sm:px-8 lg:hidden">
          <button
            ref={openerRef}
            type="button"
            aria-haspopup="dialog"
            onClick={() => dialogRef.current?.showModal()}
            className="inline-flex min-h-10 flex-1 items-center justify-center gap-2 rounded-lg border border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] px-3 text-sm font-semibold text-[var(--byfpv-text)]"
          >
            {t("openFilters")}
            {activeCount > 0 ? (
              <span className="rounded-full bg-[var(--byfpv-accent)] px-1.5 text-[11px] font-bold text-[var(--byfpv-bg)]">
                <span aria-hidden="true">{activeCount}</span>
                <span className="sr-only">{t("activeFiltersCount", { count: activeCount })}</span>
              </span>
            ) : null}
          </button>
          <label htmlFor={`${idPrefix}-sort-mobile`} className="sr-only">
            {t("sortLabel")}
          </label>
          <SortSelect
            id={`${idPrefix}-sort-mobile`}
            state={state}
            onChange={onChange}
            relevanceLabel={relevanceLabel}
            className={`${selectClassName} min-w-0 flex-1`}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <p
            id={summaryId}
            tabIndex={-1}
            aria-live="polite"
            aria-atomic="true"
            className="text-sm font-bold text-[var(--byfpv-text)] outline-none"
          >
            {t("resultSummary", { products: productCount, variants: variantCount })}
          </p>
          <div className="hidden items-center gap-2 lg:flex">
            <label htmlFor={`${idPrefix}-sort`} className="text-sm text-[var(--byfpv-muted)]">
              {t("sortLabel")}
            </label>
            <SortSelect
              id={`${idPrefix}-sort`}
              state={state}
              onChange={onChange}
              relevanceLabel={relevanceLabel}
              className={selectClassName}
            />
          </div>
        </div>

        <ActiveFilterPills
          state={state}
          facets={facets}
          onChange={onChange}
          fallbackFocusId={summaryId}
          className="-mx-5 overflow-x-auto px-5 pb-1 [scrollbar-width:none] sm:-mx-8 sm:px-8 lg:mx-0 lg:flex-wrap lg:overflow-visible lg:px-0"
        />

        {children}
      </div>

      <dialog
        ref={dialogRef}
        aria-labelledby={`${idPrefix}-dialog-title`}
        onClose={() => openerRef.current?.focus()}
        onClick={(event) => {
          if (event.target === event.currentTarget) closeDialog();
        }}
        className="m-0 h-full max-h-none w-full max-w-none bg-[var(--byfpv-bg)] p-0 text-[var(--byfpv-text)] [color-scheme:dark] backdrop:bg-black/60 lg:hidden"
      >
        <div className="flex h-full flex-col">
          <div className="flex items-center justify-between border-b border-[var(--byfpv-border)] px-4 py-3">
            <h2 id={`${idPrefix}-dialog-title`} className="text-lg font-bold">
              {t("heading")}
            </h2>
            <button
              type="button"
              onClick={closeDialog}
              aria-label={t("closeFilters")}
              className="grid h-10 w-10 place-items-center rounded-lg border border-[var(--byfpv-border)] bg-[var(--byfpv-surface)]"
            >
              <span aria-hidden="true">✕</span>
            </button>
          </div>
          <div className="flex-1 overflow-y-auto px-4 py-3">
            <CatalogFilterPanel
              idPrefix={`${idPrefix}-dialog`}
              facets={facets}
              state={state}
              onChange={onChange}
              showHeading={false}
            />
          </div>
          <div className="flex gap-3 border-t border-[var(--byfpv-border)] bg-[var(--byfpv-surface)] px-4 py-3">
            <button
              type="button"
              onClick={() => onChange(clearFilters(state))}
              className="min-h-11 flex-1 rounded-lg border border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] text-sm font-semibold"
            >
              {t("clearAll")}
            </button>
            <button
              type="button"
              onClick={closeDialog}
              className="byfpv-accent-button min-h-11 flex-1 text-sm"
            >
              {t("showResults", { count: productCount })}
            </button>
          </div>
        </div>
      </dialog>
    </div>
  );
}
