import {
  beforeEach,
  describe,
  expect,
  expectTypeOf,
  it,
  vi,
} from "vitest";
import type { JSONValue, Sql, TransactionSql } from "postgres";
import {
  FrameSpecificationsSchema,
  type FrameSpecifications,
} from "../../features/catalog/frame-specifications";
import {
  MotorSpecificationsSchema,
  type MotorSpecifications,
} from "../../features/catalog/motor-specifications";
import {
  PropellerSpecificationsSchema,
  type PropellerSpecifications,
} from "../../features/catalog/propeller-specifications";
import {
  FramePublicationError,
} from "../frame-publication/frame-publication-errors";
import {
  publishFrameProviderProduct,
} from "../frame-publication/frame-publication";
import {
  createPostgresFramePublicationRepository,
  createPostgresFramePublicationTransactionRepository,
} from "../frame-publication/postgres-frame-publication-repository";
import {
  parseFramePublicationExtractionSpecifications,
  parseFramePublicationPublicSpecifications,
} from "../frame-publication/postgres-frame-publication-mappers";
import type {
  FramePublicationRepository,
} from "../frame-publication/frame-publication-types";
import {
  publishMotorProviderProduct,
} from "../motor-publication/motor-publication";
import {
  MotorPublicationError,
} from "../motor-publication/motor-publication-errors";
import {
  createPostgresMotorPublicationRepository,
  createPostgresMotorPublicationTransactionRepository,
} from "../motor-publication/postgres-motor-publication-repository";
import {
  parseMotorPublicationExtractionSpecifications,
  parseMotorPublicationPublicSpecifications,
} from "../motor-publication/postgres-motor-publication-mappers";
import type {
  MotorPublicationRepository,
} from "../motor-publication/motor-publication-types";
import {
  publishPropellerProviderProduct,
} from "../propeller-publication/propeller-publication";
import {
  createPostgresPropellerPublicationRepository,
  createPostgresPropellerPublicationTransactionRepository,
} from "../propeller-publication/postgres-propeller-publication-repository";
import {
  parsePropellerPublicationExtractionSpecifications,
  parsePropellerPublicationPublicSpecifications,
} from "../propeller-publication/postgres-propeller-publication-mappers";
import type {
  PropellerPublicationRepository,
} from "../propeller-publication/propeller-publication-types";
import {
  ComponentPublicationDomainError,
} from "./component-publication-errors";
import type {
  ComponentPublicationPublicComponentInsert,
} from "./component-publication-types";
import {
  toComponentPublicationCategoryFromPostgresRow,
  toComponentPublicationComponentFromPostgresRow,
  toComponentPublicationProviderSourceFromPostgresRow,
} from "./postgres-component-publication-mappers";
import {
  createPostgresComponentPublicationRepository,
  createPostgresComponentPublicationTransactionRepository,
} from "./postgres-component-publication-repository";
import type {
  CreatePostgresComponentPublicationSourceReaderOptions,
  PostgresComponentPublicationSourceReader,
} from "./postgres-component-publication-source-reader";
import type {
  ComponentPublicationComponentRow,
  ComponentPublicationProviderSourceRow,
  PostgresComponentPublicationRepositoryConfiguration,
  PostgresComponentPublicationTransaction,
} from "./postgres-component-publication-types";

vi.mock("server-only", () => ({}));

const sourceReaderMocks = vi.hoisted(() => {
  let replacement:
    | PostgresComponentPublicationSourceReader
    | undefined;

  return {
    factory:
      vi.fn<
        (
          options: CreatePostgresComponentPublicationSourceReaderOptions,
        ) => void
      >(),
    replace(reader: PostgresComponentPublicationSourceReader) {
      replacement = reader;
    },
    takeReplacement() {
      const reader = replacement;
      replacement = undefined;
      return reader;
    },
    reset() {
      replacement = undefined;
    },
  };
});

vi.mock(
  "./postgres-component-publication-source-reader",
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import("./postgres-component-publication-source-reader")
      >();

    return {
      ...actual,
      createPostgresComponentPublicationSourceReader(
        options: Parameters<
          typeof actual.createPostgresComponentPublicationSourceReader
        >[0],
      ) {
        sourceReaderMocks.factory(options);

        return sourceReaderMocks.takeReplacement() ??
          actual.createPostgresComponentPublicationSourceReader(options);
      },
    };
  },
);

beforeEach(() => {
  sourceReaderMocks.factory.mockClear();
  sourceReaderMocks.reset();
});

type TestSpecifications = {
  value: number;
};

type TestTransaction = PostgresComponentPublicationTransaction<
  "frame",
  TestSpecifications
>;

class TestPublicationError extends ComponentPublicationDomainError {
  readonly code:
    | "invalid-database-data"
    | "slug-conflict"
    | "insert-failed"
    | "repository-error";

