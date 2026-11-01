/**
 * A list specification (e.g. a digital VTX system's mount_patterns_mm) typed
 * in one text input: values separated by « ; », a new line, or a comma
 * followed by a space — a bare comma stays inside a value, so a French
 * decimal (« 25,5x25,5 ») is not split. Shown back joined with « , ».
 */
const LIST_SEPARATOR = /\s*(?:;|\n|,\s)\s*/;

export function parseListFieldText(text: string): string[] | null {
  const values = text
    .split(LIST_SEPARATOR)
    .map((value) => value.trim())
    .filter((value) => value.length > 0);
  return values.length > 0 ? values : null;
}

export function formatListFieldValue(value: unknown): string {
  if (value === null || value === undefined) return "";
  return Array.isArray(value) ? value.map(String).join(", ") : String(value);
}
