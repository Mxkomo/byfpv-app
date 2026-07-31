import type { Sql, TransactionSql } from "postgres";
import {
  describe,
  expect,
  expectTypeOf,
  it,
  vi,
} from "vitest";
import {
  createPostgresComponentPublicationSourceReader as createExportedReader,
} from "./index";
import {
  createPostgresComponentPublicationSourceReader,
  type PostgresComponentPublicationSourceQueryExecutor,
  type PostgresComponentPublicationSourceReader,
} from "./postgres-component-publication-source-reader";
import type {
  ComponentPublicationProviderSource,
  ComponentPublicationProviderSourceRow,
  PostgresComponentPublicationErrorAdapter,
  PostgresComponentPublicationMessages,
} from "./postgres-component-publication-types";

vi.mock("server-only", () => ({}));

const mapperMocks = vi.hoisted(() => ({
  source: vi.fn(),
}));

vi.mock("./postgres-component-publication-mappers", async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import("./postgres-component-publication-mappers")
    >();

  return {
    ...actual,
    toComponentPublicationProviderSourceFromPostgresRow(
      ...args: Parameters<
        typeof actual.toComponentPublicationProviderSourceFromPostgresRow
      >
    ) {
      mapperMocks.source(...args);
      return actual.toComponentPublicationProviderSourceFromPostgresRow(
        ...args,
      );
    },
  };
});

class SourceReaderTestError extends Error {
  readonly code = "invalid-database-data";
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
} satisfies PostgresComponentPublicationMessages;

const errors = {
  invalidDatabaseData(message) {
    return new SourceReaderTestError(message);
  },
  slugConflict() {
    return new SourceReaderTestError("Conflit de slug.");
  },
  componentInsertFailed() {
    return new SourceReaderTestError("Composant absent.");
  },
  toSafeError(error) {
    return error instanceof Error
      ? error
      : new SourceReaderTestError("Erreur PostgreSQL.");
  },
} satisfies PostgresComponentPublicationErrorAdapter;

type QueryResponse =
  | Readonly<{ rows: readonly ComponentPublicationProviderSourceRow[] }>
  | Readonly<{ error: unknown }>;