  constructor(code: TestPublicationError["code"], message: string) {
    super(message);
    this.name = "TestPublicationError";
    this.code = code;
  }
}

const messages = {
  transaction: "Transaction impossible.",
  lockProviderProduct: "Verrouillage impossible.",
  readSource: "Lecture source impossible.",
  readCategory: "Lecture catégorie impossible.",
  readSlugConflict: "Lecture slug impossible.",
  createComponent: "Création composant impossible.",
  invalidSource: "Source PostgreSQL invalide.",
  incompleteClassification: "Classification PostgreSQL incomplète.",
  incompleteExtraction: "Extraction PostgreSQL incomplète.",
  sourceIdentityMismatch: "Identité PostgreSQL incohérente.",
  invalidCategory: "Catégorie PostgreSQL invalide.",
  invalidSlugConflict: "Slug PostgreSQL invalide.",
  invalidComponent: "Composant PostgreSQL invalide.",
} as const;

const configuration = {
  category: "frame",
  parsePublicSpecifications(value) {
    if (
      typeof value !== "object" ||
      value === null ||
      !("value" in value) ||
      typeof value.value !== "number"
    ) {
      throw new TestPublicationError(
        "invalid-database-data",
        "Spécifications invalides.",
      );
    }

    return { value: value.value };
  },
  messages,
  errors: {
    invalidDatabaseData(message) {
      return new TestPublicationError("invalid-database-data", message);
    },
    slugConflict() {
      return new TestPublicationError("slug-conflict", "Conflit de slug.");
    },
    componentInsertFailed() {
      return new TestPublicationError("insert-failed", "Insert absent.");
    },
    toSafeError(error, message) {
      return error instanceof TestPublicationError
        ? error
        : new TestPublicationError("repository-error", message);
    },
  },
  createCategoryTransaction({ commonTransaction }) {
    return commonTransaction;
  },
} satisfies PostgresComponentPublicationRepositoryConfiguration<
  "frame",
  TestSpecifications,
  TestTransaction
>;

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
  const transaction = Object.assign(executor, { json, begin });

  return {
    transaction: transaction as unknown as TransactionSql,
    executor,
    json,
    begin,
    queries,
    parameters,
  };
}

function validSourceRow(
  overrides: Partial<ComponentPublicationProviderSourceRow> = {},
): ComponentPublicationProviderSourceRow {
  return {
    id: "provider-product-1",
    review_status: "approved",
    reviewed_category: "frame",
    title: "ByFPV frame",
    image_url: null,
    classification_category: "frame",
    classification_confidence: "high",
    extraction_extractor_version: "extractor-v1",
    extraction_category: "frame",
    extraction_specs: {
      wheelbaseMm: {
        value: 225,
        confidence: "high",
        evidence: "225mm",
      },
    },
    ...overrides,
  };
}

function validComponentRow(
  overrides: Partial<ComponentPublicationComponentRow> = {},
): ComponentPublicationComponentRow {
  return {
    id: "component-1",
    category_id: "category-frame",
    brand: "ByFPV",
    model: "F225",
    slug: "byfpv-f225",
    description: null,
    image_url: null,
    specifications: { value: 225 },
    price_cents: null,
    catalog_status: "active",
    withdrawn_at: null,
    ...overrides,
  };
}

function mapSource(
  row: ComponentPublicationProviderSourceRow,
  expectedProviderProductId?: string,
) {
  return toComponentPublicationProviderSourceFromPostgresRow({
    row,
    expectedProviderProductId,
    errors: configuration.errors,
    messages,
  });
}

function createBoundTestRepository(fake: ReturnType<typeof createFakeTransaction>) {
  return createPostgresComponentPublicationTransactionRepository({
    transaction: fake.transaction,
    configuration,
  });
}

function componentInsert(): ComponentPublicationPublicComponentInsert<TestSpecifications> {
  return {
    categoryId: "category-frame",
    brand: "ByFPV",
    model: "F225",
    slug: "byfpv-f225",
    description: null,
    imageUrl: null,
    specifications: { value: 225 },
    priceCents: null,
    catalogStatus: "active",
    withdrawnAt: null,
    createdAt: new Date("2026-07-19T12:00:00.000Z"),
  };
}

const frameSpecifications: FrameSpecifications = {
  wheelbase_mm: 225,
  max_prop_size_inches: 5,
  motor_mount_patterns_mm: ["16x16"],
  stack_mount_patterns_mm: ["20x20"],
  camera_widths_mm: [19],
  frame_weight_grams: 118,
  frame_format: "freestyle-x",
  digital_vtx_mount_patterns_mm: null,
};

const motorSpecifications: MotorSpecifications = {
  stator_width_mm: 22,
  stator_height_mm: 7,
  kv: 1950,
  mount_pattern_mm: "16x16",
  propeller_mount_type: "shaft",
  shaft_diameter_mm: 5,
  motor_weight_grams: 32,
  min_battery_cells: 4,
  max_battery_cells: 6,
};

