import type { Sql, TransactionSql } from "postgres";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { FcEscStackPublicationWithdrawalError } from "./fc-esc-stack-publication-withdrawal-errors";
import type {
  FcEscStackPublicationWithdrawalBundleRow,
  FcEscStackPublicationWithdrawalPublicationRow,
} from "./fc-esc-stack-publication-withdrawal-types";
import {
  assertFcEscStackWithdrawalUpdatedBundleRow,
  toFcEscStackWithdrawalBundleFromPostgresRow,
  toFcEscStackWithdrawalPublicationFromPostgresRow,
  toFcEscStackWithdrawalTransitionResult,
} from "./postgres-fc-esc-stack-publication-withdrawal-mappers";
import { withdrawPublishedFcEscStack } from "./fc-esc-stack-publication-withdrawal";

vi.mock("server-only", () => ({}));

const postgresMocks = vi.hoisted(() => ({ connect: vi.fn() }));

vi.mock("postgres", async (importOriginal) => ({
  ...(await importOriginal<typeof import("postgres")>()),
  default: postgresMocks.connect,
}));

import {
  createPostgresFcEscStackPublicationWithdrawalRepository,
  createPostgresFcEscStackPublicationWithdrawalTransactionRepository,
} from "./postgres-fc-esc-stack-publication-withdrawal-repository";

const publishedAt = new Date("2026-07-23T10:00:00.000Z");
const withdrawnAt = new Date("2026-07-23T12:00:00.000Z");

function publicationRow(
  overrides: Partial<FcEscStackPublicationWithdrawalPublicationRow> = {},
): FcEscStackPublicationWithdrawalPublicationRow {
  return {
    id: "publication-1",
    provider_product_id: "provider-product-1",
    public_component_id: null,
    public_bundle_id: "bundle-1",
    publication_status: "published",
    published_at: publishedAt,
    withdrawn_at: null,
    ...overrides,
  };
}

function bundleRow(
  overrides: Partial<FcEscStackPublicationWithdrawalBundleRow> = {},
): FcEscStackPublicationWithdrawalBundleRow {
  return {
    id: "bundle-1",
    bundle_type: "fc-esc-stack",
    catalog_status: "active",
    withdrawn_at: null,
    ...overrides,
  };
}

type FakeResponse = { rows: readonly unknown[] } | { error: unknown };

function createFakeTransaction(responses: readonly FakeResponse[]) {
  let responseIndex = 0;
  const queries: string[] = [];
  const parameters: unknown[][] = [];
  const executor = vi.fn(
    (strings: TemplateStringsArray, ...queryParameters: readonly unknown[]) => {
      queries.push(strings.join("?").replace(/\s+/g, " ").trim());
      parameters.push([...queryParameters]);
      const response = responses[responseIndex] ?? { rows: [] };
      responseIndex += 1;
      return "error" in response
        ? Promise.reject(response.error)
        : Promise.resolve(response.rows);
    },
  );
  const begin = vi.fn();
  const end = vi.fn();
  const transaction = Object.assign(executor, { begin, end });

  return {
    transaction: transaction as unknown as TransactionSql,
    executor,
    begin,
    end,
    queries,
    parameters,
  };
}

function successfulResponses(): FakeResponse[] {
  return [
    { rows: [{ id: "provider-product-1" }] },
    { rows: [publicationRow()] },
    { rows: [bundleRow()] },
    {
      rows: [
        bundleRow({
          catalog_status: "withdrawn",
          withdrawn_at: withdrawnAt,
        }),
      ],
    },
    {
      rows: [
        publicationRow({
          publication_status: "withdrawn",
          withdrawn_at: withdrawnAt,
        }),
      ],
    },
    { rows: [{ id: "event-withdrawn-1" }] },
  ];
}

function createAutonomousSql(fake: ReturnType<typeof createFakeTransaction>) {
  let rolledBack = false;
  const begin = vi.fn(
    async (operation: (transaction: TransactionSql) => Promise<unknown>) => {
      try {
        return await operation(fake.transaction);
      } catch (error) {
        rolledBack = true;
        throw error;
      }
    },
  );
  const end = vi.fn();

  return {
    sql: { begin, end } as unknown as Sql,
    begin,
    end,
    wasRolledBack: () => rolledBack,
  };
}

