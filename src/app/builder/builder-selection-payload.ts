import type { BuilderSelectionIds } from "./builder-battery-selection";
import {
  BUILDER_SELECTION_ID_KEYS,
  createEmptyBuilderSelectionIds,
  isBuilderSelectionEmpty,
} from "./builder-selection-state";
import {
  migrateLegacyFcEscStackSelection,
  type LegacyBuilderSelectionIdsV1,
} from "./builder-legacy-fc-esc-stack-selection";
import { normalizeBuilderElectronicsSelection } from "./builder-fc-esc-stack-selection";
import type { BuilderCatalogs } from "./load-builder-catalogs";

export const BUILDER_SELECTION_PAYLOAD_VERSION = 2;

export type { LegacyBuilderSelectionIdsV1 } from "./builder-legacy-fc-esc-stack-selection";

export type ParsedBuilderSelectionPayload =
  | { version: 1; selection: LegacyBuilderSelectionIdsV1 }
  | { version: 2; selection: BuilderSelectionIds };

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

const LEGACY_BUILDER_SELECTION_ID_KEYS = [
  "frameId", "propellerId", "motorId", "batteryId", "escId",
  "flightControllerId", "radioReceiverId", "videoTransmitterId",
  "gpsModuleId", "buzzerId", "fpvCameraId", "videoAntennaId",
] as const satisfies readonly (keyof LegacyBuilderSelectionIdsV1)[];

function parseSelectionObject<T extends Record<string, string>>(
  value: unknown,
  expectedKeys: readonly string[],
): T | null {

  if (!isRecord(value) || !hasExactKeys(value, expectedKeys)) {
    return null;
  }

  const selection: Record<string, string> = {};

  for (const key of expectedKeys) {
    const id = value[key];

    if (typeof id !== "string") {
      return null;
    }

    selection[key] = id;
  }

  return selection as T;
}

export function serializeBuilderSelectionPayload(
  selection: BuilderSelectionIds,
): string | null {
  if (isBuilderSelectionEmpty(selection)) {
    return null;
  }

  const payload: ParsedBuilderSelectionPayload = {
    version: BUILDER_SELECTION_PAYLOAD_VERSION,
    selection: { ...createEmptyBuilderSelectionIds(), ...selection },
  };

  return JSON.stringify(payload);
}

export function parseBuilderSelectionPayload(
  value: string | null,
): ParsedBuilderSelectionPayload | null {
  if (value === null) {
    return null;
  }

  try {
    const parsed: unknown = JSON.parse(value);

    if (
      !isRecord(parsed) ||
      !hasExactKeys(parsed, BUILDER_SELECTION_PAYLOAD_ROOT_KEYS) ||
      (parsed.version !== 1 && parsed.version !== BUILDER_SELECTION_PAYLOAD_VERSION)
    ) {
      return null;
    }

    return parsed.version === 1
      ? (() => {
          const selection = parseSelectionObject<LegacyBuilderSelectionIdsV1>(
            parsed.selection,
            LEGACY_BUILDER_SELECTION_ID_KEYS,
          );
          return selection ? { version: 1 as const, selection } : null;
        })()
      : (() => {
          const selection = parseSelectionObject<BuilderSelectionIds>(
            parsed.selection,
            BUILDER_SELECTION_ID_KEYS,
          );
          return selection ? { version: 2 as const, selection } : null;
        })();
  } catch {
    return null;
  }
}

export function resolveParsedBuilderSelectionPayload({
  payload,
  catalogs,
}: {
  payload: ParsedBuilderSelectionPayload;
  catalogs: Pick<BuilderCatalogs, "fcEscStacks" | "historicalFcEscStacks">;
}): BuilderSelectionIds {
  if (payload.version === 1) {
    const knownBundleIds = new Set([
      ...catalogs.fcEscStacks.map((stack) => stack.id),
      ...catalogs.historicalFcEscStacks.map((stack) => stack.id),
    ]);
    return migrateLegacyFcEscStackSelection(payload.selection, knownBundleIds);
  }

  return normalizeBuilderElectronicsSelection(payload.selection);
}
