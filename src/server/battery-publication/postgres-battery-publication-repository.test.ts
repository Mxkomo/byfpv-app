import { beforeEach, describe, expect, it, vi } from "vitest";
import type { JSONValue, Sql, TransactionSql } from "postgres";
import type { BatterySpecifications } from "../../features/catalog/battery-specifications";
import { FPV_PRODUCT_SPEC_EXTRACTOR_VERSION } from "../product-spec-extraction/product-spec-extractor";
import type {
  ProviderProductPublicationRepository,
  ProviderProductPublicationResult,
} from "../provider-product-publication";
import { publishBatteryProviderProduct } from "./battery-publication";
import type { PublishBatteryProviderProductInput } from "./battery-publication-types";
import {
  createPostgresBatteryPublicationRepository,
  createPostgresBatteryPublicationTransactionRepository,
} from "./postgres-battery-publication-repository";

vi.mock("server-only", () => ({}));

const postgresMocks = vi.hoisted(() => ({
  connect: vi.fn(),
}));

vi.mock("postgres", async (importOriginal) => {
  const actual = await importOriginal<typeof import("postgres")>();

  return {
    ...actual,
    default: postgresMocks.connect,
  };
});

const foundationMocks = vi.hoisted(() => {
  const repository: ProviderProductPublicationRepository = {
    getPublicationByProviderProductId: vi.fn(async () => null),
    getPublicationById: vi.fn(async () => null),
    getPublicationHistory: vi.fn(async () => []),
    changePublicationStatus: vi.fn(),
  };

  return {
    repository,
    factory: vi.fn(),
  };
});

vi.mock(
  "../provider-product-publication/postgres-provider-product-publication-repository",
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import("../provider-product-publication/postgres-provider-product-publication-repository")
      >();

    return {
      ...actual,
      createPostgresProviderProductPublicationTransactionRepository(input: {
        transaction: TransactionSql;
      }) {
        foundationMocks.factory(input);
        return foundationMocks.repository;
      },
    };
  },
);

const BATTERY_SPECIFICATIONS: BatterySpecifications = {
  chemistry: "LiPo",
  cell_count: 6,
  capacity_mah: 1300,
  continuous_discharge_c: 120,
  burst_discharge_c: 240,
  connector_type: "XT60",
  battery_weight_grams: 198,
};

type FakeResponse =
  | { rows: readonly unknown[] }
  | { error: unknown };