const propellerSpecifications: PropellerSpecifications = {
  diameter_inches: 5,
  pitch_inches: 4.3,
  blade_count: 3,
  shaft_hole_mm: 5,
  hub_thickness_mm: 6,
  material: "polycarbonate",
  mount_type: "t-mount",
  propeller_weight_grams: 4.2,
};

describe("generic PostgreSQL component publication source and mappers", () => {
  it("maps a complete provider source", () => {
    expect(mapSource(validSourceRow())).toEqual({
      providerProduct: {
        id: "provider-product-1",
        reviewStatus: "approved",
        reviewedCategory: "frame",
        title: "ByFPV frame",
        imageUrl: null,
        classification: { category: "frame", confidence: "high" },
      },
      extraction: {
        extractorVersion: "extractor-v1",
        category: "frame",
        specifications: {
          wheelbaseMm: {
            value: 225,
            confidence: "high",
            evidence: "225mm",
          },
        },
      },
    });
  });

  it("maps a provider source without extraction", () => {
    const source = mapSource(
      validSourceRow({
        extraction_extractor_version: null,
        extraction_category: null,
        extraction_specs: null,
      }),
    );

    expect(source.extraction).toBeNull();
  });

  it("rejects a partial classification", () => {
    expect(() =>
      mapSource(validSourceRow({ classification_confidence: null })),
    ).toThrowError(
      new TestPublicationError(
        "invalid-database-data",
        "Classification PostgreSQL incomplète.",
      ),
    );
  });

  it("rejects a partial extraction", () => {
    expect(() =>
      mapSource(validSourceRow({ extraction_specs: null })),
    ).toThrowError(
      new TestPublicationError(
        "invalid-database-data",
        "Extraction PostgreSQL incomplète.",
      ),
    );
  });

  it("rejects an invalid canonical category", () => {
    expect(() =>
      mapSource(validSourceRow({ extraction_category: "not-a-category" })),
    ).toThrowError(
      new TestPublicationError(
        "invalid-database-data",
        "Source PostgreSQL invalide.",
      ),
    );
  });

  it("keeps extraction specifications unknown until a category parser runs", () => {
    const rawSpecifications = ["unparsed", { nested: true }];
    const source = mapSource(
      validSourceRow({ extraction_specs: rawSpecifications }),
    );

    expect(source.extraction?.specifications).toBe(rawSpecifications);
  });

  it("uses the canonical current structured-source extraction", async () => {
    const fake = createFakeTransaction([{ rows: [validSourceRow()] }]);
    const repository = createBoundTestRepository(fake);

    await repository.withTransaction((transaction) =>
      transaction.getProviderProductPublicationSource({
        providerProductId: "provider-product-1",
        extractorVersion: "extractor-v1",
      }),
    );

    expect(fake.queries[0]).toContain(
      "extraction.id = source.current_extraction_id",
    );
    expect(fake.queries[0]).toContain(
      "extraction.extraction_origin = 'structured-source'",
    );
    expect(fake.queries[0]).not.toContain("order by spec.extracted_at desc");
    expect(fake.parameters[0]).toContain("provider-product-1");
    expect(fake.parameters[0]).toContain("extractor-v1");
  });

  it("rejects a source identity different from the requested product", () => {
    expect(() =>
      mapSource(validSourceRow(), "provider-product-2"),
    ).toThrowError(
      new TestPublicationError(
        "invalid-database-data",
        "Identité PostgreSQL incohérente.",
      ),
    );
  });

  it("maps a valid public category", () => {
    expect(
      toComponentPublicationCategoryFromPostgresRow({
        row: { id: "category-frame", slug: "frame" },
        expectedCategory: "frame",
        errors: configuration.errors,
        messages,
      }),
    ).toEqual({ id: "category-frame", slug: "frame" });
  });

  it("maps a valid common component through the category parser", () => {
    expect(
      toComponentPublicationComponentFromPostgresRow({
        row: validComponentRow(),
        parsePublicSpecifications: configuration.parsePublicSpecifications,
        errors: configuration.errors,
        messages,
      }),
    ).toMatchObject({
      id: "component-1",
      specifications: { value: 225 },
      priceCents: null,
      catalogStatus: "active",
      withdrawnAt: null,
    });
  });
});

