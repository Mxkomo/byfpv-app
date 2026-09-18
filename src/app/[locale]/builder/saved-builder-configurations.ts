import type { BuilderSelectionIds } from "./builder-battery-selection";
import {
  parseBuilderSelectionPayload,
  resolveParsedBuilderSelectionPayload,
} from "./builder-selection-payload";
import {
  sanitizeHistoricalBuilderSelectionIds,
} from "./builder-selection-sanitizer";
import {
  areBuilderSelectionIdsEqual,
  createEmptyBuilderSelectionIds,
  isBuilderSelectionEmpty,
} from "./builder-selection-state";
import type { BuilderSelectionStorage } from "./builder-selection-persistence";
import type { BuilderCatalogs } from "./load-builder-catalogs";
import { normalizeBuilderElectronicsSelection } from "./builder-fc-esc-stack-selection";

export const BYFPV_SAVED_BUILDS_STORAGE_KEY =
  "byfpv.builder.saved-builds.v1";

export const MAX_SAVED_BUILDER_CONFIGURATIONS = 30;
const MAX_SAVED_BUILD_ID_LENGTH = 100;
const MAX_SAVED_BUILD_NAME_LENGTH = 80;
const SAVED_BUILDS_STORAGE_VERSION = 1;

const SAVED_BUILDS_ROOT_KEYS = ["version", "builds"] as const;
const SAVED_BUILD_KEYS = [
  "id",
  "name",
  "createdAt",
  "updatedAt",
  "selection",
] as const;

export type SavedBuilderConfiguration = {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  selection: BuilderSelectionIds;
};

export type SavedBuilderConfigurationResolution = {
  build: SavedBuilderConfiguration;
  sanitizedSelection: BuilderSelectionIds;
  isPartiallySanitized: boolean;
  isUnavailable: boolean;
  withdrawnStack: {
    bundleId: string;
    bundleSlug: string;
    bundleModel: string;
  } | null;
};

export type SavedBuilderConfigurationErrorCode =
  | "invalid"
  | "sourceNotFound"
  | "limitReached";

export type AddSavedBuilderConfigurationResult =
  | { ok: true; builds: SavedBuilderConfiguration[] }
  | { ok: false; error: SavedBuilderConfigurationErrorCode };

export type SavedBuilderConfigurationNameErrorCode = "required" | "tooLong";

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

function isValidIsoDate(value: string) {
  const timestamp = Date.parse(value);

  return Number.isFinite(timestamp) && new Date(timestamp).toISOString() === value;
}

function isValidSavedBuildId(id: string) {
  return id.trim() !== "" && id.length <= MAX_SAVED_BUILD_ID_LENGTH;
}

function normalizeBuildName(name: string) {
  const trimmedName = name.trim();

  return trimmedName.length >= 1 && trimmedName.length <= MAX_SAVED_BUILD_NAME_LENGTH
    ? trimmedName
    : null;
}

export function getSavedBuilderConfigurationNameValidationError(
  name: string,
): SavedBuilderConfigurationNameErrorCode | null {
  const trimmedName = name.trim();

  if (trimmedName.length === 0) {
    return "required";
  }

  if (trimmedName.length > MAX_SAVED_BUILD_NAME_LENGTH) {
    return "tooLong";
  }

  return null;
}

export function validateSavedBuilderConfigurationName(name: string) {
  return normalizeBuildName(name) !== null;
}

export function isSavedBuilderConfigurationsLimitReached(
  builds: SavedBuilderConfiguration[],
) {
  return builds.length >= MAX_SAVED_BUILDER_CONFIGURATIONS;
}

function parseSelection(
  value: unknown,
  catalogs?: Pick<BuilderCatalogs, "fcEscStacks" | "historicalFcEscStacks">,
): BuilderSelectionIds | null {
  try {
    const isV2Selection =
      isRecord(value) && Object.hasOwn(value, "fcEscStackId");
    const payload = parseBuilderSelectionPayload(
      JSON.stringify({
        version: isV2Selection ? 2 : 1,
        selection: value,
      }),
    );
    if (!payload) return null;
    if (payload.version === 2) {
      return normalizeBuilderElectronicsSelection(payload.selection);
    }
    return catalogs
      ? resolveParsedBuilderSelectionPayload({ payload, catalogs })
      : null;
  } catch {
    return null;
  }
}

