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
  specs: unknown;
  created_by: string | null;
  created_at: Date;
  updated_at: Date;
};

function normalized(strings: TemplateStringsArray) {
  return strings.join(" ").replace(/\s+/g, " ").trim();
}

function createStatefulSql() {
  const state: {
    source: SourceRow | null;
    extractionIds: string[];
    eventExtractionIds: string[];
  } = {
    source: null,
    extractionIds: [],
    eventExtractionIds: [],
  };

  const transaction = vi.fn(
    async (strings: TemplateStringsArray, ...values: unknown[]) => {
      const query = normalized(strings);

      if (
        query.includes("select id from private.provider_products") &&
        query.includes("for update")
      ) {
        return [{ id: "provider-product-1" }];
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
            values[2] === values[3],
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
        const now = values[6] as Date;
        state.source = {
          id: state.source?.id ?? "source-1",
          provider_product_id: values[0] as string,
          category: values[1] as string,
          source_version: values[2] as string,
          revision: (state.source?.revision ?? 0) + 1,
          current_extraction_id: values[3] as string,
          specs: values[4],
          created_by: values[5] as string | null,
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
