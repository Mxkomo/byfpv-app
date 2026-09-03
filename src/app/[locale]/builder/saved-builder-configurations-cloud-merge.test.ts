import { describe, expect, it } from "vitest";
import {
  mergeSavedBuilds,
  parseCloudSavedBuildRecords,
} from "./saved-builder-configurations-cloud-merge";
import {
  MAX_SAVED_BUILDER_CONFIGURATIONS,
  type SavedBuilderConfiguration,
} from "./saved-builder-configurations";
import { createEmptyBuilderSelectionIds } from "./builder-selection-state";

const EMPTY_CATALOGS = { fcEscStacks: [], historicalFcEscStacks: [] };

function build(
  id: string,
  updatedAt: string,
  overrides: Partial<SavedBuilderConfiguration> = {},
): SavedBuilderConfiguration {
  return {
    id,
    name: `Build ${id}`,
    createdAt: updatedAt,
    updatedAt,
    selection: createEmptyBuilderSelectionIds(),
    ...overrides,
  };
}

describe("mergeSavedBuilds", () => {
  it("returns an empty list when both sides are empty", () => {
    expect(mergeSavedBuilds([], [])).toEqual([]);
  });

  it("returns local builds unchanged when the cloud is empty", () => {
    const local = [build("a", "2026-01-01T00:00:00.000Z")];

    expect(mergeSavedBuilds(local, [])).toEqual(local);
  });

  it("returns cloud builds unchanged when local is empty", () => {
    const cloud = [build("a", "2026-01-01T00:00:00.000Z")];

    expect(mergeSavedBuilds([], cloud)).toEqual(cloud);
  });

  it("unions builds that only exist on one side", () => {
    const local = [build("local-only", "2026-01-01T00:00:00.000Z")];
    const cloud = [build("cloud-only", "2026-01-02T00:00:00.000Z")];

    const merged = mergeSavedBuilds(local, cloud);

    expect(merged.map((entry) => entry.id).sort()).toEqual([
      "cloud-only",
      "local-only",
    ]);
  });

  it("keeps the cloud version when the same id exists on both sides", () => {
    const local = [
      build("shared", "2026-01-01T00:00:00.000Z", { name: "Local name" }),
    ];
    const cloud = [
      build("shared", "2026-01-02T00:00:00.000Z", { name: "Cloud name" }),
    ];

    const merged = mergeSavedBuilds(local, cloud);

    expect(merged).toEqual([cloud[0]]);
  });

  it("sorts the merged result by most recently updated first", () => {
    const local = [build("older", "2026-01-01T00:00:00.000Z")];
    const cloud = [build("newer", "2026-01-03T00:00:00.000Z")];

    const merged = mergeSavedBuilds(local, cloud);

    expect(merged.map((entry) => entry.id)).toEqual(["newer", "older"]);
  });

  it("caps the merged result at the saved-build limit", () => {
    const local = Array.from({ length: MAX_SAVED_BUILDER_CONFIGURATIONS }, (_, index) =>
      build(`local-${index}`, `2026-01-01T00:00:${String(index).padStart(2, "0")}.000Z`),
    );
    const cloud = Array.from({ length: MAX_SAVED_BUILDER_CONFIGURATIONS }, (_, index) =>
      build(`cloud-${index}`, `2026-01-02T00:00:${String(index).padStart(2, "0")}.000Z`),
    );

    const merged = mergeSavedBuilds(local, cloud);

    expect(merged).toHaveLength(MAX_SAVED_BUILDER_CONFIGURATIONS);
    expect(merged.every((entry) => entry.id.startsWith("cloud-"))).toBe(true);
  });
});

describe("parseCloudSavedBuildRecords", () => {
  it("normalizes Postgres-style timestamps (offset + microseconds) instead of dropping the build", () => {
    const records = parseCloudSavedBuildRecords(
      [
        {
          id: "650d5a09-d2ea-49b1-b332-ababe6f2a5b6",
          name: "Test Sync Build",
          selection: createEmptyBuilderSelectionIds(),
          createdAt: "2026-08-17T16:52:17.334015+00:00",
          updatedAt: "2026-08-17T17:10:46.029626+00:00",
        },
      ],
      EMPTY_CATALOGS,
    );

    expect(records).toHaveLength(1);
    expect(records[0]).toMatchObject({
      id: "650d5a09-d2ea-49b1-b332-ababe6f2a5b6",
      name: "Test Sync Build",
      createdAt: "2026-08-17T16:52:17.334Z",
      updatedAt: "2026-08-17T17:10:46.029Z",
    });
  });

  it("returns an empty list when there are no records", () => {
    expect(parseCloudSavedBuildRecords([], EMPTY_CATALOGS)).toEqual([]);
  });

  it("drops the whole batch when a record is genuinely invalid", () => {
    const records = parseCloudSavedBuildRecords(
      [
        {
          id: "",
          name: "Invalid",
          selection: createEmptyBuilderSelectionIds(),
          createdAt: "2026-08-17T16:52:17.334015+00:00",
          updatedAt: "2026-08-17T17:10:46.029626+00:00",
        },
      ],
      EMPTY_CATALOGS,
    );

    expect(records).toEqual([]);
  });
});