describe("generic PostgreSQL component insert and slug handling", () => {
  it("inserts every common public component field exactly once", async () => {
    const fake = createFakeTransaction([{ rows: [validComponentRow()] }]);
    const repository = createBoundTestRepository(fake);

    await repository.withTransaction((transaction) =>
      transaction.createPublicComponent(componentInsert()),
    );

    expect(fake.parameters[0]).toEqual([
      "category-frame",
      "ByFPV",
      "F225",
      "byfpv-f225",
      null,
      null,
      { value: 225 },
      null,
      "active",
      null,
      new Date("2026-07-19T12:00:00.000Z"),
      new Date("2026-07-19T12:00:00.000Z"),
    ]);
  });

  it("passes validated specifications through the JSONB serializer", async () => {
    const fake = createFakeTransaction([{ rows: [validComponentRow()] }]);
    const repository = createBoundTestRepository(fake);
    const input = componentInsert();

    await repository.withTransaction((transaction) =>
      transaction.createPublicComponent(input),
    );

    expect(fake.json).toHaveBeenCalledWith(input.specifications);
  });

  it("preserves a null public price", async () => {
    const fake = createFakeTransaction([{ rows: [validComponentRow()] }]);

    const component = await createBoundTestRepository(fake).withTransaction(
      (transaction) => transaction.createPublicComponent(componentInsert()),
    );

    expect(component.priceCents).toBeNull();
    expect(fake.parameters[0]).toContain(null);
  });

  it("preserves the active catalog status", async () => {
    const fake = createFakeTransaction([{ rows: [validComponentRow()] }]);

    const component = await createBoundTestRepository(fake).withTransaction(
      (transaction) => transaction.createPublicComponent(componentInsert()),
    );

    expect(component.catalogStatus).toBe("active");
    expect(fake.parameters[0]).toContain("active");
  });

  it("preserves a null withdrawn timestamp", async () => {
    const fake = createFakeTransaction([{ rows: [validComponentRow()] }]);

    const component = await createBoundTestRepository(fake).withTransaction(
      (transaction) => transaction.createPublicComponent(componentInsert()),
    );

    expect(component.withdrawnAt).toBeNull();
  });

  it("rejects a missing inserted row", async () => {
    const fake = createFakeTransaction([{ rows: [] }]);

    await expect(
      createBoundTestRepository(fake).withTransaction((transaction) =>
        transaction.createPublicComponent(componentInsert()),
      ),
    ).rejects.toMatchObject({ code: "insert-failed" });
  });

  it("maps components_slug_key to slug-conflict", async () => {
    const fake = createFakeTransaction([
      {
        error: { code: "23505", constraint: "components_slug_key" },
      },
    ]);

    await expect(
      createBoundTestRepository(fake).withTransaction((transaction) =>
        transaction.createPublicComponent(componentInsert()),
      ),
    ).rejects.toMatchObject({ code: "slug-conflict" });
  });

  it("sanitizes another PostgreSQL unique violation as repository-error", async () => {
    const fake = createFakeTransaction([
      {
        error: {
          code: "23505",
          constraint: "provider_products_external_id_key",
          detail: "postgres://user:secret@remote.example SQL",
        },
      },
    ]);

    await expect(
      createBoundTestRepository(fake).withTransaction((transaction) =>
        transaction.createPublicComponent(componentInsert()),
      ),
    ).rejects.toEqual(
      new TestPublicationError(
        "repository-error",
        "Création composant impossible.",
      ),
    );
  });
});

describe("publishComponentMarketOffers", () => {
  const publishedAt = new Date("2026-08-06T10:00:00.000Z");
  const marketOfferInput = {
    providerProductId: "provider-product-1",
    publicComponentId: "component-1",
    publishedAt,
  };

  it("materializes the provider FR offer as a public component offer", async () => {
    const fake = createFakeTransaction([
      {
        rows: [
          {
            provider: "fixture",
            external_product_id: "frame-1",
            offer_scope: "listing",
            provider_variant_id: null,
            country_code: "FR",
            availability_status: "available",
            price_amount: "59.90",
            price_currency: "EUR",
            product_url: "https://byfpv-review-fixtures.invalid/frame",
            affiliate_url: null,
            current_observed_at: publishedAt,
          },
        ],
      },
      { rows: [{ id: "component-offer-1" }] },
    ]);

    await createBoundTestRepository(fake).withTransaction((transaction) =>
      transaction.publishComponentMarketOffers!(marketOfferInput),
    );

    const offerInsertIndex = fake.queries.findIndex((query) =>
      query.includes("insert into public.component_market_offers"),
    );

    expect(offerInsertIndex).toBeGreaterThanOrEqual(0);
    expect(fake.parameters[offerInsertIndex]).toEqual([
      "component-1",
      "fixture",
      "frame-1",
      "listing",
      null,
      "FR",
      "available",
      "59.90",
      "EUR",
      "https://byfpv-review-fixtures.invalid/frame",
      null,
      publishedAt,
      publishedAt,
      publishedAt,
      publishedAt,
    ]);
  });

  it("does not fail and inserts nothing when no offer exists for the provider product", async () => {
    const fake = createFakeTransaction([{ rows: [] }]);

    await createBoundTestRepository(fake).withTransaction((transaction) =>
      transaction.publishComponentMarketOffers!(marketOfferInput),
    );

    expect(
      fake.queries.some((query) =>
        query.includes("insert into public.component_market_offers"),
      ),
    ).toBe(false);
  });

  it("rejects an invalid offer source instead of inserting it", async () => {
    const fake = createFakeTransaction([
      {
        rows: [
          {
            provider: "fixture",
            external_product_id: "frame-1",
            offer_scope: "listing",
            provider_variant_id: null,
            country_code: "FR",
            availability_status: "available",
            price_amount: "not-a-number",
            price_currency: "EUR",
            product_url: null,
            affiliate_url: null,
            current_observed_at: publishedAt,
          },
        ],
      },
    ]);

    await expect(
      createBoundTestRepository(fake).withTransaction((transaction) =>
        transaction.publishComponentMarketOffers!(marketOfferInput),
      ),
    ).rejects.toMatchObject({ code: "invalid-database-data" });
  });

  it("surfaces a repository-error when the offer read fails", async () => {
    const fake = createFakeTransaction([
      { error: { code: "XX000", message: "raw offer read failure" } },
    ]);

    await expect(
      createBoundTestRepository(fake).withTransaction((transaction) =>
        transaction.publishComponentMarketOffers!(marketOfferInput),
      ),
    ).rejects.toMatchObject({ code: "repository-error" });
  });

  it("uses parameterized values and reads from the private offers table", async () => {
    const fake = createFakeTransaction([
      { rows: [] },
    ]);

    await createBoundTestRepository(fake).withTransaction((transaction) =>
      transaction.publishComponentMarketOffers!(marketOfferInput),
    );

    const sqlText = fake.queries.join(" ");
    expect(sqlText).toContain("private.provider_product_market_offers");
    expect(fake.parameters.flat()).toContain("provider-product-1");
  });
});