function validateSavedBuilderConfiguration(
  value: unknown,
  catalogs?: Pick<BuilderCatalogs, "fcEscStacks" | "historicalFcEscStacks">,
): SavedBuilderConfiguration | null {
  if (!isRecord(value) || !hasExactKeys(value, SAVED_BUILD_KEYS)) {
    return null;
  }

  const { id, name, createdAt, updatedAt, selection } = value;

  if (
    typeof id !== "string" ||
    !isValidSavedBuildId(id) ||
    typeof name !== "string" ||
    typeof createdAt !== "string" ||
    typeof updatedAt !== "string" ||
    !isValidIsoDate(createdAt) ||
    !isValidIsoDate(updatedAt) ||
    Date.parse(updatedAt) < Date.parse(createdAt)
  ) {
    return null;
  }

  const normalizedName = normalizeBuildName(name);
  const parsedSelection = parseSelection(selection, catalogs);

  if (!normalizedName || !parsedSelection) {
    return null;
  }

  return {
    id,
    name: normalizedName,
    createdAt,
    updatedAt,
    selection: { ...parsedSelection },
  };
}

function validateSavedBuilderConfigurationList(
  builds: unknown[],
  catalogs?: Pick<BuilderCatalogs, "fcEscStacks" | "historicalFcEscStacks">,
): SavedBuilderConfiguration[] | null {
  if (builds.length > MAX_SAVED_BUILDER_CONFIGURATIONS) {
    return null;
  }

  const seenIds = new Set<string>();
  const validatedBuilds: SavedBuilderConfiguration[] = [];

  for (const item of builds) {
    const build = validateSavedBuilderConfiguration(item, catalogs);

    if (!build || seenIds.has(build.id)) {
      return null;
    }

    seenIds.add(build.id);
    validatedBuilds.push(build);
  }

  return validatedBuilds;
}

export function parseSavedBuilderConfigurations(
  value: string | null,
  catalogs: Pick<BuilderCatalogs, "fcEscStacks" | "historicalFcEscStacks">,
): SavedBuilderConfiguration[] | null {
  if (value === null) {
    return [];
  }

  try {
    const parsed: unknown = JSON.parse(value);

    if (
      !isRecord(parsed) ||
      !hasExactKeys(parsed, SAVED_BUILDS_ROOT_KEYS) ||
      parsed.version !== SAVED_BUILDS_STORAGE_VERSION ||
      !Array.isArray(parsed.builds)
    ) {
      return null;
    }

    const builds = validateSavedBuilderConfigurationList(parsed.builds, catalogs);

    return builds ? sortSavedBuilderConfigurations(builds) : null;
  } catch {
    return null;
  }
}

export function serializeSavedBuilderConfigurations(
  builds: SavedBuilderConfiguration[],
): string | null {
  if (builds.length === 0) {
    return null;
  }

  const validatedBuilds = validateSavedBuilderConfigurationList(builds);

  if (!validatedBuilds) {
    return null;
  }

  return JSON.stringify({
    version: SAVED_BUILDS_STORAGE_VERSION,
    builds: sortSavedBuilderConfigurations(validatedBuilds),
  });
}

export function readSavedBuilderConfigurations(
  storage: BuilderSelectionStorage,
  catalogs: Pick<BuilderCatalogs, "fcEscStacks" | "historicalFcEscStacks">,
): SavedBuilderConfiguration[] {
  let value: string | null;

  try {
    value = storage.getItem(BYFPV_SAVED_BUILDS_STORAGE_KEY);
  } catch {
    return [];
  }

  const parsed = parseSavedBuilderConfigurations(value, catalogs);

  if (parsed === null) {
    removeSavedBuilderConfigurations(storage);
    return [];
  }

  return parsed;
}

export function writeSavedBuilderConfigurations(
  storage: BuilderSelectionStorage,
  builds: SavedBuilderConfiguration[],
) {
  try {
    if (builds.length === 0) {
      storage.removeItem(BYFPV_SAVED_BUILDS_STORAGE_KEY);
      return;
    }

    const serialized = serializeSavedBuilderConfigurations(builds);

    if (serialized === null) {
      return;
    }

    storage.setItem(BYFPV_SAVED_BUILDS_STORAGE_KEY, serialized);
  } catch {
    // Keep the in-memory library usable even when storage is unavailable.
  }
}

export function removeSavedBuilderConfigurations(storage: BuilderSelectionStorage) {
  try {
    storage.removeItem(BYFPV_SAVED_BUILDS_STORAGE_KEY);
  } catch {
    // Ignore storage failures.
  }
}

