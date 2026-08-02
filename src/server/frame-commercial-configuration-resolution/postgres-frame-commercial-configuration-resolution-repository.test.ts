import type { Sql } from "postgres";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { createPostgresFrameCommercialConfigurationResolutionRepository } from "./postgres-frame-commercial-configuration-resolution-repository";

const NOW = new Date("2026-08-02T12:00:00Z");

function currentRow(
  selected = "dc",
  revision = 1,
  snapshot = "snapshot-1",
) {
  return {
    provider_product_id: "10000000-0000-4000-8000-000000000001",
    selected_configuration: selected,
    detected_configurations: ["dc", "wide-x"],
    source_snapshot_id: snapshot,
    analyzer_version: "frame-commercial-config-v1",
    revision,
    created_by: "review-manual-frame-configuration",
    created_at: NOW,
    updated_at: NOW,
    event_id: `event-${revision}`,
    event_created_at: NOW,
  };
}

function repositoryScenario({
  title = "GEPRC Mark5 DC Wide X 5 inch frame",
  snapshot = "snapshot-1",
  current = null as ReturnType<typeof currentRow> | null,
  saved = currentRow("wide-x", (current?.revision ?? 0) + 1),
} = {}) {
  const queries: string[] = [];
  const transaction = vi.fn(
    async (strings: TemplateStringsArray) => {
      const query = strings.join(" ? ").replace(/\s+/g, " ").trim();
      queries.push(query);
      if (query.includes("from private.provider_products")) {
        return [{
          id: "10000000-0000-4000-8000-000000000001",
          title,
          last_snapshot_id: snapshot,
          classification_category: "frame",
          classification_confidence: "high",
          classification_score: 90,
          classification_version: "rules-v3",
        }];
      }
      if (
        query.includes("from private.provider_product_frame_configuration_resolutions") &&
        query.includes("for update")
      ) {
        return current ? [current] : [];
      }
      if (query.includes("insert into private.provider_product_frame_configuration_resolution_events")) {
        return [{ id: saved.event_id, created_at: NOW }];
      }
      if (query.includes("insert into private.provider_product_frame_configuration_resolutions")) {
        return [saved];
      }
      throw new Error(`Unexpected SQL: ${query}`);
    },
  );
  Object.assign(transaction, { json: (value: unknown) => value });
  const sql = Object.assign(vi.fn(), {
    begin: vi.fn(async <T>(operation: (tx: typeof transaction) => Promise<T>) =>
      operation(transaction)),
  }) as unknown as Sql;
  return {
    repository: createPostgresFrameCommercialConfigurationResolutionRepository({
      config: { databaseUrl: "postgresql://localhost/byfpv-test" },
      sql,
    }),
    queries,
  };
}

function input(overrides: Record<string, unknown> = {}) {
  return {
    providerProductId: "10000000-0000-4000-8000-000000000001",
    selectedConfiguration: "wide-x" as const,
    expectedSourceSnapshotId: "snapshot-1",
    expectedResolutionRevision: null,
    createdBy: "review-manual-frame-configuration",
    resolvedAt: NOW,
    ...overrides,
  };
}

describe("PostgreSQL Frame commercial configuration resolution repository", () => {
  it("creates revision 1 and its append-only event under FOR UPDATE", async () => {
    const { repository, queries } = repositoryScenario();
    const result = await repository.saveResolution(input());

    expect(result).toMatchObject({ changed: true, resolution: { revision: 1 } });
    expect(queries[0]).toContain("for update");
    expect(queries.filter((query) => query.includes("insert into private.provider_product_frame_configuration_resolution_events"))).toHaveLength(1);
    expect(queries.some((query) => query.includes("insert into private.provider_product_frame_configuration_resolutions"))).toBe(true);
  });

  it("is idempotent without a second event", async () => {
    const current = currentRow("wide-x", 1);
    const { repository, queries } = repositoryScenario({ current, saved: current });
    const result = await repository.saveResolution(input());

    expect(result.changed).toBe(false);
    expect(queries.some((query) => query.includes("insert into"))).toBe(false);
  });

  it("changes the selection as revision 2 and preserves event history", async () => {
    const { repository, queries } = repositoryScenario({
      current: currentRow("dc", 1),
      saved: currentRow("wide-x", 2),
    });
    const result = await repository.saveResolution(
      input({ expectedResolutionRevision: 1 }),
    );

    expect(result.resolution.revision).toBe(2);
    expect(queries.filter((query) => query.includes("insert into private.provider_product_frame_configuration_resolution_events"))).toHaveLength(1);
    expect(queries.some((query) => /update private\.provider_product_frame_configuration_resolution_events/.test(query))).toBe(false);
  });

  it("refuses stale snapshots before every write", async () => {
    const { repository, queries } = repositoryScenario({ snapshot: "snapshot-2" });
    await expect(repository.saveResolution(input())).rejects.toMatchObject({
      code: "stale-snapshot",
    });
    expect(queries.some((query) => query.includes("insert into"))).toBe(false);
  });

  it("refuses stale expected revisions before every write", async () => {
    const { repository, queries } = repositoryScenario({
      current: currentRow("dc", 1),
    });
    await expect(repository.saveResolution(input())).rejects.toMatchObject({
      code: "stale-resolution",
    });
    expect(queries.some((query) => query.includes("insert into"))).toBe(false);
  });

  it("refuses a selection absent from detected configurations", async () => {
    const { repository, queries } = repositoryScenario();
    await expect(
      repository.saveResolution(input({ selectedConfiguration: "unsupported" })),
    ).rejects.toMatchObject({ code: "invalid-selection" });
    expect(queries.some((query) => query.includes("insert into"))).toBe(false);
  });

  it("refuses when commercial ambiguity has disappeared", async () => {
    const { repository, queries } = repositoryScenario({
      title: "GEPRC Mark5 Wide X 5 inch frame",
    });
    await expect(repository.saveResolution(input())).rejects.toMatchObject({
      code: "no-commercial-ambiguity",
    });
    expect(queries.some((query) => query.includes("insert into"))).toBe(false);
  });
});
