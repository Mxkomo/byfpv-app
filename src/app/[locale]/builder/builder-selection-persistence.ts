import type { BuilderSelectionIds } from "./builder-battery-selection";
import {
  parseBuilderSelectionPayload,
  resolveParsedBuilderSelectionPayload,
  serializeBuilderSelectionPayload,
} from "./builder-selection-payload";
import type { BuilderCatalogs } from "./load-builder-catalogs";

export const BYFPV_BUILDER_SELECTION_STORAGE_KEY =
  "byfpv.builder.selection.v1";

export type BuilderSelectionStorage = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};

export function serializeBuilderSelection(
  selection: BuilderSelectionIds,
): string | null {
  return serializeBuilderSelectionPayload(selection);
}

export function parsePersistedBuilderSelection(
  value: string | null,
  catalogs: Pick<BuilderCatalogs, "fcEscStacks" | "historicalFcEscStacks">,
): BuilderSelectionIds | null {
  const payload = parseBuilderSelectionPayload(value);

  return payload
    ? resolveParsedBuilderSelectionPayload({ payload, catalogs })
    : null;
}

export function readPersistedBuilderSelection(
  storage: BuilderSelectionStorage,
  catalogs: Pick<BuilderCatalogs, "fcEscStacks" | "historicalFcEscStacks">,
): BuilderSelectionIds | null {
  let value: string | null;

  try {
    value = storage.getItem(BYFPV_BUILDER_SELECTION_STORAGE_KEY);
  } catch {
    return null;
  }

  const selection = parsePersistedBuilderSelection(value, catalogs);

  if (value !== null && selection === null) {
    removePersistedBuilderSelection(storage);
  }

  return selection;
}

export function writePersistedBuilderSelection(
  storage: BuilderSelectionStorage,
  selection: BuilderSelectionIds,
): void {
  const serialized = serializeBuilderSelection(selection);

  try {
    if (serialized === null) {
      storage.removeItem(BYFPV_BUILDER_SELECTION_STORAGE_KEY);
      return;
    }

    storage.setItem(BYFPV_BUILDER_SELECTION_STORAGE_KEY, serialized);
  } catch {
    // Storage may be unavailable or quota-limited. The in-memory builder state
    // remains the source of truth for the current session.
  }
}

export function removePersistedBuilderSelection(
  storage: BuilderSelectionStorage,
): void {
  try {
    storage.removeItem(BYFPV_BUILDER_SELECTION_STORAGE_KEY);
  } catch {
    // Ignore storage failures so the builder can keep running in memory.
  }
}