describe("generic PostgreSQL component publication factories", () => {
  it("runs the autonomous factory through sql.begin", async () => {
    const fake = createFakeTransaction();
    const sql = {
      begin: vi.fn(
        async (
          operation: (transaction: TransactionSql) => Promise<unknown>,
        ) => operation(fake.transaction),
      ),
    };
    const repository = createPostgresComponentPublicationRepository({
      config: { databaseUrl: "postgres://local-test/not-contacted" },
      configuration,
      sql: sql as unknown as Sql,
    });

    await expect(
      repository.withTransaction(async () => "autonomous-ok"),
    ).resolves.toBe("autonomous-ok");
    expect(sql.begin).toHaveBeenCalledOnce();
  });

  it("runs the transaction-bound factory directly", async () => {
    const fake = createFakeTransaction();

    await expect(
      createBoundTestRepository(fake).withTransaction(
        async () => "transaction-bound-ok",
      ),
    ).resolves.toBe("transaction-bound-ok");
  });

  it("does not start a nested transaction in transaction-bound mode", async () => {
    const fake = createFakeTransaction();

    await createBoundTestRepository(fake).withTransaction(async () => null);

    expect(fake.begin).not.toHaveBeenCalled();
  });

  it("uses the exact supplied TransactionSql for common operations", async () => {
    const fake = createFakeTransaction([
      { rows: [{ id: "provider-product-1" }] },
    ]);

    await createBoundTestRepository(fake).withTransaction((transaction) =>
      transaction.lockProviderProductForPublication({
        providerProductId: "provider-product-1",
      }),
    );

    expect(fake.executor).toHaveBeenCalledOnce();
  });

  it("sanitizes an error before the autonomous callback starts", async () => {
    const operation = vi.fn(async () => null);
    const sql = {
      begin: vi.fn(async () => {
        throw new Error(
          "postgres://user:secret@remote.example SQL begin failed",
        );
      }),
    };
    const repository = createPostgresComponentPublicationRepository({
      config: { databaseUrl: "postgres://local-test/not-contacted" },
      configuration,
      sql: sql as unknown as Sql,
    });

    await expect(repository.withTransaction(operation)).rejects.toEqual(
      new TestPublicationError("repository-error", "Transaction impossible."),
    );
    expect(operation).not.toHaveBeenCalled();
  });

  it("sanitizes an unknown error raised during the callback", async () => {
    const fake = createFakeTransaction();

    await expect(
      createBoundTestRepository(fake).withTransaction(async () => {
        throw new Error(
          "postgres://user:secret@remote.example SQL callback failed",
        );
      }),
    ).rejects.toEqual(
      new TestPublicationError("repository-error", "Transaction impossible."),
    );
  });

  it("preserves only genuine nominal errors trusted by each category", async () => {
    const fake = createFakeTransaction();
    const trustedTestError = new TestPublicationError(
      "slug-conflict",
      "Conflit de slug sûr.",
    );
    const foreignFrameError = new FramePublicationError(
      "slug-conflict",
      "Conflit frame sûr.",
    );

    await expect(
      createBoundTestRepository(fake).withTransaction(async () => {
        throw trustedTestError;
      }),
    ).rejects.toBe(trustedTestError);
    await expect(
      createBoundTestRepository(fake).withTransaction(async () => {
        throw foreignFrameError;
      }),
    ).rejects.toEqual(
      new TestPublicationError("repository-error", "Transaction impossible."),
    );

    const motorRepository =
      createPostgresMotorPublicationTransactionRepository({
        transaction: fake.transaction,
      });
    const trustedMotorError = new MotorPublicationError(
      "slug-conflict",
      "Conflit moteur sûr.",
    );

    await expect(
      motorRepository.withTransaction(async () => {
        throw trustedMotorError;
      }),
    ).rejects.toBe(trustedMotorError);
    await expect(
      motorRepository.withTransaction(async () => {
        throw foreignFrameError;
      }),
    ).rejects.toEqual(
      new MotorPublicationError(
        "repository-error",
        "Transaction de publication moteur impossible.",
      ),
    );

    const frameRepository =
      createPostgresFramePublicationTransactionRepository({
        transaction: fake.transaction,
      });

    await expect(
      frameRepository.withTransaction(async () => {
        throw foreignFrameError;
      }),
    ).rejects.toBe(foreignFrameError);
    await expect(
      frameRepository.withTransaction(async () => {
        throw trustedMotorError;
      }),
    ).rejects.toEqual(
      new FramePublicationError(
        "repository-error",
        "Transaction de publication frame impossible.",
      ),
    );
  });

  it("sanitizes an error spoofed by name and code", async () => {
    const fake = createFakeTransaction();
    const spoofed = Object.assign(
      new Error("postgres://user:secret@remote.example SQL"),
      { name: "FramePublicationError", code: "slug-conflict" },
    );

    await expect(
      createBoundTestRepository(fake).withTransaction(async () => {
        throw spoofed;
      }),
    ).rejects.toEqual(
      new TestPublicationError("repository-error", "Transaction impossible."),
    );
  });
});

