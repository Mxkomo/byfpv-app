import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Sql } from "postgres";
import type { SaveProviderProductVariantReviewDecisionInput } from "./provider-product-variant-review-resolution";

vi.mock(
  "server-only",
  () => ({}),
  // @ts-expect-error Vitest accepte les modules virtuels à l’exécution.
  { virtual: true },
);

import { createPostgresProviderProductVariantReviewResolutionRepository } from "./postgres-provider-product-variant-review-resolution-repository";

const candidates = [
  { kv: 2750, batteryCells: 4, motorSize: "2207" },
  { kv: 1750, batteryCells: 6, motorSize: "2207" },
] as const;

function normalized(strings: TemplateStringsArray) {
  return strings.join(" ").replace(/\s+/g, " ").trim();
}

function createDecisionRepository() {
  const queries: Array<{
    sql: string;
    values: unknown[];
  }> = [];
  const current = {
    provider_product_id: "product-1",
    status: "ambiguous" as "ambiguous" | "resolved",
    detected_candidates: candidates,
    resolved_variant_id: null,
    resolved_candidate: null as (typeof candidates)[number] | null,
    source_snapshot_id: "snapshot-2",
    analyzer_version: "motor-variants-v1",
    resolution_origin: "analyzer" as
      | "analyzer"
      | "review-manual-resolution"
      | "review-manual-cancellation",
    updated_at: new Date("2026-07-31T14:00:00.000Z"),
  };

  const transaction = vi.fn(
    async (strings: TemplateStringsArray, ...values: unknown[]) => {
      const query = normalized(strings);
      queries.push({ sql: query, values });

      if (query.startsWith("update private.provider_product_variant_resolutions")) {
        expect(query).not.toContain("previous_status");
        current.status = values[0] as typeof current.status;
        current.resolved_candidate = values[1] as typeof current.resolved_candidate;
        current.resolution_origin = values[2] as typeof current.resolution_origin;
        current.updated_at = values[3] as Date;
        return [{ ...current }];
      }

      if (
        query.startsWith(
          "insert into private.provider_product_variant_resolution_events",
        )
      ) {
        return [];
      }

      throw new Error(`Unexpected SQL in test: ${query}`);
    },
  );
  Object.assign(transaction, { json: (value: unknown) => value });
  const sql = Object.assign(vi.fn(), {
    begin: async <T>(
      operation: (currentTransaction: typeof transaction) => Promise<T>,
    ) => operation(transaction),
  }) as unknown as Sql;
  const repository =
    createPostgresProviderProductVariantReviewResolutionRepository({
      config: { databaseUrl: "postgresql://localhost/byfpv-test" },
      sql,
    });

  return { repository, queries };
}

async function saveDecision(
  input: SaveProviderProductVariantReviewDecisionInput,
) {
  const store = createDecisionRepository();
  const result = await store.repository.withTransaction((transaction) =>
    transaction.saveDecision(input),
  );
  const update = store.queries.find((query) =>
    query.sql.startsWith("update private.provider_product_variant_resolutions"),
  );
  const event = store.queries.find((query) =>
    query.sql.startsWith(
      "insert into private.provider_product_variant_resolution_events",
    ),
  );

  return { result, update, event };
}

describe("Postgres variant Review decision repository", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("résout ambiguous vers le candidat sans lire previous_status dans l'état courant", async () => {
    const resolvedCandidate = candidates[1];
    const { result, update, event } = await saveDecision({
      providerProductId: "product-1",
      previousStatus: "ambiguous",
      status: "resolved",
      resolvedCandidate,
      resolutionOrigin: "review-manual-resolution",
      decidedAt: new Date("2026-07-31T15:00:00.000Z"),
    });

    expect(update?.sql).not.toContain("previous_status");
    expect(event?.sql).toContain("resolved_candidate, previous_status,");
    expect(event?.values[5]).toBe("ambiguous");
    expect(event?.values[1]).toBe("resolved");
    expect(event?.values[8]).toBe("review-manual-resolution");
    expect(result).toMatchObject({
      status: "resolved",
      resolvedCandidate,
      resolutionOrigin: "review-manual-resolution",
    });
  });

  it("enregistre resolved vers ambiguous uniquement dans l'événement d'annulation", async () => {
    const { result, update, event } = await saveDecision({
      providerProductId: "product-1",
      previousStatus: "resolved",
      status: "ambiguous",
      resolvedCandidate: null,
      resolutionOrigin: "review-manual-cancellation",
      decidedAt: new Date("2026-07-31T15:05:00.000Z"),
    });

    expect(update?.sql).not.toContain("previous_status");
    expect(event?.values[5]).toBe("resolved");
    expect(event?.values[1]).toBe("ambiguous");
    expect(event?.values[8]).toBe("review-manual-cancellation");
    expect(result).toMatchObject({
      status: "ambiguous",
      resolvedCandidate: null,
      resolutionOrigin: "review-manual-cancellation",
    });
  });
});