function queryIndex(queries: readonly string[], fragment: string) {
  return queries.findIndex((query) => query.includes(fragment));
}

async function withdrawWithTransaction(
  fake: ReturnType<typeof createFakeTransaction>,
) {
  return withdrawPublishedFcEscStack({
    repository:
      createPostgresFcEscStackPublicationWithdrawalTransactionRepository({
        transaction: fake.transaction,
      }),
    input: {
      providerProductId: "provider-product-1",
      reasonCode: "test-data",
    },
    clock: { now: () => withdrawnAt },
  });
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("FC ESC stack withdrawal PostgreSQL mappers", () => {
  it("maps strict publication and bundle rows", () => {
    expect(
      toFcEscStackWithdrawalPublicationFromPostgresRow(publicationRow()),
    ).toEqual({
      id: "publication-1",
      providerProductId: "provider-product-1",
      publicComponentId: null,
      publicBundleId: "bundle-1",
      publicationStatus: "published",
      publishedAt,
      withdrawnAt: null,
    });
    expect(
      toFcEscStackWithdrawalBundleFromPostgresRow(bundleRow()),
    ).toEqual({
      id: "bundle-1",
      bundleType: "fc-esc-stack",
      catalogStatus: "active",
      withdrawnAt: null,
    });
  });

  it("rejects invalid PostgreSQL values without exposing them", () => {
    expect(() =>
      toFcEscStackWithdrawalPublicationFromPostgresRow(
        publicationRow({ publication_status: "archived" }),
      ),
    ).toThrowError(
      expect.objectContaining({
        code: "invalid-database-data",
        message: "Données PostgreSQL de publication de stack incohérentes.",
      }),
    );
    expect(() =>
      toFcEscStackWithdrawalBundleFromPostgresRow(
        bundleRow({ withdrawn_at: "DATABASE_URL=secret" }),
      ),
    ).toThrowError(
      expect.objectContaining({
        code: "invalid-database-data",
        message: "Données PostgreSQL de stack publique incohérentes.",
      }),
    );
  });

  it("requires a correlated withdrawn bundle and publication transition", () => {
    const updatedBundle = assertFcEscStackWithdrawalUpdatedBundleRow(
      bundleRow({
        catalog_status: "withdrawn",
        withdrawn_at: withdrawnAt,
      }),
    );
    const transition = toFcEscStackWithdrawalTransitionResult({
      row: publicationRow({
        publication_status: "withdrawn",
        withdrawn_at: withdrawnAt,
      }),
      eventId: "event-withdrawn-1",
      expectedProviderProductId: "provider-product-1",
      expectedPublicationId: "publication-1",
      expectedPublicBundleId: "bundle-1",
      expectedWithdrawnAt: withdrawnAt,
    });

    expect(updatedBundle).toMatchObject({
      bundleType: "fc-esc-stack",
      catalogStatus: "withdrawn",
      withdrawnAt,
    });
    expect(transition).toMatchObject({
      publicComponentId: null,
      publicBundleId: "bundle-1",
      currentStatus: "withdrawn",
      changed: true,
    });
  });
});

describe("transactional FC ESC stack withdrawal repository", () => {
  it("locks, withdraws, and records one correlated bundle event in order", async () => {
    const fake = createFakeTransaction(successfulResponses());

    await expect(withdrawWithTransaction(fake)).resolves.toMatchObject({
      publicBundleId: "bundle-1",
      publicationStatus: "withdrawn",
      bundleCatalogStatus: "withdrawn",
      changed: true,
    });

    expect(fake.queries[0]).toContain("from private.provider_products");
    expect(fake.queries[0]).toContain("for update");
    expect(fake.queries[1]).toContain(
      "from private.provider_product_publications",
    );
    expect(fake.queries[1]).toContain("for update");
    expect(fake.queries[2]).toContain("from public.component_bundles");
    expect(fake.queries[2]).toContain("for update");
    expect(
      queryIndex(fake.queries, "update public.component_bundles"),
    ).toBeLessThan(
      queryIndex(
        fake.queries,
        "update private.provider_product_publications",
      ),
    );
    expect(
      queryIndex(
        fake.queries,
        "update private.provider_product_publications",
      ),
    ).toBeLessThan(
      queryIndex(
        fake.queries,
        "insert into private.provider_product_publication_events",
      ),
    );
    expect(fake.begin).not.toHaveBeenCalled();
    expect(fake.end).not.toHaveBeenCalled();
    expect(postgresMocks.connect).not.toHaveBeenCalled();
  });

  it("preserves the bundle target and writes both event bundle columns", async () => {
    const fake = createFakeTransaction(successfulResponses());

    await withdrawWithTransaction(fake);

    const publicationUpdate = queryIndex(
      fake.queries,
      "update private.provider_product_publications",
    );
    expect(fake.queries[publicationUpdate]).toContain(
      "public_component_id = ?",
    );
    expect(fake.queries[publicationUpdate]).toContain("public_bundle_id = ?");
    expect(fake.parameters[publicationUpdate]?.slice(0, 2)).toEqual([
      null,
      "bundle-1",
    ]);

    const eventInsert = queryIndex(
      fake.queries,
      "insert into private.provider_product_publication_events",
    );
    expect(fake.queries[eventInsert]).toContain(
      "previous_public_bundle_id",
    );
    expect(fake.queries[eventInsert]).toContain("next_public_bundle_id");
    expect(fake.parameters[eventInsert]).toEqual([
      "publication-1",
      "provider-product-1",
      "published",
      "withdrawn",
      null,
      "bundle-1",
      null,
      "bundle-1",
      "withdrawal-reason:test-data",
      withdrawnAt,
    ]);
  });

  it("updates only the bundle and never touches members, components, offers, or prices", async () => {
    const fake = createFakeTransaction(successfulResponses());

    await withdrawWithTransaction(fake);

    const sql = fake.queries.join(" ");
    expect(sql).toContain("update public.component_bundles");
    expect(sql).not.toMatch(/component_bundle_items/i);
    expect(sql).not.toMatch(/public\.components\b/i);
    expect(sql).not.toMatch(/market|offer|affiliate|price/i);
    expect(sql).not.toMatch(/\bdelete\b/i);
  });

  it("returns the historical reason without writes for a coherent repeated withdrawal", async () => {
    const fake = createFakeTransaction([
      { rows: [{ id: "provider-product-1" }] },
      {
        rows: [
          publicationRow({
            publication_status: "withdrawn",
            withdrawn_at: withdrawnAt,
          }),
        ],
      },
      {
        rows: [
          bundleRow({
            catalog_status: "withdrawn",
            withdrawn_at: withdrawnAt,
          }),
        ],
      },
      { rows: [{ note: "withdrawal-reason:duplicate" }] },
    ]);

    await expect(withdrawWithTransaction(fake)).resolves.toMatchObject({
      reasonCode: "duplicate",
      withdrawnAt,
      changed: false,
    });
    expect(fake.queries).toHaveLength(4);
    expect(
      fake.queries.some((query) => /^(insert|update|delete)\b/i.test(query)),
    ).toBe(false);
    expect(fake.queries[3]).toContain("previous_public_bundle_id");
    expect(fake.queries[3]).toContain("next_public_bundle_id");
  });

  it("rejects duplicate or invalid historical withdrawal events safely", async () => {
    const withdrawnResponses: FakeResponse[] = [
      { rows: [{ id: "provider-product-1" }] },
      {
        rows: [
          publicationRow({
            publication_status: "withdrawn",
            withdrawn_at: withdrawnAt,
          }),
        ],
      },
      {
        rows: [
          bundleRow({
            catalog_status: "withdrawn",
            withdrawn_at: withdrawnAt,
          }),
        ],
      },
    ];
    const duplicate = createFakeTransaction([
      ...withdrawnResponses,
      {
        rows: [
          { note: "withdrawal-reason:duplicate" },
          { note: "withdrawal-reason:test-data" },
        ],
      },
    ]);
    const invalid = createFakeTransaction([
      ...withdrawnResponses,
      { rows: [{ note: "raw SQL password" }] },
    ]);

    await expect(withdrawWithTransaction(duplicate)).rejects.toMatchObject({
      code: "invalid-publication-state",
    });
    await expect(withdrawWithTransaction(invalid)).rejects.toMatchObject({
      code: "invalid-database-data",
      message: "Note d'événement de retrait de stack incohérente.",
    });
  });

  it("stops after an absent provider product without writes", async () => {
    const fake = createFakeTransaction([{ rows: [] }]);

    await expect(withdrawWithTransaction(fake)).rejects.toMatchObject({
      code: "provider-product-not-found",
    });
    expect(fake.queries).toHaveLength(1);
  });

  it.each([
    ["bundle update", 3],
    ["publication update", 4],
    ["event insertion", 5],
  ] as const)("maps %s failure safely and stops the transaction", async (_, failureIndex) => {
    const responses = successfulResponses();
    responses[failureIndex] = {
      error: new Error(
        "postgres://user:password@remote.example SQL raw bundle data",
      ),
    };
    const fake = createFakeTransaction(responses);

    await expect(withdrawWithTransaction(fake)).rejects.toMatchObject({
      code:
        failureIndex === 3
          ? "repository-error"
          : "publication-foundation-failed",
    });
    expect(fake.executor).toHaveBeenCalledTimes(failureIndex + 1);
  });

  it("maps a missing conditional update to a safe concurrent-state error", async () => {
    const responses = successfulResponses();
    responses[3] = { rows: [] };
    const fake = createFakeTransaction(responses);

    await expect(withdrawWithTransaction(fake)).rejects.toEqual(
      new FcEscStackPublicationWithdrawalError(
        "invalid-bundle-state",
        "Retrait concurrent de la stack publique.",
      ),
    );
    expect(fake.queries).toHaveLength(4);
  });
});

describe("FC ESC stack withdrawal repository factories", () => {
  it("opens one autonomous transaction and does not close injected Sql", async () => {
    const fake = createFakeTransaction(successfulResponses());
    const autonomous = createAutonomousSql(fake);
    const repository =
      createPostgresFcEscStackPublicationWithdrawalRepository({
        config: {
          databaseUrl: "postgres://not-contacted.test/stack-withdrawal",
        },
        sql: autonomous.sql,
      });

    await expect(
      withdrawPublishedFcEscStack({
        repository,
        input: {
          providerProductId: "provider-product-1",
          reasonCode: "test-data",
        },
        clock: { now: () => withdrawnAt },
      }),
    ).resolves.toMatchObject({ changed: true });
    expect(autonomous.begin).toHaveBeenCalledOnce();
    expect(autonomous.end).not.toHaveBeenCalled();
    expect(postgresMocks.connect).not.toHaveBeenCalled();
  });

  it("propagates rollback from the single autonomous transaction", async () => {
    const responses = successfulResponses();
    responses[5] = { error: new Error("event insert failed") };
    const fake = createFakeTransaction(responses);
    const autonomous = createAutonomousSql(fake);
    const repository =
      createPostgresFcEscStackPublicationWithdrawalRepository({
        config: {
          databaseUrl: "postgres://not-contacted.test/stack-withdrawal",
        },
        sql: autonomous.sql,
      });

    await expect(
      withdrawPublishedFcEscStack({
        repository,
        input: {
          providerProductId: "provider-product-1",
          reasonCode: "test-data",
        },
        clock: { now: () => withdrawnAt },
      }),
    ).rejects.toMatchObject({ code: "publication-foundation-failed" });
    expect(autonomous.begin).toHaveBeenCalledOnce();
    expect(autonomous.wasRolledBack()).toBe(true);
    expect(autonomous.end).not.toHaveBeenCalled();
  });

  it("uses the exact TransactionSql without connection or nested transaction", async () => {
    const fake = createFakeTransaction(successfulResponses());

    await withdrawWithTransaction(fake);

    expect(fake.executor).toHaveBeenCalled();
    expect(fake.begin).not.toHaveBeenCalled();
    expect(fake.end).not.toHaveBeenCalled();
    expect(postgresMocks.connect).not.toHaveBeenCalled();
  });
});
