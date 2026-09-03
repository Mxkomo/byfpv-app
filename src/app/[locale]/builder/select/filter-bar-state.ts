export type FilterBarRangeValue = { min: string; max: string };

export type FilterBarValues = Record<string, string[] | FilterBarRangeValue>;

export type FilterFieldKind = "chip" | "range";

export function toggleChipValue(
  values: FilterBarValues,
  key: string,
  value: string,
): FilterBarValues {
  const current = Array.isArray(values[key]) ? (values[key] as string[]) : [];
  const next = current.includes(value)
    ? current.filter((entry) => entry !== value)
    : [...current, value];
  const nextValues = { ...values };

  if (next.length === 0) {
    delete nextValues[key];
  } else {
    nextValues[key] = next;
  }

  return nextValues;
}

export function setRangeValue(
  values: FilterBarValues,
  key: string,
  bound: "min" | "max",
  rawValue: string,
): FilterBarValues {
  const current: FilterBarRangeValue = !Array.isArray(values[key])
    ? ((values[key] as FilterBarRangeValue | undefined) ?? { min: "", max: "" })
    : { min: "", max: "" };
  const next: FilterBarRangeValue = { ...current, [bound]: rawValue };
  const nextValues = { ...values };

  if (next.min.trim() === "" && next.max.trim() === "") {
    delete nextValues[key];
  } else {
    nextValues[key] = next;
  }

  return nextValues;
}

export function clearFilterValues(): FilterBarValues {
  return {};
}

export function hasActiveFilterValues(values: FilterBarValues): boolean {
  return Object.keys(values).length > 0;
}

export function parseFilterValuesFromSearchParams(
  searchParams: URLSearchParams,
  fields: { key: string; kind: FilterFieldKind }[],
): FilterBarValues {
  const values: FilterBarValues = {};

  for (const field of fields) {
    if (field.kind === "chip") {
      const raw = searchParams.get(field.key);
      const parsed = raw
        ? raw
            .split(",")
            .map((entry) => entry.trim())
            .filter(Boolean)
        : [];

      if (parsed.length > 0) {
        values[field.key] = parsed;
      }

      continue;
    }

    const min = searchParams.get(`${field.key}_min`)?.trim() ?? "";
    const max = searchParams.get(`${field.key}_max`)?.trim() ?? "";

    if (min !== "" || max !== "") {
      values[field.key] = { min, max };
    }
  }

  return values;
}

export function serializeFilterValuesToSearchParams(
  values: FilterBarValues,
): URLSearchParams {
  const params = new URLSearchParams();

  for (const [key, value] of Object.entries(values)) {
    if (Array.isArray(value)) {
      if (value.length > 0) {
        params.set(key, value.join(","));
      }

      continue;
    }

    if (value.min.trim() !== "") {
      params.set(`${key}_min`, value.min.trim());
    }

    if (value.max.trim() !== "") {
      params.set(`${key}_max`, value.max.trim());
    }
  }

  return params;
}

export function writeFilterValuesToUrl(values: FilterBarValues) {
  if (typeof window === "undefined") {
    return;
  }

  const query = serializeFilterValuesToSearchParams(values).toString();
  const nextUrl = `${window.location.pathname}${query ? `?${query}` : ""}`;

  window.history.replaceState(null, "", nextUrl);
}
