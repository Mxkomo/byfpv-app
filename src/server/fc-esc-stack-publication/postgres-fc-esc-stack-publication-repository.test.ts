import type { JSONValue, Sql, TransactionSql } from "postgres";
import { beforeEach, describe, expect, expectTypeOf, it, vi } from "vitest";
import type { EscSpecifications } from "../../features/catalog/esc-specifications";
import type { FlightControllerSpecifications } from "../../features/catalog/flight-controller-specifications";
import type { FcEscStackPublicationDraft } from "./fc-esc-stack-publication-types";

vi.mock("server-only", () => ({}));

const postgresMocks = vi.hoisted(() => ({ connect: vi.fn() }));

vi.mock("postgres", async (importOriginal) => ({
  ...(await importOriginal<typeof import("postgres")>()),
  default: postgresMocks.connect,
}));

import {
  FcEscStackPublicationRepositoryError,
  prepareFcEscStackPublication,
  toFcEscStackBundleFromPostgresRow,
  toFcEscStackBundleInsertParameters,
  toFcEscStackBundleItemInsertParameters,
  toFcEscStackPublicationFromPostgresRow,
  toPublishFcEscStackResult,
  type PublishableFcEscStack,
} from ".";
import {
  createPostgresFcEscStackPublicationRepository,
  createPostgresFcEscStackPublicationTransactionRepository,
} from "./postgres-fc-esc-stack-publication-repository";

const publishedAt = new Date("2026-07-23T12:00:00.000Z");

const flightControllerSpecifications: FlightControllerSpecifications = {
  controller_type: "Standalone FC",
  mcu: "F405",
  gyro: "BMI270",
  uart_count: 5,
  motor_output_count: 8,
  min_battery_cells: 3,
  max_battery_cells: 6,
  mount_pattern_mm: "30.5x30.5",
  firmware: "Betaflight",
  has_osd: true,
  blackbox_storage_mb: 16,
  has_barometer: false,
  fc_weight_grams: 8,
};

const escSpecifications: EscSpecifications = {
  esc_type: "4-in-1",
  motor_output_count: 4,
  continuous_current_amps: 50,
  burst_current_amps: 60,
  min_battery_cells: 3,
  max_battery_cells: 6,
  mount_pattern_mm: "30.5x30.5",
  firmware: "BLHeli_32",
  power_connector_type: "XT60",
  esc_weight_grams: 15,
};

function validDraft(): FcEscStackPublicationDraft {
  return {
    providerProductId: "provider-product-1",
    bundleType: "fc-esc-stack",
    integrationMode: "two-board-stack",
    brand: "ByFPV",
    model: "F405 50A Stack",
    slug: "byfpv-f405-50a-stack",
    description: "A complete stack",
    imageUrl: "https://example.com/stack.jpg",
    mountPatternMm: "30.5x30.5",
    fcEscConnection: "board-to-board",
    stackHeightMm: 13,
    totalWeightGrams: 23,
    items: [
      {
        role: "flight-controller",
        specifications: flightControllerSpecifications,
      },
      { role: "esc", specifications: escSpecifications },
    ],
  };
}

function validStack(): PublishableFcEscStack {
  const preparation = prepareFcEscStackPublication(validDraft());
  if (!preparation.readiness.ready) {
    throw new Error("test stack must be publishable");
  }
  return preparation.readiness.publishable;
}

function publicationRow(
  overrides: Partial<{
    id: unknown;
    provider_product_id: unknown;
    public_component_id: unknown;
    public_bundle_id: unknown;
    publication_status: unknown;
  }> = {},
) {
  return {
    id: "publication-1",
    provider_product_id: "provider-product-1",
    public_component_id: null,
    public_bundle_id: null,
    publication_status: "unpublished",
    ...overrides,
  };
}

