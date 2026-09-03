import type { FilterBarFilter } from "./filter-bar";
import type { FilterBarValues } from "./filter-bar-state";

export const UNKNOWN_FACET_VALUE = "unknown";

export type ChipFieldDefinition<T> = {
  kind: "chip";
  key: string;
  labelKey: string;
  /** Every raw value the item carries for this facet. Empty array = "non renseigné". */
  getValues: (item: T) => string[];
  formatValueLabel?: (value: string) => string;
  sortValues?: (a: string, b: string) => number;
};

export type RangeFieldDefinition<T> = {
  kind: "range";
  key: string;
  labelKey: string;
  unit: string;
  getValue: (item: T) => number | null;
};

export type FieldDefinition<T> =
  ChipFieldDefinition<T> | RangeFieldDefinition<T>;

function defaultSort(a: string, b: string) {
  return a.localeCompare(b, "fr-FR");
}

/**
 * Derives the chip options / range bounds actually present in `items`, so a
 * filter only ever offers values that exist in the catalog right now — and
 * is omitted entirely when fewer than 2 distinct values are available (null
 * for every item, or a single value with nothing to discriminate against).
 */
export function buildFilterBarFilters<T>(
  definitions: FieldDefinition<T>[],
  items: T[],
  translateLabel: (labelKey: string) => string = (labelKey) => labelKey,
  unknownValueLabel = "Non renseigné",
): FilterBarFilter[] {
  const filters: FilterBarFilter[] = [];

  for (const definition of definitions) {
    if (definition.kind === "chip") {
      const distinctValues = new Set<string>();
      let hasUnknown = false;

      for (const item of items) {
        const values = definition.getValues(item);

        if (values.length === 0) {
          hasUnknown = true;
          continue;
        }

        for (const value of values) {
          distinctValues.add(value);
        }
      }

      if (distinctValues.size < 2) {
        continue;
      }

      const options = Array.from(distinctValues)
        .sort(definition.sortValues ?? defaultSort)
        .map((value) => ({
          value,
          label: definition.formatValueLabel
            ? definition.formatValueLabel(value)
            : value,
        }));

      if (hasUnknown) {
        options.push({
          value: UNKNOWN_FACET_VALUE,
          label: unknownValueLabel,
        });
      }

      filters.push({
        kind: "chip",
        key: definition.key,
        label: translateLabel(definition.labelKey),
        options,
      });

      continue;
    }

    const numericValues = items
      .map((item) => definition.getValue(item))
      .filter((value): value is number => value !== null);

    if (numericValues.length === 0) {
      continue;
    }

    filters.push({
      kind: "range",
      key: definition.key,
      label: translateLabel(definition.labelKey),
      unit: definition.unit,
      minPlaceholder: String(Math.min(...numericValues)),
      maxPlaceholder: String(Math.max(...numericValues)),
    });
  }

  return filters;
}

export function itemMatchesFilters<T>(
  item: T,
  definitions: FieldDefinition<T>[],
  values: FilterBarValues,
): boolean {
  return definitions.every((definition) => {
    const value = values[definition.key];

    if (!value) {
      return true;
    }

    if (definition.kind === "chip") {
      const selected = value as string[];

      if (selected.length === 0) {
        return true;
      }

      const itemValues = definition.getValues(item);
      const effectiveValues =
        itemValues.length === 0 ? [UNKNOWN_FACET_VALUE] : itemValues;

      return effectiveValues.some((entry) => selected.includes(entry));
    }

    const range = value as { min: string; max: string };
    const numericValue = definition.getValue(item);

    if (numericValue === null) {
      return false;
    }

    const min = range.min.trim() === "" ? null : Number(range.min);
    const max = range.max.trim() === "" ? null : Number(range.max);

    if (min !== null && Number.isFinite(min) && numericValue < min) {
      return false;
    }

    if (max !== null && Number.isFinite(max) && numericValue > max) {
      return false;
    }

    return true;
  });
}