// Saved builds live in a single, browser-wide localStorage key with no
// concept of "owner" — nothing here is scoped per signed-in user, unlike
// user_saved_builds in the cloud. This marker exists purely to detect when
// the *next* signed-in account differs from whoever's builds are currently
// cached locally, so that stale builds from a previously-used account on
// a shared/borrowed browser never get treated as the new account's own
// (see incident: they were being silently re-uploaded to user_saved_builds
// under the new account's user_id by useSyncBuildsToCloud).
export const BYFPV_SAVED_BUILDS_OWNER_STORAGE_KEY =
  "byfpv.builder.saved-builds-owner.v1";

export function readSavedBuilderConfigurationsOwner(
  storage: BuilderSelectionStorage,
): string | null {
  try {
    return storage.getItem(BYFPV_SAVED_BUILDS_OWNER_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function writeSavedBuilderConfigurationsOwner(
  storage: BuilderSelectionStorage,
  userId: string,
): void {
  try {
    storage.setItem(BYFPV_SAVED_BUILDS_OWNER_STORAGE_KEY, userId);
  } catch {
    // Ignore storage failures.
  }
}

/** Call once a signed-in user's id is known (on mount and again on every
 * SIGNED_IN event — see saved-builder-configurations-provider.tsx and
 * use-sync-builds-to-cloud.ts, which both call this so the reset holds
 * regardless of which of those two effects runs first). If the locally
 * cached builds were last synced for a *different* account, they're
 * discarded (both from storage and from the returned list) instead of
 * being merged into / uploaded under the newly signed-in account. A build
 * cache with no owner yet (never synced) is left alone — that's the
 * legitimate anonymous-browsing-then-sign-up migration path. */
export function resolveSavedBuilderConfigurationsForUser({
  storage,
  currentUserId,
  catalogs,
}: {
  storage: BuilderSelectionStorage;
  currentUserId: string;
  catalogs: Pick<BuilderCatalogs, "fcEscStacks" | "historicalFcEscStacks">;
}): { builds: SavedBuilderConfiguration[]; wasReset: boolean } {
  const previousOwner = readSavedBuilderConfigurationsOwner(storage);
  const wasReset = previousOwner !== null && previousOwner !== currentUserId;

  if (wasReset) {
    removeSavedBuilderConfigurations(storage);
  }

  writeSavedBuilderConfigurationsOwner(storage, currentUserId);

  return {
    builds: wasReset ? [] : readSavedBuilderConfigurations(storage, catalogs),
    wasReset,
  };
}

export function sortSavedBuilderConfigurations(
  builds: SavedBuilderConfiguration[],
) {
  return [...builds].sort(
    (first, second) =>
      Date.parse(second.updatedAt) - Date.parse(first.updatedAt),
  );
}

export function findSavedBuilderConfigurationById(
  builds: SavedBuilderConfiguration[],
  id: string,
) {
  return builds.find((build) => build.id === id);
}

export function addSavedBuilderConfiguration({
  builds,
  name,
  selection,
  generateId,
  now,
}: {
  builds: SavedBuilderConfiguration[];
  name: string;
  selection: BuilderSelectionIds;
  generateId: () => string;
  now: () => string;
}): AddSavedBuilderConfigurationResult {
  const normalizedName = normalizeBuildName(name);
  const generatedId = generateId();
  const timestamp = now();
  const currentBuilds = validateSavedBuilderConfigurationList(builds);

  if (
    !normalizedName ||
    !currentBuilds ||
    !isValidSavedBuildId(generatedId) ||
    !isValidIsoDate(timestamp) ||
    isBuilderSelectionEmpty(selection) ||
    currentBuilds.length >= MAX_SAVED_BUILDER_CONFIGURATIONS ||
    currentBuilds.some((build) => build.id === generatedId)
  ) {
    return { ok: false, error: "invalid" };
  }

  const nextBuild: SavedBuilderConfiguration = {
    id: generatedId,
    name: normalizedName,
    createdAt: timestamp,
    updatedAt: timestamp,
    selection: { ...selection },
  };
  const validatedBuild = validateSavedBuilderConfiguration(nextBuild);

  if (!validatedBuild) {
    return { ok: false, error: "invalid" };
  }

  return {
    ok: true,
    builds: sortSavedBuilderConfigurations([validatedBuild, ...currentBuilds]),
  };
}

function findAvailableDuplicateName(
  builds: SavedBuilderConfiguration[],
  sourceName: string,
) {
  const existingNames = new Set(builds.map((build) => build.name));
  const maxAttempts = builds.length + 1;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const suffix = attempt === 1 ? " (copie)" : ` (copie ${attempt})`;
    const maxBaseLength = Math.max(
      0,
      MAX_SAVED_BUILD_NAME_LENGTH - suffix.length,
    );
    const truncatedBase =
      sourceName.length > maxBaseLength
        ? sourceName.slice(0, maxBaseLength).trimEnd()
        : sourceName;
    const candidate = `${truncatedBase}${suffix}`;

    if (!existingNames.has(candidate)) {
      return candidate;
    }
  }

  return sourceName;
}

export function duplicateSavedBuilderConfiguration({
  builds,
  id,
  generateId,
  now,
}: {
  builds: SavedBuilderConfiguration[];
  id: string;
  generateId: () => string;
  now: () => string;
}): AddSavedBuilderConfigurationResult {
  const currentBuilds = validateSavedBuilderConfigurationList(builds);
  const sourceBuild = currentBuilds?.find((build) => build.id === id);

  if (!currentBuilds || !sourceBuild) {
    return { ok: false, error: "sourceNotFound" };
  }

  if (isSavedBuilderConfigurationsLimitReached(currentBuilds)) {
    return {
      ok: false,
      error: "limitReached",
    };
  }

  const generatedId = generateId();
  const timestamp = now();

  if (
    !isValidSavedBuildId(generatedId) ||
    !isValidIsoDate(timestamp) ||
    currentBuilds.some((build) => build.id === generatedId)
  ) {
    return { ok: false, error: "invalid" };
  }

  const nextBuild: SavedBuilderConfiguration = {
    id: generatedId,
    name: findAvailableDuplicateName(currentBuilds, sourceBuild.name),
    createdAt: timestamp,
    updatedAt: timestamp,
    selection: { ...sourceBuild.selection },
  };
  const validatedBuild = validateSavedBuilderConfiguration(nextBuild);

  if (!validatedBuild) {
    return { ok: false, error: "invalid" };
  }

  return {
    ok: true,
    builds: sortSavedBuilderConfigurations([validatedBuild, ...currentBuilds]),
  };
}

export function renameSavedBuilderConfiguration({
  builds,
  id,
  name,
  now,
}: {
  builds: SavedBuilderConfiguration[];
  id: string;
  name: string;
  now: () => string;
}) {
  const normalizedName = normalizeBuildName(name);
  const currentBuilds = validateSavedBuilderConfigurationList(builds);
  const targetBuild = currentBuilds?.find((build) => build.id === id);

  if (!normalizedName || !currentBuilds || !targetBuild) {
    return builds;
  }

  const timestamp = now();

  if (
    !isValidIsoDate(timestamp) ||
    Date.parse(timestamp) < Date.parse(targetBuild.createdAt)
  ) {
    return builds;
  }

  return sortSavedBuilderConfigurations(
    currentBuilds.map((build) =>
      build.id === id
        ? { ...build, name: normalizedName, updatedAt: timestamp }
        : build,
    ),
  );
}

export function deleteSavedBuilderConfiguration(
  builds: SavedBuilderConfiguration[],
  id: string,
) {
  return builds.filter((build) => build.id !== id);
}

export function replaceSavedBuilderConfigurationSelection({
  builds,
  id,
  selection,
  now,
}: {
  builds: SavedBuilderConfiguration[];
  id: string;
  selection: BuilderSelectionIds;
  now: () => string;
}) {
  const currentBuilds = validateSavedBuilderConfigurationList(builds);
  const targetBuild = currentBuilds?.find((build) => build.id === id);

  if (!currentBuilds || !targetBuild || isBuilderSelectionEmpty(selection)) {
    return builds;
  }

  const timestamp = now();

  if (
    !isValidIsoDate(timestamp) ||
    Date.parse(timestamp) < Date.parse(targetBuild.createdAt)
  ) {
    return builds;
  }

  const parsedSelection = parseSelection(selection);

  if (!parsedSelection) {
    return builds;
  }

  return sortSavedBuilderConfigurations(
    currentBuilds.map((build) =>
      build.id === id
        ? { ...build, selection: { ...parsedSelection }, updatedAt: timestamp }
        : build,
    ),
  );
}

export function resolveSavedBuilderConfiguration(
  build: SavedBuilderConfiguration,
  catalogs: BuilderCatalogs,
): SavedBuilderConfigurationResolution {
  const historical = sanitizeHistoricalBuilderSelectionIds(
    build.selection,
    catalogs,
  );
  const sanitizedSelection = historical.selection;

  return {
    build,
    sanitizedSelection,
    isPartiallySanitized: !areBuilderSelectionIdsEqual(
      build.selection,
      sanitizedSelection,
    ),
    isUnavailable: isBuilderSelectionEmpty(sanitizedSelection),
    withdrawnStack: historical.withdrawnStack,
  };
}

export function createEmptySavedBuilderConfigurationSelection() {
  return createEmptyBuilderSelectionIds();
}