function bundleRow(
  overrides: Partial<{
    id: unknown;
    slug: unknown;
    catalog_status: unknown;
  }> = {},
) {
  return {
    id: "bundle-1",
    slug: "byfpv-f405-50a-stack",
    catalog_status: "active",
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
  const json = vi.fn((value: JSONValue) => value);
  const begin = vi.fn();
  const end = vi.fn();
  const transaction = Object.assign(executor, { json, begin, end });

  return {
    transaction: transaction as unknown as TransactionSql,
    executor,
    json,
    begin,
    end,
    queries,
    parameters,
  };
}

function successfulResponses(): FakeResponse[] {
  return [
    { rows: [{ id: "provider-product-1" }] },
    { rows: [{ id: "structured-source-event-1", revision: 1 }] },
    { rows: [publicationRow()] },
    { rows: [] },
    { rows: [bundleRow()] },
    { rows: [] },
    { rows: [] },
    { rows: [] },
    { rows: [] },
    { rows: [] },
    {
      rows: [
        publicationRow({
          public_bundle_id: "bundle-1",
          publication_status: "published",
        }),
      ],
    },
    { rows: [{ id: "event-1" }] },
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

function publishInput() {
  return {
    providerProductId: "provider-product-1",
    structuredSourceRevision: 1,
    stack: validStack(),
    publishedAt,
  };
}

function queryIndex(queries: readonly string[], fragment: string) {
  return queries.findIndex((query) => query.includes(fragment));
}

function expectRepositoryError(
  error: unknown,
  code: FcEscStackPublicationRepositoryError["code"],
) {
  expect(error).toBeInstanceOf(FcEscStackPublicationRepositoryError);
  expect(error).toMatchObject({ code });
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("FC ESC stack PostgreSQL mappers", () => {
  it("maps every bundle field to snake_case parameters", () => {
    expect(
      toFcEscStackBundleInsertParameters({
        stack: validStack(),
        createdAt: publishedAt,
      }),
    ).toEqual({
      bundle_type: "fc-esc-stack",
      integration_mode: "two-board-stack",
      brand: "ByFPV",
      model: "F405 50A Stack",
      slug: "byfpv-f405-50a-stack",
      description: "A complete stack",
      image_url: "https://example.com/stack.jpg",
      mount_pattern_mm: "30.5x30.5",
      fc_esc_connection: "board-to-board",
      stack_height_mm: 13,
      total_weight_grams: 23,
      catalog_status: "active",
      withdrawn_at: null,
      created_at: publishedAt,
      updated_at: publishedAt,
    });
  });

  it("maps exactly the correlated flight-controller and ESC items", () => {
    const items = toFcEscStackBundleItemInsertParameters({
      stack: validStack(),
      publicBundleId: "bundle-1",
      createdAt: publishedAt,
    });

    expect(items).toEqual([
      {
        bundle_id: "bundle-1",
        role: "flight-controller",
        specifications: flightControllerSpecifications,
        created_at: publishedAt,
        updated_at: publishedAt,
      },
      {
        bundle_id: "bundle-1",
        role: "esc",
        specifications: escSpecifications,
        created_at: publishedAt,
        updated_at: publishedAt,
      },
    ]);
    expectTypeOf(items[0].specifications).toEqualTypeOf<FlightControllerSpecifications>();
    expectTypeOf(items[1].specifications).toEqualTypeOf<EscSpecifications>();
  });

  it("maps no price, offer, affiliate URL, or component identity", () => {
    const bundle = toFcEscStackBundleInsertParameters({
      stack: validStack(),
      createdAt: publishedAt,
    });
    const serialized = Object.keys(bundle).join(" ");

    expect(serialized).not.toMatch(/price|offer|affiliate|component_id/i);
  });

  it("validates PostgreSQL rows and maps a strict business result", () => {
    const publication = toFcEscStackPublicationFromPostgresRow({
      row: publicationRow({
        public_bundle_id: "bundle-1",
        publication_status: "published",
      }),
      expectedProviderProductId: "provider-product-1",
    });
    const bundle = toFcEscStackBundleFromPostgresRow(bundleRow());

    expect(
      toPublishFcEscStackResult({
        providerProductId: "provider-product-1",
        publication,
        bundle,
        changed: true,
      }),
    ).toEqual({
      providerProductId: "provider-product-1",
      publicationId: "publication-1",
      publicBundleId: "bundle-1",
      slug: "byfpv-f405-50a-stack",
      publicationStatus: "published",
      changed: true,
    });
  });

  it("rejects invalid or mismatched PostgreSQL publication data safely", () => {
    expect(() =>
      toFcEscStackPublicationFromPostgresRow({
        row: publicationRow({ provider_product_id: "other-provider" }),
        expectedProviderProductId: "provider-product-1",
      }),
    ).toThrowError(
      expect.objectContaining({ code: "invalid-publication-state" }),
    );
    expect(() =>
      toFcEscStackBundleFromPostgresRow(
        bundleRow({ catalog_status: "withdrawn" }),
      ),
    ).toThrowError(
      expect.objectContaining({ code: "invalid-bundle-persistence" }),
    );
  });
});

describe("transactional FC ESC stack publication repository", () => {
  it("publishes through one ordered TransactionSql and returns changed true", async () => {
    const fake = createFakeTransaction(successfulResponses());
    const repository =
      createPostgresFcEscStackPublicationTransactionRepository({
        transaction: fake.transaction,
      });

    await expect(repository.publish(publishInput())).resolves.toEqual({
      providerProductId: "provider-product-1",
      publicationId: "publication-1",
      publicBundleId: "bundle-1",
      slug: "byfpv-f405-50a-stack",
      publicationStatus: "published",
      changed: true,
    });

    expect(fake.queries[0]).toContain("from private.provider_products");
    expect(fake.queries[0]).toContain("for update");
    expect(fake.queries[1]).toContain(
      "from private.provider_product_structured_spec_sources",
    );
    expect(fake.queries[2]).toContain(
      "from private.provider_product_publications",
    );
    expect(fake.queries[2]).toContain("for update");
    expect(queryIndex(fake.queries, "insert into public.component_bundles")).toBeLessThan(
      queryIndex(fake.queries, "insert into public.component_bundle_items"),
    );
    expect(queryIndex(fake.queries, "update private.provider_product_publications")).toBeLessThan(
      queryIndex(fake.queries, "insert into private.provider_product_publication_events"),
    );
    expect(fake.begin).not.toHaveBeenCalled();
    expect(fake.end).not.toHaveBeenCalled();
    expect(postgresMocks.connect).not.toHaveBeenCalled();
  });

  it("inserts exactly two named items using one bundle identity", async () => {
    const fake = createFakeTransaction(successfulResponses());
    const repository =
      createPostgresFcEscStackPublicationTransactionRepository({
        transaction: fake.transaction,
      });

    await repository.publish(publishInput());

    const itemIndexes = fake.queries
      .map((query, index) =>
        query.includes("insert into public.component_bundle_items")
          ? index
          : -1,
      )
      .filter((index) => index >= 0);
    expect(itemIndexes).toHaveLength(2);
    expect(itemIndexes.map((index) => fake.parameters[index]?.[0])).toEqual([
      "bundle-1",
      "bundle-1",
    ]);
    expect(itemIndexes.map((index) => fake.parameters[index]?.[1])).toEqual([
      "flight-controller",
      "esc",
    ]);
    expect(fake.json).toHaveBeenNthCalledWith(1, flightControllerSpecifications);
    expect(fake.json).toHaveBeenNthCalledWith(2, escSpecifications);
  });

  it("checks only the two deferred exact-member constraints after both items", async () => {
    const fake = createFakeTransaction(successfulResponses());
    const repository =
      createPostgresFcEscStackPublicationTransactionRepository({
        transaction: fake.transaction,
      });

    await repository.publish(publishInput());

    const secondItem = fake.queries.lastIndexOf(
      fake.queries.findLast(
        (query) => query.includes("insert into public.component_bundle_items"),
      ) ?? "",
    );
    const immediate = queryIndex(fake.queries, "set constraints");
    expect(immediate).toBeGreaterThan(secondItem);
    expect(fake.queries[immediate]).toContain(
      "component_bundles_exact_members_check",
    );
    expect(fake.queries[immediate]).toContain(
      "component_bundle_items_exact_members_check",
    );
    expect(fake.queries[immediate]).not.toContain("set constraints all");
    expect(fake.queries[immediate + 1]).toContain("deferred");
  });

  it("sets only public_bundle_id and records the correlated bundle event", async () => {
    const fake = createFakeTransaction(successfulResponses());
    const repository =
      createPostgresFcEscStackPublicationTransactionRepository({
        transaction: fake.transaction,
      });

    await repository.publish(publishInput());

    const update = queryIndex(
      fake.queries,
      "update private.provider_product_publications",
    );
    expect(fake.queries[update]).toContain("public_component_id = ?");
    expect(fake.queries[update]).toContain("public_bundle_id = ?");
    expect(fake.parameters[update]?.slice(0, 2)).toEqual([null, "bundle-1"]);

    const event = queryIndex(
      fake.queries,
      "insert into private.provider_product_publication_events",
    );
    expect(fake.queries[event]).toContain("previous_public_bundle_id");
    expect(fake.queries[event]).toContain("next_public_bundle_id");
    expect(fake.parameters[event]).toEqual([
      "publication-1",
      "provider-product-1",
      "unpublished",
      "published",
      null,
      null,
      null,
      "bundle-1",
      null,
      publishedAt,
    ]);
  });

  it("creates a missing unpublished publication only after locking the provider", async () => {
    const responses = successfulResponses();
    responses[2] = { rows: [] };
    responses.splice(3, 0, { rows: [publicationRow()] });
    const fake = createFakeTransaction(responses);
    const repository =
      createPostgresFcEscStackPublicationTransactionRepository({
        transaction: fake.transaction,
      });

    await repository.publish(publishInput());

    const providerLock = queryIndex(fake.queries, "from private.provider_products");
    const publicationLock = queryIndex(
      fake.queries,
      "from private.provider_product_publications",
    );
    const publicationInsert = queryIndex(
      fake.queries,
      "insert into private.provider_product_publications",
    );
    expect(providerLock).toBeLessThan(publicationLock);
    expect(publicationLock).toBeLessThan(publicationInsert);
    expect(fake.queries[providerLock]).toContain("for update");
    expect(fake.queries[publicationLock]).toContain("for update");
  });

  it("returns changed false for the already bundle-published target without writes", async () => {
    const fake = createFakeTransaction([
      { rows: [{ id: "provider-product-1" }] },
      { rows: [{ id: "structured-source-event-1", revision: 1 }] },
      {
        rows: [
          publicationRow({
            public_bundle_id: "bundle-1",
            publication_status: "published",
          }),
        ],
      },
      { rows: [bundleRow()] },
    ]);
    const repository =
      createPostgresFcEscStackPublicationTransactionRepository({
        transaction: fake.transaction,
      });

    await expect(repository.publish(publishInput())).resolves.toMatchObject({
      publicBundleId: "bundle-1",
      slug: "byfpv-f405-50a-stack",
      changed: false,
    });
    expect(fake.queries).toHaveLength(4);
    expect(
      fake.queries.some((query) => /^(insert|update|delete)\b/i.test(query)),
    ).toBe(false);
  });

  it.each([
    [
      "component target",
      publicationRow({
        public_component_id: "component-1",
        publication_status: "published",
      }),
      "publication-target-conflict",
    ],
    [
      "withdrawn publication",
      publicationRow({
        public_bundle_id: "bundle-old",
        publication_status: "withdrawn",
      }),
      "publication-withdrawn",
    ],
    [
      "unknown publication state",
      publicationRow({ publication_status: "archived" }),
      "invalid-publication-state",
    ],
    [
      "unpublished linked target",
      publicationRow({ public_bundle_id: "bundle-old" }),
      "publication-target-conflict",
    ],
  ] as const)("refuses %s without creating a bundle", async (_, row, code) => {
    const fake = createFakeTransaction([
      { rows: [{ id: "provider-product-1" }] },
      { rows: [{ id: "structured-source-event-1", revision: 1 }] },
      { rows: [row] },
    ]);
    const repository =
      createPostgresFcEscStackPublicationTransactionRepository({
        transaction: fake.transaction,
      });

    await repository.publish(publishInput()).catch((error: unknown) => {
      expectRepositoryError(error, code);
    });
    expect(fake.queries.join(" ")).not.toContain(
      "insert into public.component_bundles",
    );
  });

  it("refuses an absent provider product before any write", async () => {
    const fake = createFakeTransaction([{ rows: [] }]);
    const repository =
      createPostgresFcEscStackPublicationTransactionRepository({
        transaction: fake.transaction,
      });

    await repository.publish(publishInput()).catch((error: unknown) => {
      expectRepositoryError(error, "provider-product-not-found");
    });
    expect(fake.queries).toHaveLength(1);
  });

  it("refuses an existing slug before inserting the bundle", async () => {
    const fake = createFakeTransaction([
      { rows: [{ id: "provider-product-1" }] },
      { rows: [{ id: "structured-source-event-1", revision: 1 }] },
      { rows: [publicationRow()] },
      { rows: [{ id: "bundle-conflict" }] },
    ]);
    const repository =
      createPostgresFcEscStackPublicationTransactionRepository({
        transaction: fake.transaction,
      });

    await repository.publish(publishInput()).catch((error: unknown) => {
      expectRepositoryError(error, "bundle-slug-conflict");
    });
    expect(fake.queries.join(" ")).not.toContain(
      "insert into public.component_bundles",
    );
  });

  it.each([
    ["bundle insert", 4, { code: "XX000", message: "raw stack specs" }, "invalid-bundle-persistence"],
    ["first item", 5, { code: "XX000", message: "raw FC specs" }, "invalid-bundle-persistence"],
    ["second item", 6, { code: "XX000", message: "raw ESC specs" }, "invalid-bundle-persistence"],
    [
      "exact-member constraint",
      7,
      {
        code: "23514",
        constraint: "component_bundles_exact_members_check",
        message: "raw constraint",
      },
      "invalid-bundle-persistence",
    ],
    ["market offer read", 9, { code: "XX000", message: "raw offer" }, "invalid-bundle-persistence"],
    ["publication update", 10, { code: "XX000", message: "raw update" }, "publication-persistence-failed"],
    ["publication event", 11, { code: "XX000", message: "raw event" }, "publication-persistence-failed"],
  ] as const)(
    "stops after %s failure and returns a safe error",
    async (_, failureIndex, failure, expectedCode) => {
      const responses = successfulResponses();
      responses[failureIndex] = { error: failure };
      const fake = createFakeTransaction(responses);
      const repository =
        createPostgresFcEscStackPublicationTransactionRepository({
          transaction: fake.transaction,
        });

      await repository.publish(publishInput()).catch((error: unknown) => {
        expectRepositoryError(error, expectedCode);
        expect((error as Error).message).not.toContain(failure.message);
        expect((error as Error).message).not.toContain("F405");
      });
      expect(fake.executor).toHaveBeenCalledTimes(failureIndex + 1);
    },
  );

  it("maps a concurrent slug unique violation to a safe conflict", async () => {
    const responses = successfulResponses();
    responses[4] = {
      error: {
        code: "23505",
        constraint: "component_bundles_slug_key",
        message: "duplicate contains provider data",
      },
    };
    const fake = createFakeTransaction(responses);
    const repository =
      createPostgresFcEscStackPublicationTransactionRepository({
        transaction: fake.transaction,
      });

    await repository.publish(publishInput()).catch((error: unknown) => {
      expectRepositoryError(error, "bundle-slug-conflict");
      expect((error as Error).message).not.toContain("provider data");
    });
    expect(fake.queries.join(" ")).not.toContain(
      "provider_product_publication_events",
    );
  });

  it("publishes the provider FR offer as one bundle-owned public offer", async () => {
    const responses = successfulResponses();
    responses[9] = {
      rows: [
        {
          provider: "fixture",
          external_product_id: "stack-1",
          offer_scope: "listing",
          provider_variant_id: null,
          country_code: "FR",
          availability_status: "available",
          price_amount: "94.90",
          price_currency: "EUR",
          product_url: "https://byfpv-review-fixtures.invalid/stack",
          affiliate_url: null,
          current_observed_at: publishedAt,
        },
      ],
    };
    responses.splice(10, 0, { rows: [{ id: "bundle-offer-1" }] });
    const fake = createFakeTransaction(responses);
    const repository =
      createPostgresFcEscStackPublicationTransactionRepository({
        transaction: fake.transaction,
      });

    await repository.publish(publishInput());

    const offerInserts = fake.queries
      .map((query, index) =>
        query.includes("insert into public.component_bundle_market_offers")
          ? index
          : -1,
      )
      .filter((index) => index >= 0);

    expect(offerInserts).toHaveLength(1);
    expect(fake.parameters[offerInserts[0] ?? -1]).toEqual([
      "bundle-1",
      "fixture",
      "stack-1",
      "listing",
      null,
      "FR",
      "available",
      "94.90",
      "EUR",
      "https://byfpv-review-fixtures.invalid/stack",
      null,
      publishedAt,
      publishedAt,
      publishedAt,
      publishedAt,
    ]);
  });

  it("preserves provider variant provenance when materializing a variant offer", async () => {
    const responses = successfulResponses();
    responses[9] = {
      rows: [
        {
          provider: "fixture",
          external_product_id: "stack-1",
          offer_scope: "variant",
          provider_variant_id: "33333333-3333-4333-8333-333333333333",
          country_code: "FR",
          availability_status: "available",
          price_amount: "94.90",
          price_currency: "EUR",
          product_url: "https://byfpv-review-fixtures.invalid/stack",
          affiliate_url: null,
          current_observed_at: publishedAt,
        },
      ],
    };
    responses.splice(10, 0, { rows: [{ id: "bundle-offer-variant-1" }] });
    const fake = createFakeTransaction(responses);
    const repository =
      createPostgresFcEscStackPublicationTransactionRepository({
        transaction: fake.transaction,
      });

    await repository.publish(publishInput());

    const offerInsert = fake.queries.findIndex((query) =>
      query.includes("insert into public.component_bundle_market_offers"),
    );
    expect(fake.parameters[offerInsert]).toContain(
      "33333333-3333-4333-8333-333333333333",
    );
  });

  it("uses parameterized values and never touches public components", async () => {
    const fake = createFakeTransaction(successfulResponses());
    const repository =
      createPostgresFcEscStackPublicationTransactionRepository({
        transaction: fake.transaction,
      });

    await repository.publish(publishInput());

    const sqlText = fake.queries.join(" ");
    expect(sqlText).not.toContain("provider-product-1");
    expect(sqlText).not.toContain("byfpv-f405-50a-stack");
    expect(sqlText).not.toContain("BMI270");
    expect(sqlText).not.toMatch(/public\.components\b/);
    expect(sqlText).toContain("private.provider_product_market_offers");
    expect(fake.parameters.flat()).toContain("provider-product-1");
    expect(fake.parameters.flat()).toContain("byfpv-f405-50a-stack");
  });
});

describe("FC ESC stack publication repository factories", () => {
  it.each([
    ["bundle insertion", 4, "invalid-bundle-persistence"],
    ["first item insertion", 5, "invalid-bundle-persistence"],
    ["second item insertion", 6, "invalid-bundle-persistence"],
    ["member constraint", 7, "invalid-bundle-persistence"],
    ["market offer read", 9, "invalid-bundle-persistence"],
    ["publication update", 10, "publication-persistence-failed"],
    ["event insertion", 11, "publication-persistence-failed"],
  ] as const)(
    "rolls back the single autonomous transaction after %s failure",
    async (_, failureIndex, expectedCode) => {
      const responses = successfulResponses();
      responses[failureIndex] = {
        error:
          failureIndex === 7
            ? {
                code: "23514",
                constraint: "component_bundles_exact_members_check",
              }
            : new Error("internal persistence failure"),
      };
      const fake = createFakeTransaction(responses);
      const autonomous = createAutonomousSql(fake);
      const repository = createPostgresFcEscStackPublicationRepository({
        config: { databaseUrl: "postgres://not-contacted.test/byfpv" },
        sql: autonomous.sql,
      });

      await expect(repository.publish(publishInput())).rejects.toMatchObject({
        code: expectedCode,
      });
      expect(autonomous.begin).toHaveBeenCalledOnce();
      expect(autonomous.wasRolledBack()).toBe(true);
      expect(autonomous.end).not.toHaveBeenCalled();
      expect(postgresMocks.connect).not.toHaveBeenCalled();
    },
  );

  it("commits one autonomous transaction on success", async () => {
    const fake = createFakeTransaction(successfulResponses());
    const autonomous = createAutonomousSql(fake);
    const repository = createPostgresFcEscStackPublicationRepository({
      config: { databaseUrl: "postgres://not-contacted.test/byfpv" },
      sql: autonomous.sql,
    });

    await expect(repository.publish(publishInput())).resolves.toMatchObject({
      changed: true,
    });
    expect(autonomous.begin).toHaveBeenCalledOnce();
    expect(autonomous.wasRolledBack()).toBe(false);
    expect(autonomous.end).not.toHaveBeenCalled();
  });

  it("uses the exact bound TransactionSql without connection or nested transaction", async () => {
    const fake = createFakeTransaction(successfulResponses());
    const repository =
      createPostgresFcEscStackPublicationTransactionRepository({
        transaction: fake.transaction,
      });

    await repository.publish(publishInput());

    expect(fake.executor).toHaveBeenCalled();
    expect(fake.begin).not.toHaveBeenCalled();
    expect(fake.end).not.toHaveBeenCalled();
    expect(postgresMocks.connect).not.toHaveBeenCalled();
  });
});
