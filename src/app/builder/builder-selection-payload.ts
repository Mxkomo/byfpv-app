import type { BuilderSelectionIds } from "./builder-battery-selection";
import {
  BUILDER_SELECTION_ID_KEYS,
  createEmptyBuilderSelectionIds,
  isBuilderSelectionEmpty,
} from "./builder-selection-state";

export const BUILDER_SELECTION_PAYLOAD_VERSION = 1;

type BuilderSelectionPayload = {
  version: 1;
  selection: BuilderSelectionIds;
};

const BUILDER_SELECTION_PAYLOAD_ROOT_KEYS = [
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

export function serializeBuilderSelectionPayload(
  selection: BuilderSelectionIds,
): string | null {
  if (isBuilderSelectionEmpty(selection)) {
    return null;
  }

  const payload: BuilderSelectionPayload = {
    version: BUILDER_SELECTION_PAYLOAD_VERSION,
    selection,
  };

  return JSON.stringify(payload);
}

export function parseBuilderSelectionPayload(
  value: string | null,
): BuilderSelectionIds | null {
  if (value === null) {
    return null;
  }

  try {
    const parsed: unknown = JSON.parse(value);

    if (
      !isRecord(parsed) ||
      !hasExactKeys(parsed, BUILDER_SELECTION_PAYLOAD_ROOT_KEYS) ||
      parsed.version !== BUILDER_SELECTION_PAYLOAD_VERSION
    ) {
      return null;
    }

    return parseSelectionObject(parsed.selection);
  } catch {
    return null;
  }
}
