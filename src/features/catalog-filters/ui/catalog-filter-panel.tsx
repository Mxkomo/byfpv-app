"use client";

import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import {
  clearFilters,
  hasActiveFilters,
  setRangeValue,
  setToggleValue,
  toggleChoiceValue,
  type CatalogFilterState,
  type FacetView,
} from "../catalog-filter-engine";
import type { FilterHistoryMode } from "./use-catalog-filter-url-state";
import { useDebouncedDraft } from "./use-debounced-draft";

export type FilterChange = (next: CatalogFilterState, mode?: FilterHistoryMode) => void;

/** Unité d'une plage, pour un libellé ("€", "KV", "mAh"). */
export function useRangeUnitLabel() {
  const locale = useLocale();
  return (unit: string) =>
    unit === "currency"
      ? (new Intl.NumberFormat(locale, { style: "currency", currency: "EUR" })
          .formatToParts(0)
          .find((part) => part.type === "currency")?.value ?? "€")
      : unit;
}

function SearchField({ id, state, onChange }: { id: string; state: CatalogFilterState; onChange: FilterChange }) {
  const t = useTranslations("CatalogFilters");
  const { draft, change, flush } = useDebouncedDraft(
    state.query,
    (query) => onChange({ ...state, query: query.trim() }, "replace"),
    250,
  );

  return (
    <div className="relative">
      <label htmlFor={id} className="sr-only">
        {t("searchLabel")}
      </label>
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        width="16"
        height="16"
        fill="none"
        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--byfpv-muted)]"
      >
        <circle cx="11" cy="11" r="7" stroke="currentColor" strokeWidth="2" />
        <path d="M20 20l-3.5-3.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </svg>
      <input
        id={id}
        type="search"
        maxLength={100}
        autoComplete="off"
        value={draft}
        placeholder={t("searchPlaceholder")}
        onChange={(event) => change(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") flush();
        }}
        onBlur={flush}
        className="min-h-11 w-full rounded-lg border border-[var(--byfpv-border)] bg-[var(--byfpv-surface)] py-2 pl-9 pr-3 text-sm text-[var(--byfpv-text)] outline-none focus:border-[var(--byfpv-accent)]"
      />
    </div>
  );
}

function RangeBound({
  id,
  label,
  ariaLabel,
  value,
  placeholder,
  step,
  onCommit,
}: {
  id: string;
  label: string;
  ariaLabel: string;
  value: number | null;
  placeholder: number;
  step: number;
  onCommit: (value: number | null) => void;
}) {
  const { draft, change, flush } = useDebouncedDraft(
    value === null ? "" : String(value),
    (next) => {
      const parsed = next.trim() === "" ? null : Number(next.replace(",", "."));
      onCommit(parsed === null || Number.isFinite(parsed) ? parsed : null);
    },
    500,
  );

  return (
    <label htmlFor={id} className="flex min-w-0 flex-1 flex-col gap-1 text-xs text-[var(--byfpv-muted)]">
      {label}
      <input
        id={id}
        type="number"
        inputMode="decimal"
        step={step}
        min={0}
        value={draft}
        placeholder={String(placeholder)}
        aria-label={ariaLabel}
        onChange={(event) => change(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") flush();
        }}
        onBlur={flush}
        className="min-h-10 w-full rounded-md border border-[var(--byfpv-border)] bg-[var(--byfpv-surface)] px-2 text-sm text-[var(--byfpv-text)] outline-none focus:border-[var(--byfpv-accent)]"
      />
    </label>
  );
}

