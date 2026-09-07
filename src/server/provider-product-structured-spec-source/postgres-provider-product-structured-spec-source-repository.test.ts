import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Sql } from "postgres";
import type {
  ProviderProductStructuredSpecSourceDraft,
} from "./provider-product-structured-spec-source-types";

vi.mock(
  "server-only",
  () => ({}),
  // @ts-expect-error Vitest accepte les modules virtuels à l’exécution.
  { virtual: true },
);

import {
  createPostgresProviderProductStructuredSpecSourceRepository,
} from "./postgres-provider-product-structured-spec-source-repository";

const draft = {
  diameter_inches: 5.1,
  pitch_inches: 4.66,
  blade_count: 3,
  shaft_hole_mm: 5,
  hub_thickness_mm: 6.2,
  material: "polycarbonate",
  mount_type: "M5",
  propeller_weight_grams: 4.3,
} as const satisfies ProviderProductStructuredSpecSourceDraft<"propeller">;

type SourceRow = {
  id: string;
  provider_product_id: string;
  category: string;
  source_version: string;
  revision: number;
  current_extraction_id: string;
  source_snapshot_id: string | null;
  frame_configuration_resolution_event_id?: string | null;
  specs: unknown;
  created_by: string | null;
  created_at: Date;
  updated_at: Date;
};

function normalized(strings: TemplateStringsArray) {
  return strings.join(" ").replace(/\s+/g, " ").trim();
}

function createStatefulSql({
  classificationCategory = "propeller",
  frameResolutionEventId = null,
}: {
  classificationCategory?: string;
  frameResolutionEventId?: string | null;
} = {}) {
  const state: {
    source: SourceRow | null;
    extractionIds: string[];
    eventExtractionIds: string[];
    eventSnapshotIds: Array<string | null>;
    eventFrameResolutionIds: Array<string | null>;
  } = {
    source: null,
    extractionIds: [],
    eventExtractionIds: [],
    eventSnapshotIds: [],
    eventFrameResolutionIds: [],
  };

  const transaction = vi.fn(
    async (strings: TemplateStringsArray, ...values: unknown[]) => {
      const query = normalized(strings);

      if (
        query.includes(
          "select id, provider, external_product_id, last_snapshot_id, classification_category from private.provider_products",
        ) &&
        query.includes("for update")
      ) {
        return [{
          id: "provider-product-1",
          provider: "aliexpress",
          external_product_id: "external-1",
          last_snapshot_id: "snapshot-1",
          classification_category: classificationCategory,
        }];
      }

      if (query.includes("from private.provider_product_frame_configuration_resolutions")) {
        return frameResolutionEventId && values.includes(frameResolutionEventId)
          ? [{ id: frameResolutionEventId }]
          : [];
      }

      if (query.includes("from private.provider_product_snapshots")) {
        return values[0] === "snapshot-unknown"
          ? []
          : [{ id: values[0] as string }];
      }

      if (
        query.includes("from private.provider_product_spec_extractions") &&
        query.includes("extraction_origin = 'automatic'")
      ) {
        return values[0] === "automatic-1" ? [{ id: "automatic-1" }] : [];
      }

      if (
        query.includes(
          "from private.provider_product_structured_spec_sources",
        ) &&
        query.includes("for update")
      ) {
        return state.source ? [state.source] : [];
      }

      if (query.includes("as unchanged")) {
        return [{
          unchanged:
            JSON.stringify(values[0]) === JSON.stringify(values[1]) &&
            values[2] === values[3] &&
            values[4] === values[5] &&
            values[6] === values[7],
        }];
      }

      if (
        query.includes(
          "insert into private.provider_product_spec_extractions",
        )
      ) {
        if (!query.includes("'structured-source'")) {
          throw new Error("Structured extraction origin is missing.");
        }

        if (
          query.includes(
            "on conflict (provider_product_id, extractor_version)",
          ) &&
          state.extractionIds[0]
        ) {
          return [{ id: state.extractionIds[0] }];
        }

        const extractionId = `extraction-${state.extractionIds.length + 1}`;
        state.extractionIds.push(extractionId);
        return [{ id: extractionId }];
      }

      if (
        query.includes(
          "insert into private.provider_product_structured_spec_sources",
        )
      ) {
        const now = values[8] as Date;
        state.source = {
          id: state.source?.id ?? "source-1",
          provider_product_id: values[0] as string,
          category: values[1] as string,
          source_version: values[2] as string,
          revision: (state.source?.revision ?? 0) + 1,
          current_extraction_id: values[3] as string,
          source_snapshot_id: values[4] as string | null,
          frame_configuration_resolution_event_id: values[5] as string | null,
          specs: values[6],
          created_by: values[7] as string | null,
          created_at:
            state.source?.created_at ?? new Date("2026-07-26T10:00:00Z"),
          updated_at: now,
        };
        return [state.source];
      }

      if (
        query.includes(
          "insert into private.provider_product_structured_spec_source_events",
        )
      ) {
        state.eventExtractionIds.push(values[2] as string);
        state.eventSnapshotIds.push(values[3] as string | null);
        state.eventFrameResolutionIds.push(values[4] as string | null);
        return [];
      }

      throw new Error(`Unexpected SQL in test: ${query}`);
    },
  );

  Object.assign(transaction, {
    json: (value: unknown) => value,
  });

  const sql = Object.assign(vi.fn(), {
    begin: async <T>(
      operation: (current: typeof transaction) => Promise<T>,
    ) => operation(transaction),
  }) as unknown as Sql;

  return { sql, state };
}