describe("historical transaction context source reader delegation", () => {
  it("constructs the shared reader with the exact TransactionSql", async () => {
    const fake = createFakeTransaction();

    await createBoundTestRepository(fake).withTransaction(async () => null);

    expect(sourceReaderMocks.factory).toHaveBeenCalledOnce();
    expect(sourceReaderMocks.factory.mock.calls[0]?.[0].sql).toBe(
      fake.transaction,
    );
  });

  it("delegates the historical source method to the shared reader", async () => {
    const read = vi.fn();
    sourceReaderMocks.replace({
      async getProviderProductPublicationSource(input) {
        read(input);
        return null;
      },
    });
    const fake = createFakeTransaction();

    await createBoundTestRepository(fake).withTransaction((transaction) =>
      transaction.getProviderProductPublicationSource({
        providerProductId: "provider-product-1",
        extractorVersion: "extractor-v1",
      }),
    );

    expect(read).toHaveBeenCalledOnce();
  });

  it("preserves providerProductId when delegating to the reader", async () => {
    const read = vi.fn();
    sourceReaderMocks.replace({
      async getProviderProductPublicationSource(input) {
        read(input);
        return null;
      },
    });
    const fake = createFakeTransaction();

    await createBoundTestRepository(fake).withTransaction((transaction) =>
      transaction.getProviderProductPublicationSource({
        providerProductId: "provider-product-exact",
        extractorVersion: "extractor-v1",
      }),
    );

    expect(read).toHaveBeenCalledWith(
      expect.objectContaining({
        providerProductId: "provider-product-exact",
      }),
    );
  });

  it("preserves extractorVersion when delegating to the reader", async () => {
    const read = vi.fn();
    sourceReaderMocks.replace({
      async getProviderProductPublicationSource(input) {
        read(input);
        return null;
      },
    });
    const fake = createFakeTransaction();

    await createBoundTestRepository(fake).withTransaction((transaction) =>
      transaction.getProviderProductPublicationSource({
        providerProductId: "provider-product-1",
        extractorVersion: "extractor-exact",
      }),
    );

    expect(read).toHaveBeenCalledWith(
      expect.objectContaining({
        extractorVersion: "extractor-exact",
      }),
    );
  });

  it("returns the shared reader source by identity", async () => {
    const source = mapSource(validSourceRow());
    sourceReaderMocks.replace({
      async getProviderProductPublicationSource() {
        return source;
      },
    });
    const fake = createFakeTransaction();

    const result = await createBoundTestRepository(fake).withTransaction(
      (transaction) =>
        transaction.getProviderProductPublicationSource({
          providerProductId: "provider-product-1",
          extractorVersion: "extractor-v1",
        }),
    );

    expect(result).toBe(source);
  });

  it("preserves a null result from the shared reader", async () => {
    sourceReaderMocks.replace({
      async getProviderProductPublicationSource() {
        return null;
      },
    });
    const fake = createFakeTransaction();

    const result = await createBoundTestRepository(fake).withTransaction(
      (transaction) =>
        transaction.getProviderProductPublicationSource({
          providerProductId: "provider-product-1",
          extractorVersion: "extractor-v1",
        }),
    );

    expect(result).toBeNull();
  });

  it("preserves a nominal reader error by identity", async () => {
    const readerError = new TestPublicationError(
      "invalid-database-data",
      "Source PostgreSQL invalide.",
    );
    sourceReaderMocks.replace({
      async getProviderProductPublicationSource() {
        throw readerError;
      },
    });
    const fake = createFakeTransaction();

    await expect(
      createBoundTestRepository(fake).withTransaction((transaction) =>
        transaction.getProviderProductPublicationSource({
          providerProductId: "provider-product-1",
          extractorVersion: "extractor-v1",
        }),
      ),
    ).rejects.toBe(readerError);
  });

  it("keeps the autonomous repository transaction around the shared reader", async () => {
    const fake = createFakeTransaction();
    const sql = {
      begin: vi.fn(
        async (
          operation: (transaction: TransactionSql) => Promise<unknown>,
        ) => operation(fake.transaction),
      ),
    };
    const repository = createPostgresComponentPublicationRepository({
      config: { databaseUrl: "postgres://local-test/not-contacted" },
      configuration,
      sql: sql as unknown as Sql,
    });

    await repository.withTransaction(async () => null);

    expect(sql.begin).toHaveBeenCalledOnce();
    expect(sourceReaderMocks.factory.mock.calls[0]?.[0].sql).toBe(
      fake.transaction,
    );
  });

  it("keeps historical writes on the TransactionSql supplied to the reader", async () => {
    const fake = createFakeTransaction([{ rows: [validComponentRow()] }]);

    await createBoundTestRepository(fake).withTransaction((transaction) =>
      transaction.createPublicComponent(componentInsert()),
    );

    expect(sourceReaderMocks.factory.mock.calls[0]?.[0].sql).toBe(
      fake.transaction,
    );
    expect(fake.queries).toHaveLength(1);
    expect(fake.queries[0]).toContain("insert into public.components");
  });

  it("uses one shared reader and one source query without a concurrent copy", async () => {
    const fake = createFakeTransaction([{ rows: [validSourceRow()] }]);

    await createBoundTestRepository(fake).withTransaction((transaction) =>
      transaction.getProviderProductPublicationSource({
        providerProductId: "provider-product-1",
        extractorVersion: "extractor-v1",
      }),
    );

    expect(sourceReaderMocks.factory).toHaveBeenCalledOnce();
    expect(fake.executor).toHaveBeenCalledOnce();
    expect(fake.queries).toHaveLength(1);
  });
});