function Facet({
  facet,
  idPrefix,
  state,
  onChange,
}: {
  facet: FacetView;
  idPrefix: string;
  state: CatalogFilterState;
  onChange: FilterChange;
}) {
  const t = useTranslations("CatalogFilters");
  const unitLabel = useRangeUnitLabel();
  const [showAll, setShowAll] = useState(false);
  // Ouvert au départ s'il est actif ou ouvert par défaut ; ensuite c'est
  // l'utilisateur qui décide (décocher la dernière valeur ne referme pas).
  const [isOpen, setIsOpen] = useState(facet.activeCount > 0 || !("collapsedByDefault" in facet && facet.collapsedByDefault));
  const label = t(`labels.${facet.labelKey}`);
  const id = `${idPrefix}-${facet.key}`;

  if (facet.kind === "toggle") {
    return (
      <div className="border-t border-[var(--byfpv-border)] py-3">
        <label htmlFor={id} className="flex cursor-pointer items-center justify-between gap-3">
          <span className="min-w-0">
            <span className="block text-sm font-semibold text-[var(--byfpv-text)]">{label}</span>
            {facet.hintKey ? (
              <span className="block text-xs text-[var(--byfpv-muted)]">{t(`labels.${facet.hintKey}`)}</span>
            ) : null}
          </span>
          <span className="flex items-center gap-2">
            <span className="text-xs tabular-nums text-[var(--byfpv-muted)]" aria-hidden="true">
              {facet.count}
            </span>
            <input
              id={id}
              type="checkbox"
              role="switch"
              checked={facet.isChecked}
              aria-describedby={`${id}-count`}
              onChange={(event) => onChange(setToggleValue(state, facet.key, event.target.checked))}
              className="h-5 w-5 accent-[var(--byfpv-accent)]"
            />
            <span id={`${id}-count`} className="sr-only">
              {t("optionCount", { count: facet.count })}
            </span>
          </span>
        </label>
      </div>
    );
  }

  return (
    <details
      className="group border-t border-[var(--byfpv-border)]"
      open={isOpen}
      onToggle={(event) => setIsOpen(event.currentTarget.open)}
    >
      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 py-3 text-sm font-semibold text-[var(--byfpv-text)] [&::-webkit-details-marker]:hidden">
        <span>
          {label}
          {facet.activeCount > 0 ? (
            <span className="ml-2 rounded-full bg-[var(--byfpv-accent)] px-1.5 py-0.5 text-[11px] font-bold text-[var(--byfpv-bg)]">
              <span aria-hidden="true">{facet.activeCount}</span>
              <span className="sr-only">{t("activeFiltersCount", { count: facet.activeCount })}</span>
            </span>
          ) : null}
        </span>
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          width="16"
          height="16"
          fill="none"
          className="shrink-0 text-[var(--byfpv-muted)] transition-transform group-open:rotate-180"
        >
          <path d="M6 9l6 6 6-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </summary>

      {facet.kind === "choice" ? (
        <fieldset className="pb-3">
          <legend className="sr-only">{label}</legend>
          <ul className="flex flex-col">
            {facet.options
              .filter(
                (option, index) =>
                  showAll || facet.maxVisibleOptions === null || index < facet.maxVisibleOptions || option.isSelected,
              )
              .map((option) => {
                const optionId = `${id}-${option.value}`;
                const isEmpty = option.count === 0 && !option.isSelected;
                return (
                  <li key={option.value}>
                    <label
                      htmlFor={optionId}
                      className={`flex min-h-9 cursor-pointer items-center gap-2.5 rounded-md px-1 text-sm hover:bg-[var(--byfpv-surface)] ${
                        isEmpty ? "text-[var(--byfpv-muted)] opacity-60" : "text-[var(--byfpv-text)]"
                      }`}
                    >
                      <input
                        id={optionId}
                        type="checkbox"
                        checked={option.isSelected}
                        disabled={isEmpty}
                        onChange={() => onChange(toggleChoiceValue(state, facet.key, option.value))}
                        className="h-4 w-4 shrink-0 accent-[var(--byfpv-accent)]"
                      />
                      <span className="min-w-0 flex-1 break-words">{option.label}</span>
                      <span className="text-xs tabular-nums text-[var(--byfpv-muted)]" aria-hidden="true">
                        {option.count}
                      </span>
                      <span className="sr-only">({t("optionCount", { count: option.count })})</span>
                    </label>
                  </li>
                );
              })}
          </ul>
          {facet.maxVisibleOptions !== null && facet.options.length > facet.maxVisibleOptions ? (
            <button
              type="button"
              aria-expanded={showAll}
              onClick={() => setShowAll((current) => !current)}
              className="ml-7 mt-1 text-xs font-semibold text-[var(--byfpv-accent-text)] underline-offset-4 hover:underline"
            >
              {showAll ? t("showLess") : t("showMore", { count: facet.options.length - facet.maxVisibleOptions })}
            </button>
          ) : null}
        </fieldset>
      ) : (
        <fieldset className="pb-3">
          <legend className="sr-only">{label}</legend>
          <div className="flex items-end gap-2">
            <RangeBound
              id={`${id}-min`}
              label={`${t("rangeMin")} (${unitLabel(facet.unit)})`}
              ariaLabel={t("rangeMinAriaLabel", { label, unit: unitLabel(facet.unit) })}
              value={facet.value?.min ?? null}
              placeholder={facet.bounds.min}
              step={facet.step}
              onCommit={(min) => onChange(setRangeValue(state, facet.key, { min, max: facet.value?.max ?? null }), "replace")}
            />
            <span aria-hidden="true" className="pb-2.5 text-[var(--byfpv-muted)]">
              –
            </span>
            <RangeBound
              id={`${id}-max`}
              label={`${t("rangeMax")} (${unitLabel(facet.unit)})`}
              ariaLabel={t("rangeMaxAriaLabel", { label, unit: unitLabel(facet.unit) })}
              value={facet.value?.max ?? null}
              placeholder={facet.bounds.max}
              step={facet.step}
              onCommit={(max) => onChange(setRangeValue(state, facet.key, { min: facet.value?.min ?? null, max }), "replace")}
            />
          </div>
        </fieldset>
      )}
    </details>
  );
}

/** Panneau de filtres : recherche puis un bloc par filtre. Le même panneau
 * sert dans la colonne (ordinateur) et dans le dialogue (mobile). */
export function CatalogFilterPanel({
  idPrefix,
  facets,
  state,
  onChange,
  showHeading = true,
}: {
  idPrefix: string;
  facets: readonly FacetView[];
  state: CatalogFilterState;
  onChange: FilterChange;
  showHeading?: boolean;
}) {
  const t = useTranslations("CatalogFilters");

  return (
    <div className="flex flex-col gap-3">
      {showHeading ? (
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-base font-bold text-[var(--byfpv-text)]">{t("heading")}</h2>
          <button
            type="button"
            disabled={!hasActiveFilters(state)}
            onClick={() => onChange(clearFilters(state))}
            className="text-xs font-semibold text-[var(--byfpv-accent-text)] underline-offset-4 hover:underline disabled:cursor-default disabled:text-[var(--byfpv-muted)] disabled:no-underline disabled:opacity-60"
          >
            {t("clearAll")}
          </button>
        </div>
      ) : null}
      <SearchField id={`${idPrefix}-search`} state={state} onChange={onChange} />
      <div>
        {facets.map((facet) => (
          <Facet key={facet.key} facet={facet} idPrefix={idPrefix} state={state} onChange={onChange} />
        ))}
      </div>
    </div>
  );
}