describe("Postgres structured spec source revision lifecycle", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("is idempotent for equal JSON and creates a new extraction for a real revision", async () => {
    const { sql, state } = createStatefulSql();
    const repository =
      createPostgresProviderProductStructuredSpecSourceRepository({
        config: { databaseUrl: "postgresql://localhost/byfpv-test" },
        sql,
      });
    const baseInput = {
      providerProductId: "provider-product-1",
      category: "propeller" as const,
      sourceVersion: "propeller-draft-v1" as const,
      extractionSpecs: {},
      createdBy: "reviewer",
      extractedAt: new Date("2026-07-26T10:00:00Z"),
      extractorVersion: "spec-rules-v3",
      sourceSnapshotId: null,
    };

    const first = await repository.saveSourceAndExtraction({
      ...baseInput,
      draft,
    });
    const unchanged = await repository.saveSourceAndExtraction({
      ...baseInput,
      draft: { ...draft },
      extractedAt: new Date("2026-07-26T10:05:00Z"),
    });
    const changed = await repository.saveSourceAndExtraction({
      ...baseInput,
      draft: { ...draft, pitch_inches: 4.8 },
      extractedAt: new Date("2026-07-26T10:10:00Z"),
    });

    expect(first).toMatchObject({
      changed: true,
      extractionId: "extraction-1",
      source: { revision: 1 },
    });
    expect(unchanged).toMatchObject({
      changed: false,
      extractionId: "extraction-1",
      source: { revision: 1 },
    });
    expect(changed).toMatchObject({
      changed: true,
      extractionId: "extraction-2",
      source: { revision: 2 },
    });
    expect(state.extractionIds).toEqual(["extraction-1", "extraction-2"]);
    expect(state.eventExtractionIds).toEqual([
      "extraction-1",
      "extraction-2",
    ]);
    expect(state.eventFrameResolutionIds).toEqual([null, null]);
  });

  it("crée une nouvelle révision lorsque l’observation fournisseur change", async () => {
    const { sql, state } = createStatefulSql();
    const repository =
      createPostgresProviderProductStructuredSpecSourceRepository({
        config: { databaseUrl: "postgresql://localhost/byfpv-test" },
        sql,
      });
    const baseInput = {
      providerProductId: "provider-product-1",
      category: "propeller" as const,
      sourceVersion: "propeller-draft-v1" as const,
      draft,
      extractionSpecs: {},
      createdBy: "aliexpress-import",
      extractedAt: new Date("2026-07-31T10:00:00Z"),
      extractorVersion: "spec-rules-v3",
    };

    const first = await repository.saveSourceAndExtraction({
      ...baseInput,
      sourceSnapshotId: "snapshot-1",
    });
    const second = await repository.saveSourceAndExtraction({
      ...baseInput,
      sourceSnapshotId: "snapshot-2",
      extractedAt: new Date("2026-07-31T11:00:00Z"),
    });

    expect(first.source.revision).toBe(1);
    expect(second.source).toMatchObject({
      revision: 2,
      sourceSnapshotId: "snapshot-2",
    });
    expect(state.eventSnapshotIds).toEqual(["snapshot-1", "snapshot-2"]);
    expect(state.extractionIds).toEqual(["extraction-1", "extraction-2"]);
  });

  it("force une révision d'audit pour une décision Review même si les specs sont identiques", async () => {
    const { sql, state } = createStatefulSql();
    const repository =
      createPostgresProviderProductStructuredSpecSourceRepository({
        config: { databaseUrl: "postgresql://localhost/byfpv-test" },
        sql,
      });
    const baseInput = {
      providerProductId: "provider-product-1",
      category: "propeller" as const,
      sourceVersion: "propeller-draft-v1" as const,
      draft,
      extractionSpecs: {},
      createdBy: "review-manual-resolution",
      extractorVersion: "spec-rules-v3",
      sourceSnapshotId: "snapshot-1",
    };

    await repository.saveSourceAndExtraction({
      ...baseInput,
      extractedAt: new Date("2026-07-31T10:00:00Z"),
    });
    const forced = await repository.saveSourceAndExtraction({
      ...baseInput,
      extractedAt: new Date("2026-07-31T10:05:00Z"),
      forceRevision: true,
    });

    expect(forced).toMatchObject({
      changed: true,
      extractionId: "extraction-2",
      source: { revision: 2 },
    });
    expect(state.extractionIds).toEqual(["extraction-1", "extraction-2"]);
    expect(state.eventExtractionIds).toEqual([
      "extraction-1",
      "extraction-2",
    ]);
  });

  it("refuse une observation appartenant à un autre produit", async () => {
    const { sql } = createStatefulSql();
    const repository =
      createPostgresProviderProductStructuredSpecSourceRepository({
        config: { databaseUrl: "postgresql://localhost/byfpv-test" },
        sql,
      });

    await expect(
      repository.saveSourceAndExtraction({
        providerProductId: "provider-product-1",
        category: "propeller",
        sourceVersion: "propeller-draft-v1",
        draft,
        extractionSpecs: {},
        createdBy: "aliexpress-import",
        extractedAt: new Date("2026-07-31T10:00:00Z"),
        extractorVersion: "spec-rules-v3",
        sourceSnapshotId: "snapshot-unknown",
      }),
    ).rejects.toMatchObject({ code: "invalid-input" });
  });

  it("verrouille le snapshot, l’extraction automatique et la révision attendus", async () => {
    const { sql } = createStatefulSql();
    const repository = createPostgresProviderProductStructuredSpecSourceRepository({
      config: { databaseUrl: "postgresql://localhost/byfpv-test" },
      sql,
    });

    await expect(
      repository.saveSourceAndExtraction({
        providerProductId: "provider-product-1",
        category: "propeller",
        sourceVersion: "propeller-draft-v1",
        extractionSpecs: {},
        draft,
        createdBy: "reviewer",
        extractedAt: new Date("2026-07-26T10:00:00Z"),
        extractorVersion: "spec-rules-v3",
        sourceSnapshotId: "snapshot-1",
        expectedSourceContext: {
          sourceSnapshotId: "snapshot-1",
          automaticExtractionId: "automatic-1",
          structuredSourceRevision: null,
        },
      }),
    ).resolves.toMatchObject({ changed: true, source: { revision: 1 } });
  });

  it("persists the current Frame commercial resolution event on source and history", async () => {
    const { sql, state } = createStatefulSql({
      classificationCategory: "frame",
      frameResolutionEventId: "frame-resolution-event-1",
    });
    const repository = createPostgresProviderProductStructuredSpecSourceRepository({
      config: { databaseUrl: "postgresql://localhost/byfpv-test" },
      sql,
    });

    const result = await repository.saveSourceAndExtraction({
      providerProductId: "provider-product-1",
      category: "frame",
      sourceVersion: "frame-draft-v1",
      draft: {
        frame_format: "squashed-x",
        digital_vtx_mount_patterns_mm: null,
        wheelbase_mm: 225,
        max_prop_size_inches: 5,
        motor_mount_patterns_mm: ["16x16"],
        stack_mount_patterns_mm: ["30.5x30.5"],
        camera_widths_mm: [20],
        frame_weight_grams: 118.5,
      },
      extractionSpecs: {},
      createdBy: "review-manual-spec-edit",
      extractedAt: new Date("2026-08-02T10:00:00Z"),
      extractorVersion: "spec-rules-v3",
      sourceSnapshotId: "snapshot-1",
      frameConfigurationResolutionEventId: "frame-resolution-event-1",
    });

    expect(result.source.frameConfigurationResolutionEventId).toBe(
      "frame-resolution-event-1",
    );
    expect(state.eventFrameResolutionIds).toEqual([
      "frame-resolution-event-1",
    ]);
  });
});

