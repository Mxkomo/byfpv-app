import type { BuilderSelectionIds } from "./builder-battery-selection";
import {
  BUILDER_SELECTION_ID_KEYS,
  createEmptyBuilderSelectionIds,
  isBuilderSelectionEmpty,
} from "./builder-selection-state";

export const BYFPV_BUILDER_SELECTION_STORAGE_KEY =
  "byfpv.builder.selection.v1";

const BUILDER_SELECTION_STORAGE_VERSION = 1;

export type BuilderSelectionStorage = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};

type PersistedBuilderSelection = {
  version: 1;
  selection: BuilderSelectionIds;
};

const PERSISTED_BUILDER_SELECTION_ROOT_KEYS = [
  "version",
  "selection",
] as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function hasExactKeys(
  value: Record<string, unknown>,
  expectedKeys: readonly string[],
) {
  const actualKeys = Object.keys(value);

  return (
    actualKeys.length === expectedKeys.length &&
    expectedKeys.every((key) => Object.hasOwn(value, key))
  );
}

function parseSelectionObject(value: unknown): BuilderSelectionIds | null {
  if (!isRecord(value) || !hasExactKeys(value, BUILDER_SELECTION_ID_KEYS)) {
    return null;
  }

  const selection = createEmptyBuilderSelectionIds();

  for (const key of BUILDER_SELECTION_ID_KEYS) {
    const id = value[key];

    if (typeof id !== "string") {
      return null;
    }

    selection[key] = id;
  }

  return selection;
}

export function serializeBuilderSelection(
  selection: BuilderSelectionIds,
): string | null {
  if (isBuilderSelectionEmpty(selection)) {
    return null;
  }

  const payload: PersistedBuilderSelection = {
    version: BUILDER_SELECTION_STORAGE_VERSION,
    selection,
  };

  return JSON.stringify(payload);
}

export function parsePersistedBuilderSelection(
  value: string | null,
): BuilderSelectionIds | null {
  if (value === null) {
    return null;
  }

  try {
    const parsed: unknown = JSON.parse(value);

    if (
      !isRecord(parsed) ||
      !hasExactKeys(parsed, PERSISTED_BUILDER_SELECTION_ROOT_KEYS) ||
      parsed.version !== BUILDER_SELECTION_STORAGE_VERSION
    ) {
      return null;
    }

    return parseSelectionObject(parsed.selection);
  } catch {
    return null;
  }
}

export function readPersistedBuilderSelection(
  storage: BuilderSelectionStorage,
): BuilderSelectionIds | null {
  let value: string | null;

  try {
    value = storage.getItem(BYFPV_BUILDER_SELECTION_STORAGE_KEY);
  } catch {
    return null;
  }

  const selection = parsePersistedBuilderSelection(value);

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