describe("category PostgreSQL publication facades", () => {
  it("uses the common transaction context for frame", async () => {
    const fake = createFakeTransaction([{ rows: [validSourceRow()] }]);
    const repository = createPostgresFramePublicationTransactionRepository({
      transaction: fake.transaction,
    });

    const source = await repository.withTransaction((transaction) =>
      transaction.getFramePublicationSource({
        providerProductId: "provider-product-1",
        extractorVersion: "extractor-v1",
      }),
    );

    expect(source?.extraction?.category).toBe("frame");
    expect(fake.queries[0]).toContain("private.provider_products product");
  });

  it("uses the common transaction context for motor", async () => {
    const fake = createFakeTransaction([
      {
        rows: [
          validSourceRow({
            reviewed_category: "motor",
            classification_category: "motor",
            extraction_category: "motor",
            extraction_specs: {
              kv: { value: 1950, confidence: "high", evidence: "1950KV" },
            },
          }),
        ],
      },
    ]);
    const repository = createPostgresMotorPublicationTransactionRepository({
      transaction: fake.transaction,
    });

    const source = await repository.withTransaction((transaction) =>
      transaction.getMotorPublicationSource({
        providerProductId: "provider-product-1",
        extractorVersion: "extractor-v1",
      }),
    );

    expect(source?.extraction?.category).toBe("motor");
    expect(fake.queries[0]).toContain("private.provider_products product");
  });

  it("uses the common transaction context for propeller readiness", async () => {
    const fake = createFakeTransaction([
      {
        rows: [
          validSourceRow({
            reviewed_category: "propeller",
            classification_category: "propeller",
            extraction_category: "propeller",
            extraction_specs: {
              diameterIn: {
                value: 5,
                confidence: "high",
                evidence: "5 inch",
              },
            },
          }),
        ],
      },
    ]);
    const repository = createPostgresPropellerPublicationTransactionRepository({
      config: { databaseUrl: "postgres://local-test/not-contacted" },
      transaction: fake.transaction,
    });

    const source = await repository.withTransaction((transaction) =>
      transaction.readinessRepository.getPropellerReadinessSource({
        providerProductId: "provider-product-1",
        extractorVersion: "extractor-v1",
      }),
    );

    expect(source?.extraction?.category).toBe("propeller");
    expect(fake.queries[0]).toContain("private.provider_products product");
  });

  it("uses the exact frame extraction parser", () => {
    expect(
      parseFramePublicationExtractionSpecifications({
        wheelbaseMm: {
          value: 225,
          confidence: "high",
          evidence: "225mm",
        },
      }),
    ).toEqual({
      wheelbaseMm: {
        value: 225,
        confidence: "high",
        evidence: "225mm",
      },
    });
  });

  it("uses the exact motor extraction parser", () => {
    expect(
      parseMotorPublicationExtractionSpecifications({
        kv: { value: 1950, confidence: "high", evidence: "1950KV" },
      }),
    ).toEqual({
      kv: { value: 1950, confidence: "high", evidence: "1950KV" },
    });
  });

  it("uses the exact propeller extraction parser", () => {
    expect(
      parsePropellerPublicationExtractionSpecifications({
        bladeCount: { value: 3, confidence: "high", evidence: "3 blades" },
      }),
    ).toEqual({
      bladeCount: { value: 3, confidence: "high", evidence: "3 blades" },
    });
  });

  it("uses FrameSpecificationsSchema for public specifications", () => {
    expect(parseFramePublicationPublicSpecifications(frameSpecifications)).toEqual(
      FrameSpecificationsSchema.parse(frameSpecifications),
    );
  });

  it("uses MotorSpecificationsSchema for public specifications", () => {
    expect(parseMotorPublicationPublicSpecifications(motorSpecifications)).toEqual(
      MotorSpecificationsSchema.parse(motorSpecifications),
    );
  });

  it("uses PropellerSpecificationsSchema for public specifications", () => {
    expect(
      parsePropellerPublicationPublicSpecifications(propellerSpecifications),
    ).toEqual(PropellerSpecificationsSchema.parse(propellerSpecifications));
  });

  it("keeps all autonomous historical factories available", () => {
    expect(createPostgresFramePublicationRepository).toBeTypeOf("function");
    expect(createPostgresMotorPublicationRepository).toBeTypeOf("function");
    expect(createPostgresPropellerPublicationRepository).toBeTypeOf("function");
  });

  it("keeps all transaction-bound historical factories available", () => {
    expect(createPostgresFramePublicationTransactionRepository).toBeTypeOf(
      "function",
    );
    expect(createPostgresMotorPublicationTransactionRepository).toBeTypeOf(
      "function",
    );
    expect(createPostgresPropellerPublicationTransactionRepository).toBeTypeOf(
      "function",
    );
  });

  it("keeps the three historical repository contracts", () => {
    expectTypeOf<
      ReturnType<typeof createPostgresFramePublicationRepository>
    >().toEqualTypeOf<FramePublicationRepository>();
    expectTypeOf<
      ReturnType<typeof createPostgresMotorPublicationRepository>
    >().toEqualTypeOf<MotorPublicationRepository>();
    expectTypeOf<
      ReturnType<typeof createPostgresPropellerPublicationRepository>
    >().toEqualTypeOf<PropellerPublicationRepository>();
  });

  it("executes identical common lock SQL through all three facades", async () => {
    const frame = createFakeTransaction([{ rows: [{ id: "provider-1" }] }]);
    const motor = createFakeTransaction([{ rows: [{ id: "provider-1" }] }]);
    const propeller = createFakeTransaction([{ rows: [{ id: "provider-1" }] }]);

    await createPostgresFramePublicationTransactionRepository({
      transaction: frame.transaction,
    }).withTransaction((transaction) =>
      transaction.lockProviderProductForPublication({
        providerProductId: "provider-1",
      }),
    );
    await createPostgresMotorPublicationTransactionRepository({
      transaction: motor.transaction,
    }).withTransaction((transaction) =>
      transaction.lockProviderProductForPublication({
        providerProductId: "provider-1",
      }),
    );
    await createPostgresPropellerPublicationTransactionRepository({
      config: { databaseUrl: "postgres://local-test/not-contacted" },
      transaction: propeller.transaction,
    }).withTransaction((transaction) =>
      transaction.lockProviderProductForPublication({
        providerProductId: "provider-1",
      }),
    );

    expect(frame.queries[0]).toBe(motor.queries[0]);
    expect(motor.queries[0]).toBe(propeller.queries[0]);
  });

  it("keeps the historical publication wrappers unchanged and callable", () => {
    expectTypeOf(publishFrameProviderProduct).toBeFunction();
    expectTypeOf(publishMotorProviderProduct).toBeFunction();
    expectTypeOf(publishPropellerProviderProduct).toBeFunction();
    expect(publishFrameProviderProduct).toBeTypeOf("function");
    expect(publishMotorProviderProduct).toBeTypeOf("function");
    expect(publishPropellerProviderProduct).toBeTypeOf("function");
  });
});