describe("structured source extraction history migration", () => {
  const migration = readFileSync(
    "supabase/migrations/20260726191000_preserve_structured_source_extraction_history.sql",
    "utf8",
  ).replace(/\s+/g, " ");

  it("backfills existing event-linked rows and separates automatic uniqueness", () => {
    expect(migration).toContain(
      "set extraction_origin = 'structured-source'",
    );
    expect(migration).toContain(
      "where event.extraction_id = extraction.id",
    );
    expect(migration).toContain(
      "where extraction_origin = 'automatic'",
    );
  });
});

describe("structured source snapshot traceability migration", () => {
  const migration = readFileSync(
    "supabase/migrations/20260731095423_add_structured_source_snapshot_traceability.sql",
    "utf8",
  ).replace(/\s+/g, " ");

  it("relie les sources courantes et les événements immuables aux snapshots", () => {
    expect(migration).toContain(
      "alter table private.provider_product_structured_spec_sources add column source_snapshot_id uuid null",
    );
    expect(migration).toContain(
      "alter table private.provider_product_structured_spec_source_events add column source_snapshot_id uuid null",
    );
    expect(migration).toContain(
      "references private.provider_product_snapshots(id) on delete restrict",
    );
    expect(migration).toContain(
      "provider_product_structured_spec_source_events_snapshot_idx",
    );
  });
});
