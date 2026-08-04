import type { CompatibilityMissingField } from "./compatibility-verdict";

export function findMissingCompatibilityFields(
  entries: readonly Readonly<{
    component: string;
    field: string;
    value: unknown;
  }>[],
): CompatibilityMissingField[] {
  return entries
    .filter((entry) => entry.value === null || entry.value === undefined)
    .map((entry) => ({ component: entry.component, field: entry.field }));
}