function createDirectQueryExecutor(
  responses: readonly QueryResponse[] = [],
) {
  const queries: string[] = [];
  const parameters: string[][] = [];
  let responseIndex = 0;
  const begin = vi.fn();
  const end = vi.fn();
  const write = vi.fn();
  const query: PostgresComponentPublicationSourceQueryExecutor = (
    strings,
    ...queryParameters
  ) => {
    queries.push(strings.join("?").replace(/\s+/g, " ").trim());
    parameters.push([...queryParameters]);
    const response = responses[responseIndex] ?? { rows: [] };
    responseIndex += 1;

    return "error" in response
      ? Promise.reject(response.error)
      : Promise.resolve(response.rows);
  };
  const sql = Object.assign(query, { begin, end, write });

  return { sql, queries, parameters, begin, end, write };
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

function createReader(
  sql: PostgresComponentPublicationSourceQueryExecutor,
) {
  return createPostgresComponentPublicationSourceReader({
    sql,
    errors,
    messages,
  });
}

describe("PostgreSQL component publication source reader contracts", () => {
  it("exports the source reader factory from the component publication barrel", () => {
    expect(createExportedReader).toBe(
      createPostgresComponentPublicationSourceReader,
    );
  });

  it("exposes only the provider product publication source read operation", () => {
    const fake = createDirectQueryExecutor();

    expect(Object.keys(createReader(fake.sql))).toEqual([
      "getProviderProductPublicationSource",
    ]);
  });

  it("keeps the exact providerProductId and extractorVersion input contract", () => {
    expectTypeOf<
      Parameters<
        PostgresComponentPublicationSourceReader[
          "getProviderProductPublicationSource"
        ]
      >[0]
    >().toEqualTypeOf<
      Readonly<{
        providerProductId: string;
        extractorVersion: string;
      }>
    >();
  });

  it("returns the historical provider source or null contract", () => {
    expectTypeOf<
      ReturnType<
        PostgresComponentPublicationSourceReader[
          "getProviderProductPublicationSource"
        ]
      >
    >().toEqualTypeOf<
      Promise<ComponentPublicationProviderSource | null>
    >();
  });

  it("accepts Sql through the minimal query executor contract", () => {
    expectTypeOf<Sql>().toMatchTypeOf<
      PostgresComponentPublicationSourceQueryExecutor
    >();
  });

  it("accepts TransactionSql through the same minimal query executor contract", () => {
    expectTypeOf<TransactionSql>().toMatchTypeOf<
      PostgresComponentPublicationSourceQueryExecutor
    >();
  });
});

describe("direct PostgreSQL component publication source reader", () => {
  it("does not read while the reader is constructed", () => {
    const fake = createDirectQueryExecutor();

    createReader(fake.sql);

    expect(fake.queries).toEqual([]);
  });

  it("executes the source query exactly once when requested", async () => {
    const fake = createDirectQueryExecutor([{ rows: [validSourceRow()] }]);

    await createReader(fake.sql).getProviderProductPublicationSource({
      providerProductId: "provider-product-1",
      extractorVersion: "extractor-v1",
    });

    expect(fake.queries).toHaveLength(1);
    expect(fake.queries[0]).toContain(
      "from private.provider_products product",
    );
    expect(fake.queries[0]).toContain(
      "source.category = product.reviewed_category",
    );
    expect(fake.queries[0]).toContain(
      "extraction.id = source.current_extraction_id",
    );
    expect(fake.queries[0]).toContain(
      "extraction.extraction_origin = 'structured-source'",
    );
    expect(fake.queries[0]).not.toContain(
      "order by spec.extracted_at desc",
    );
  });

  it("passes the exact providerProductId to the source query", async () => {
    const fake = createDirectQueryExecutor();

    await createReader(fake.sql).getProviderProductPublicationSource({
      providerProductId: "provider-product-exact",
      extractorVersion: "extractor-v1",
    });

    expect(fake.parameters[0]?.[1]).toBe("provider-product-exact");
  });

  it("passes the exact extractorVersion to the source query", async () => {
    const fake = createDirectQueryExecutor();

    await createReader(fake.sql).getProviderProductPublicationSource({
      providerProductId: "provider-product-1",
      extractorVersion: "extractor-exact",
    });

    expect(fake.parameters[0]?.[0]).toBe("extractor-exact");
  });

  it("uses the configured historical error adapter and messages", async () => {
    const fake = createDirectQueryExecutor([
      { rows: [validSourceRow({ id: 42 })] },
    ]);

    await expect(
      createReader(fake.sql).getProviderProductPublicationSource({
        providerProductId: "provider-product-1",
        extractorVersion: "extractor-v1",
      }),
    ).rejects.toEqual(
      new SourceReaderTestError("Source PostgreSQL invalide."),
    );
  });

  it("calls the historical source mapper exactly once", async () => {
    mapperMocks.source.mockClear();
    const fake = createDirectQueryExecutor([{ rows: [validSourceRow()] }]);

    await createReader(fake.sql).getProviderProductPublicationSource({
      providerProductId: "provider-product-1",
      extractorVersion: "extractor-v1",
    });

    expect(mapperMocks.source).toHaveBeenCalledOnce();
  });

  it("returns the exact historical mapped source", async () => {
    const fake = createDirectQueryExecutor([{ rows: [validSourceRow()] }]);

    const source =
      await createReader(fake.sql).getProviderProductPublicationSource({
        providerProductId: "provider-product-1",
        extractorVersion: "extractor-v1",
      });

    expect(source).toEqual({
      providerProduct: {
        id: "provider-product-1",
        reviewStatus: "approved",
        reviewedCategory: "frame",
        title: "ByFPV frame",
        imageUrl: null,
        classification: {
          category: "frame",
          confidence: "high",
        },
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

  it("returns null when the source query has no row", async () => {
    const fake = createDirectQueryExecutor([{ rows: [] }]);

    await expect(
      createReader(fake.sql).getProviderProductPublicationSource({
        providerProductId: "provider-product-1",
        extractorVersion: "extractor-v1",
      }),
    ).resolves.toBeNull();
  });

  it("propagates a SQL error by identity", async () => {
    const sqlError = new Error("SQL source failure");
    const fake = createDirectQueryExecutor([{ error: sqlError }]);

    await expect(
      createReader(fake.sql).getProviderProductPublicationSource({
        providerProductId: "provider-product-1",
        extractorVersion: "extractor-v1",
      }),
    ).rejects.toBe(sqlError);
  });

  it("accepts frozen arguments without mutating them", async () => {
    const input = Object.freeze({
      providerProductId: "provider-product-1",
      extractorVersion: "extractor-v1",
    });
    const fake = createDirectQueryExecutor();

    await createReader(fake.sql).getProviderProductPublicationSource(input);

    expect(input).toEqual({
      providerProductId: "provider-product-1",
      extractorVersion: "extractor-v1",
    });
    expect(Object.isFrozen(input)).toBe(true);
  });
});

describe("direct source reader transaction and write boundaries", () => {
  it("does not call begin on the injected direct Sql", async () => {
    const fake = createDirectQueryExecutor();

    await createReader(fake.sql).getProviderProductPublicationSource({
      providerProductId: "provider-product-1",
      extractorVersion: "extractor-v1",
    });

    expect(fake.begin).not.toHaveBeenCalled();
  });

  it("does not close the injected direct Sql", async () => {
    const fake = createDirectQueryExecutor();

    await createReader(fake.sql).getProviderProductPublicationSource({
      providerProductId: "provider-product-1",
      extractorVersion: "extractor-v1",
    });

    expect(fake.end).not.toHaveBeenCalled();
  });

  it("constructs from the injected executor without a connection factory", () => {
    const fake = createDirectQueryExecutor();

    expect(() => createReader(fake.sql)).not.toThrow();
    expect(fake.queries).toEqual([]);
  });

  it("performs no write while the reader is constructed", () => {
    const fake = createDirectQueryExecutor();

    createReader(fake.sql);

    expect(fake.write).not.toHaveBeenCalled();
  });

  it("performs no write while reading a source", async () => {
    const fake = createDirectQueryExecutor([{ rows: [validSourceRow()] }]);

    await createReader(fake.sql).getProviderProductPublicationSource({
      providerProductId: "provider-product-1",
      extractorVersion: "extractor-v1",
    });

    expect(fake.write).not.toHaveBeenCalled();
    expect(fake.queries[0]).not.toMatch(/\b(?:insert|update|delete)\b/i);
  });

  it("does not expose or invoke a transaction-bound repository", async () => {
    const fake = createDirectQueryExecutor();
    const reader = createReader(fake.sql);

    await reader.getProviderProductPublicationSource({
      providerProductId: "provider-product-1",
      extractorVersion: "extractor-v1",
    });

    expect(Object.keys(reader)).not.toContain("withTransaction");
    expect(fake.begin).not.toHaveBeenCalled();
  });
});