function createFakeTransaction(responses: readonly FakeResponse[] = []) {
  let responseIndex = 0;
  const queries: string[] = [];
  const parameters: unknown[][] = [];
  const executor = vi.fn(
    (
      strings: TemplateStringsArray,
      ...queryParameters: readonly unknown[]
    ) => {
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

function validSourceRow(overrides: Record<string, unknown> = {}) {
  return {
    id: "provider-product-battery-1",
    review_status: "approved",
    reviewed_category: "battery",
    title: "Tattu R-Line LiPo 6S 1300mAh battery",
    image_url: null,
    classification_category: "battery",
    classification_confidence: "high",
    extraction_extractor_version: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
    extraction_category: "battery",
    extraction_specs: {
      chemistry: { value: "lipo", confidence: "high", evidence: "LiPo" },
      cellCount: { value: 6, confidence: "high", evidence: "6S" },
      capacityMah: {
        value: 1300,
        confidence: "high",
        evidence: "1300mAh",
      },
    },
    ...overrides,
  };
}

function validComponentRow(overrides: Record<string, unknown> = {}) {
  return {
    id: "component-battery-1",
    category_id: "category-battery",
    brand: "Tattu",
    model: "R-Line 6S 1300",
    slug: "tattu-r-line-6s-1300",
    description: null,
    image_url: null,
    specifications: BATTERY_SPECIFICATIONS,
    price_cents: null,
    catalog_status: "active",
    withdrawn_at: null,
    ...overrides,
  };
}

function publicationInput(): PublishBatteryProviderProductInput {
  return {
    providerProductId: "provider-product-battery-1",
    overrides: {
      brand: "Tattu",
      model: "R-Line 6S 1300",
      slug: "tattu-r-line-6s-1300",
      description: null,
      imageUrl: null,
      specifications: BATTERY_SPECIFICATIONS,
    },
    acknowledgedQualityWarnings: [],
  };
}

function publishedResult(): ProviderProductPublicationResult {
  return {
    providerProductId: "provider-product-battery-1",
    publicationId: "publication-1",
    previousStatus: "unpublished",
    currentStatus: "published",
    previousPublicComponentId: null,
    currentPublicComponentId: "component-battery-1",
    changed: true,
    eventId: "event-1",
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(
    foundationMocks.repository.getPublicationByProviderProductId,
  ).mockResolvedValue(null);
  vi.mocked(
    foundationMocks.repository.changePublicationStatus,
  ).mockResolvedValue(publishedResult());
});

describe("postgres battery publication repository", () => {
  it("uses the shared component publication reader", async () => {
    const fake = createFakeTransaction([{ rows: [validSourceRow()] }]);
    const repository = createPostgresBatteryPublicationTransactionRepository({
      transaction: fake.transaction,
    });

    const source = await repository.withTransaction((transaction) =>
      transaction.getBatteryPublicationSource({
        providerProductId: "provider-product-battery-1",
        extractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
      }),
    );

    expect(source?.extraction?.category).toBe("battery");
    expect(fake.queries[0]).toContain("private.provider_products product");
  });

  it("uses the supplied shared Sql for an autonomous transaction", async () => {
    const fake = createFakeTransaction();
    const sql = {
      begin: vi.fn(
        async (
          operation: (transaction: TransactionSql) => Promise<unknown>,
        ) => operation(fake.transaction),
      ),
      end: vi.fn(),
    };
    const repository = createPostgresBatteryPublicationRepository({
      config: { databaseUrl: "postgres://local-test/not-contacted" },
      sql: sql as unknown as Sql,
    });

    await expect(
      repository.withTransaction(async () => "battery-ok"),
    ).resolves.toBe("battery-ok");
    expect(sql.begin).toHaveBeenCalledOnce();
  });

  it("uses the exact supplied TransactionSql", async () => {
    const fake = createFakeTransaction([{ rows: [{ id: "provider-product-battery-1" }] }]);
    const repository = createPostgresBatteryPublicationTransactionRepository({
      transaction: fake.transaction,
    });

    await repository.withTransaction((transaction) =>
      transaction.lockProviderProductForPublication({
        providerProductId: "provider-product-battery-1",
      }),
    );

    expect(fake.executor).toHaveBeenCalledOnce();
    expect(foundationMocks.factory).toHaveBeenCalledWith({
      transaction: fake.transaction,
    });
  });

  it("does not create a second PostgreSQL connection", async () => {
    const fake = createFakeTransaction();
    const repository = createPostgresBatteryPublicationTransactionRepository({
      transaction: fake.transaction,
    });

    await repository.withTransaction(async () => null);

    expect(postgresMocks.connect).not.toHaveBeenCalled();
    expect(fake.begin).not.toHaveBeenCalled();
  });

  it("never closes the supplied Sql", async () => {
    const fake = createFakeTransaction();
    const repository = createPostgresBatteryPublicationTransactionRepository({
      transaction: fake.transaction,
    });

    await repository.withTransaction(async () => null);

    expect(fake.end).not.toHaveBeenCalled();
  });

  it("locks the provider product before a component mutation", async () => {
    const fake = createFakeTransaction([
      { rows: [{ id: "provider-product-battery-1" }] },
      { rows: [validComponentRow()] },
    ]);
    const repository = createPostgresBatteryPublicationTransactionRepository({
      transaction: fake.transaction,
    });

    await repository.withTransaction(async (transaction) => {
      await transaction.lockProviderProductForPublication({
        providerProductId: "provider-product-battery-1",
      });
      await transaction.createPublicComponent({
        categoryId: "category-battery",
        brand: "Tattu",
        model: "R-Line 6S 1300",
        slug: "tattu-r-line-6s-1300",
        description: null,
        imageUrl: null,
        specifications: BATTERY_SPECIFICATIONS,
        priceCents: null,
        catalogStatus: "active",
        withdrawnAt: null,
        createdAt: new Date("2026-07-20T12:00:00.000Z"),
      });
    });

    expect(fake.queries[0]).toContain("for update");
    expect(fake.queries[1]).toContain("insert into public.components");
  });

  it("creates the component and publication through one TransactionSql", async () => {
    const fake = createFakeTransaction([{ rows: [validComponentRow()] }]);
    const repository = createPostgresBatteryPublicationTransactionRepository({
      transaction: fake.transaction,
    });

    await repository.withTransaction(async (transaction) => {
      const component = await transaction.createPublicComponent({
        categoryId: "category-battery",
        brand: "Tattu",
        model: "R-Line 6S 1300",
        slug: "tattu-r-line-6s-1300",
        description: null,
        imageUrl: null,
        specifications: BATTERY_SPECIFICATIONS,
        priceCents: null,
        catalogStatus: "active",
        withdrawnAt: null,
        createdAt: new Date("2026-07-20T12:00:00.000Z"),
      });
      await transaction.publishProviderProduct({
        providerProductId: "provider-product-battery-1",
        publicComponentId: component.id,
        publishedAt: new Date("2026-07-20T12:00:00.000Z"),
        note: null,
      });
    });

    expect(foundationMocks.factory).toHaveBeenCalledWith({
      transaction: fake.transaction,
    });
    expect(
      foundationMocks.repository.changePublicationStatus,
    ).toHaveBeenCalledOnce();
    expect(fake.begin).not.toHaveBeenCalled();
  });

  it("stops subsequent writes when an earlier operation fails", async () => {
    const rawError = new Error("lock failed");
    const fake = createFakeTransaction([{ error: rawError }]);
    const repository = createPostgresBatteryPublicationTransactionRepository({
      transaction: fake.transaction,
    });
    const mutation = vi.fn();

    await expect(
      repository.withTransaction(async (transaction) => {
        await transaction.lockProviderProductForPublication({
          providerProductId: "provider-product-battery-1",
        });
        mutation();
      }),
    ).rejects.toMatchObject({ code: "repository-error" });
    expect(mutation).not.toHaveBeenCalled();
    expect(fake.queries).toHaveLength(1);
  });

  it("always rejects an existing component slug", async () => {
    const fake = createFakeTransaction([
      { rows: [{ id: "provider-product-battery-1" }] },
      { rows: [validSourceRow()] },
      { rows: [{ id: "category-battery", slug: "battery" }] },
      { rows: [{ id: "component-other", slug: "tattu-r-line-6s-1300" }] },
    ]);
    const repository = createPostgresBatteryPublicationTransactionRepository({
      transaction: fake.transaction,
    });

    await expect(
      publishBatteryProviderProduct({
        repository,
        input: publicationInput(),
      }),
    ).rejects.toMatchObject({ code: "slug-conflict" });
    expect(fake.queries.some((query) => query.startsWith("insert"))).toBe(false);
  });

  it("does not exempt a presumed same-component slug", async () => {
    const fake = createFakeTransaction([
      { rows: [{ id: "provider-product-battery-1" }] },
      { rows: [validSourceRow()] },
      { rows: [{ id: "category-battery", slug: "battery" }] },
      {
        rows: [
          {
            id: "component-battery-1",
            slug: "tattu-r-line-6s-1300",
          },
        ],
      },
    ]);
    const repository = createPostgresBatteryPublicationTransactionRepository({
      transaction: fake.transaction,
    });

    await expect(
      publishBatteryProviderProduct({
        repository,
        input: publicationInput(),
      }),
    ).rejects.toMatchObject({ code: "slug-conflict" });
  });

  it("rejects invalid database rows", async () => {
    const fake = createFakeTransaction([
      {
        rows: [
          validSourceRow({
            extraction_specs: {
              chemistry: {
                value: "unknown",
                confidence: "high",
                evidence: "unknown",
              },
            },
          }),
        ],
      },
    ]);
    const repository = createPostgresBatteryPublicationTransactionRepository({
      transaction: fake.transaction,
    });

    await expect(
      repository.withTransaction((transaction) =>
        transaction.getBatteryPublicationSource({
          providerProductId: "provider-product-battery-1",
          extractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
        }),
      ),
    ).rejects.toMatchObject({ code: "invalid-database-data" });
  });

  it("reads the provider market offers but writes none when the provider product has no offer", async () => {
    const fake = createFakeTransaction([
      { rows: [{ id: "provider-product-battery-1" }] },
      { rows: [validSourceRow()] },
      { rows: [{ id: "category-battery", slug: "battery" }] },
      { rows: [] },
      { rows: [validComponentRow()] },
      { rows: [] },
    ]);
    const repository = createPostgresBatteryPublicationTransactionRepository({
      transaction: fake.transaction,
    });

    await publishBatteryProviderProduct({
      repository,
      input: publicationInput(),
      clock: { now: () => new Date("2026-07-20T12:00:00.000Z") },
    });

    expect(fake.queries.join(" ")).toContain(
      "private.provider_product_market_offers",
    );
    expect(fake.queries.join(" ")).not.toContain(
      "insert into public.component_market_offers",
    );
    expect(fake.json).toHaveBeenCalledWith(BATTERY_SPECIFICATIONS);
  });
});
