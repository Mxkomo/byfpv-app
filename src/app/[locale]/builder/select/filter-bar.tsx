"use client";

import { useTranslations } from "next-intl";
import type { FilterBarValues } from "./filter-bar-state";

export type FilterBarChipOption = {
  value: string;
  label: string;
};

export type FilterBarChipFilter = {
  kind: "chip";
  key: string;
  label: string;
  options: FilterBarChipOption[];
};

export type FilterBarRangeFilter = {
  kind: "range";
  key: string;
  label: string;
  unit: string;
  minPlaceholder: string;
  maxPlaceholder: string;
};

export type FilterBarFilter = FilterBarChipFilter | FilterBarRangeFilter;

export function FilterBar({
  filters,
  values,
  resultCount,
  hasActiveFilters,
  onToggleChip,
  onRangeChange,
  onClear,
}: {
  filters: FilterBarFilter[];
  values: FilterBarValues;
  resultCount: number;
  hasActiveFilters: boolean;
  onToggleChip: (key: string, value: string) => void;
  onRangeChange: (key: string, bound: "min" | "max", value: string) => void;
  onClear: () => void;
}) {
  const t = useTranslations("Builder.filters");

  if (filters.length === 0) {
    return null;
  }

  return (
    <div className="flex flex-col gap-4 rounded-xl border border-[var(--byfpv-border)] bg-[var(--byfpv-surface)] p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm font-semibold text-[var(--byfpv-text)]">
          {t("heading")}
          <span className="ml-2 font-normal text-[var(--byfpv-muted)]">
            {t("resultCount", { count: resultCount })}
          </span>
        </p>
        {hasActiveFilters ? (
          <button
            type="button"
            onClick={onClear}
            className="text-xs font-semibold text-[var(--byfpv-accent-text)] underline-offset-4 hover:underline"
          >
            {t("clear")}
          </button>
        ) : null}
      </div>

      <div className="flex flex-col gap-4">
        {filters.map((filter) =>
          filter.kind === "chip" ? (
            <fieldset key={filter.key} className="flex flex-col gap-2">
              <legend className="text-xs font-semibold uppercase tracking-wide text-[var(--byfpv-muted)]">
                {filter.label}
              </legend>
              <div className="flex flex-wrap gap-2">
                {filter.options.map((option) => {
                  const selectedValues = values[filter.key];
                  const isSelected =
                    Array.isArray(selectedValues) &&
                    selectedValues.includes(option.value);

                  return (
                    <button
                      key={option.value}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => onToggleChip(filter.key, option.value)}
                      className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-[var(--byfpv-accent)] ${
                        isSelected
                          ? "border-[var(--byfpv-accent)] bg-[var(--byfpv-accent)] text-[var(--byfpv-bg)]"
                          : "border-[var(--byfpv-border)] text-[var(--byfpv-text)] hover:border-[var(--byfpv-accent)] hover:text-[var(--byfpv-accent-text)]"
                      }`}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
            </fieldset>
          ) : (
            <fieldset key={filter.key} className="flex flex-col gap-2">
              <legend className="text-xs font-semibold uppercase tracking-wide text-[var(--byfpv-muted)]">
                {filter.label}
              </legend>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  inputMode="numeric"
                  value={
                    !Array.isArray(values[filter.key])
                      ? ((
                          values[filter.key] as
                            { min: string; max: string } | undefined
                        )?.min ?? "")
                      : ""
                  }
                  onChange={(event) =>
                    onRangeChange(filter.key, "min", event.target.value)
                  }
                  placeholder={filter.minPlaceholder}
                  aria-label={t("rangeMinAriaLabel", { label: filter.label })}
                  className="min-h-10 w-24 rounded-md border border-[var(--byfpv-border)] bg-[var(--byfpv-bg)] px-2 text-sm text-[var(--byfpv-text)] outline-none focus:border-[var(--byfpv-accent)]"
                />
                <span
                  aria-hidden="true"
                  className="text-xs text-[var(--byfpv-muted)]"
                >
                  –
                </span>
                <input
                  type="number"
                  inputMode="numeric"
                  value={
                    !Array.isArray(values[filter.key])
                      ? ((
                          values[filter.key] as
                            { min: string; max: string } | undefined
                        )?.max ?? "")
                      : ""
                  }
                  onChange={(event) =>
                    onRangeChange(filter.key, "max", event.target.value)
                  }
                  placeholder={filter.maxPlaceholder}
                  aria-label={t("rangeMaxAriaLabel", { label: filter.label })}
                  className="min-h-10 w-24 rounded-md border border-[var(--byfpv-border)] bg-[var(--byfpv-bg)] px-2 text-sm text-[var(--byfpv-text)] outline-none focus:border-[var(--byfpv-accent)]"
                />
                <span className="text-xs text-[var(--byfpv-muted)]">
                  {filter.unit}
                </span>
              </div>
            </fieldset>
          ),
        )}
      </div>
    </div>
  );
}
