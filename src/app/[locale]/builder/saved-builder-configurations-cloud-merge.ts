import {
  MAX_SAVED_BUILDER_CONFIGURATIONS,
  parseSavedBuilderConfigurations,
  sortSavedBuilderConfigurations,
  type SavedBuilderConfiguration,
} from "./saved-builder-configurations";
import type { BuilderCatalogs } from "./load-builder-catalogs";

export type CloudSavedBuildRecord = {
  id: string;
  name: string;
  selection: unknown;
  createdAt: string;
  updatedAt: string;
};

function normalizeCloudTimestamp(value: string) {
  const parsed = new Date(value);

  // Postgres returns timestamps like "...+00:00" with microsecond
  // precision, but isValidIsoDate() only accepts the exact
  // toISOString() shape ("...Z" with millisecond precision) — without
  // this normalization, every cloud-sourced build silently fails
  // validation and gets dropped.
  return Number.isNaN(parsed.getTime()) ? value : parsed.toISOString();
}

export function parseCloudSavedBuildRecords(
  records: readonly CloudSavedBuildRecord[],
  catalogs: Pick<BuilderCatalogs, "fcEscStacks" | "historicalFcEscStacks">,
): SavedBuilderConfiguration[] {
  const parsed = parseSavedBuilderConfigurations(
    JSON.stringify({
      version: 1,
      builds: records.map((record) => ({
        id: record.id,
        name: record.name,
        createdAt: normalizeCloudTimestamp(record.createdAt),
        updatedAt: normalizeCloudTimestamp(record.updatedAt),
        selection: record.selection,
      })),
    }),
    catalogs,
  );

  return parsed ?? [];
}

export function mergeSavedBuilds(
  localBuilds: SavedBuilderConfiguration[],
  cloudBuilds: SavedBuilderConfiguration[],
): SavedBuilderConfiguration[] {
  const merged = new Map<string, SavedBuilderConfiguration>();

  for (const build of cloudBuilds) {
    merged.set(build.id, build);
  }

  for (const build of localBuilds) {
    if (!merged.has(build.id)) {
      merged.set(build.id, build);
    }
  }

  return sortSavedBuilderConfigurations([...merged.values()]).slice(
    0,
    MAX_SAVED_BUILDER_CONFIGURATIONS,
  );
}
