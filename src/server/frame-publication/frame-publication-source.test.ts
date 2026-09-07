import type { JSONValue, Sql, TransactionSql } from "postgres";
import {
  beforeEach,
  describe,
  expect,
  expectTypeOf,
  it,
  vi,
} from "vitest";
import type { FrameSpecifications } from "../../features/catalog/frame-specifications";
import type {
  ComponentPublicationProviderSource,
} from "../component-publication/postgres-component-publication-types";
import { FPV_PRODUCT_SPEC_EXTRACTOR_VERSION } from "../product-spec-extraction/product-spec-extractor";
import {
  createPostgresFramePublicationSourceReadModel as createExportedReadModel,
} from "./index";
import { createInMemoryFramePublicationRepository } from "./in-memory-frame-publication-repository";
import {
  createPostgresFramePublicationSourceReadModel,
  loadFramePublicationSource,
  narrowFramePublicationExtraction,
  toFramePublicationDraftProviderProduct,
  type FramePublicationSourceReader,
} from "./frame-publication-source";
import { FramePublicationError } from "./frame-publication-errors";
import { publishFrameProviderProduct } from "./frame-publication";
import type {
  FramePublicationRepository,
  FramePublicationSource,
  FramePublicationTransaction,
  PublishFrameProviderProductInput,
} from "./frame-publication-types";
import {
  createPostgresFramePublicationTransactionRepository,
} from "./postgres-frame-publication-repository";
import {
  FRAME_POSTGRES_PUBLICATION_ERRORS,
  FRAME_POSTGRES_PUBLICATION_MESSAGES,
} from "./postgres-frame-publication-mappers";

vi.mock("server-only", () => ({}));

const commonReaderMocks = vi.hoisted(() => ({
  create: vi.fn(),
  read: vi.fn(),
}));
const mapperMocks = vi.hoisted(() => ({
  frameSource: vi.fn(),
}));

vi.mock(
  "../component-publication/postgres-component-publication-source-reader",
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import("../component-publication/postgres-component-publication-source-reader")
      >();

    return {
      ...actual,
      createPostgresComponentPublicationSourceReader:
        commonReaderMocks.create,
    };
  },
);

vi.mock("./postgres-frame-publication-mappers", async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import("./postgres-frame-publication-mappers")
    >();
  mapperMocks.frameSource.mockImplementation(
    actual.toFramePublicationSourceFromProviderSource,
  );

  return {
    ...actual,
    toFramePublicationSourceFromProviderSource:
      mapperMocks.frameSource,
  };
});

const completeSpecifications: FrameSpecifications = {
  wheelbase_mm: 225,
  max_prop_size_inches: 5,
  motor_mount_patterns_mm: ["16x16"],
  stack_mount_patterns_mm: ["20x20"],
  camera_widths_mm: [19],
  frame_weight_grams: 118,
  frame_format: "freestyle-x",
  digital_vtx_mount_patterns_mm: null,
};

function frameSource(): FramePublicationSource {
  return {
    providerProduct: {
      id: "provider-product-1",
      reviewStatus: "approved",
      reviewedCategory: "frame",
      title: "ByFPV F225 frame",
      imageUrl: "https://example.test/frame.jpg",
      classification: {
        category: "frame",
        confidence: "high",
      },
    },
    extraction: {
      extractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
      category: "frame",
      specifications: {
        wheelbaseMm: {
          value: 225,
          confidence: "high",
          evidence: "225mm",
        },
      },
    },
  };
}

function commonSource(): ComponentPublicationProviderSource {
  const source = frameSource();
  const extraction = source.extraction;

  return {
    providerProduct: source.providerProduct,
    extraction:
      extraction?.category === "frame"
        ? extraction
        : null,
  };
}

function publicationInput(): PublishFrameProviderProductInput {
  return {
    providerProductId: "provider-product-1",
    overrides: {
      brand: "ByFPV",
      model: "F225",
      slug: "byfpv-f225-frame",
      description: null,
      imageUrl: null,
      specifications: completeSpecifications,
    },
  };
}

function createOpaqueSql() {
  const begin = vi.fn();
  const end = vi.fn();
  const query = vi.fn();
  const sql = Object.assign(query, { begin, end });

  return {
    sql: sql as unknown as Sql,
    begin,
    end,
    query,
  };
}

function createTransactionSql(
  rows: readonly Record<string, unknown>[] = [],
) {
  const queries: string[] = [];
  const query = vi.fn(
    (strings: TemplateStringsArray) => {
      queries.push(strings.join("?").replace(/\s+/g, " ").trim());
      return Promise.resolve(rows);
    },
  );
  const json = vi.fn((value: JSONValue) => value);
  const transaction = Object.assign(query, { json });

  return {
    transaction: transaction as unknown as TransactionSql,
    query,
    queries,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  commonReaderMocks.create.mockReturnValue({
    getProviderProductPublicationSource: commonReaderMocks.read,
  });
});

describe("shared frame publication source loader", () => {
  it("calls the frame reader exactly once", async () => {
    const source = frameSource();
    const read = vi.fn(async () => source);

    await loadFramePublicationSource({
      reader: { getFramePublicationSource: read },
      providerProductId: "provider-product-1",
    });

    expect(read).toHaveBeenCalledOnce();
  });

  it("passes the exact providerProductId", async () => {
    const read = vi.fn(async () => frameSource());

    await loadFramePublicationSource({
      reader: { getFramePublicationSource: read },
      providerProductId: "provider-product-exact",
    });

    expect(read).toHaveBeenCalledWith(
      expect.objectContaining({
        providerProductId: "provider-product-exact",
      }),
    );
  });

  it("uses the historical extractor version", async () => {
    const read = vi.fn(async () => frameSource());

    await loadFramePublicationSource({
      reader: { getFramePublicationSource: read },
      providerProductId: "provider-product-1",
    });

    expect(read).toHaveBeenCalledWith(
      expect.objectContaining({
        extractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
      }),
    );
  });

  it("returns the frame source by identity", async () => {
    const source = frameSource();

    await expect(
      loadFramePublicationSource({
        reader: {
          async getFramePublicationSource() {
            return source;
          },
        },
        providerProductId: "provider-product-1",
      }),
    ).resolves.toBe(source);
  });

  it("uses the exact historical error when the source is absent", async () => {
    await expect(
      loadFramePublicationSource({
        reader: {
          async getFramePublicationSource() {
            return null;
          },
        },
        providerProductId: "provider-product-1",
      }),
    ).rejects.toEqual(
      new FramePublicationError(
        "provider-product-not-found",
        "Produit fournisseur introuvable.",
      ),
    );
  });

  it("propagates a frame reader error by identity", async () => {
    const readerError = new FramePublicationError(
      "repository-error",
      "Lecture frame impossible.",
    );

    await expect(
      loadFramePublicationSource({
        reader: {
          async getFramePublicationSource() {
            throw readerError;
          },
        },
        providerProductId: "provider-product-1",
      }),
    ).rejects.toBe(readerError);
  });
});

describe("shared frame publication source helpers", () => {
  it("narrows a frame extraction by identity", () => {
    const extraction = frameSource().extraction;

    expect(narrowFramePublicationExtraction(extraction)).toBe(
      extraction,
    );
  });

  it("preserves a null extraction accepted by the historical draft", () => {
    expect(narrowFramePublicationExtraction(null)).toBeNull();
  });

  it("uses the exact historical error for another extraction category", () => {
    expect(() =>
      narrowFramePublicationExtraction({
        extractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
        category: "motor",
      }),
    ).toThrowError(
      new FramePublicationError(
        "unsupported-category",
        "L'extraction courante n'est pas une extraction frame.",
      ),
    );
  });

  it("adapts every historical provider product field without cloning classification", () => {
    const providerProduct = frameSource().providerProduct;

    const adapted = toFramePublicationDraftProviderProduct({
      providerProduct,
      providerProductId: " provider-product-1 ",
    });

    expect(adapted).toEqual({
      providerProductId: "provider-product-1",
      reviewStatus: "approved",
      reviewedCategory: "frame",
      title: "ByFPV F225 frame",
      imageUrl: "https://example.test/frame.jpg",
      classification: providerProduct.classification,
    });
    expect(adapted.classification).toBe(providerProduct.classification);
  });

  it("makes the historical wrapper load through the shared reader contract", async () => {
    const base = createInMemoryFramePublicationRepository({
      sources: [frameSource()],
    });
    const read = vi.fn(async () => null);
    const repository: FramePublicationRepository = {
      withTransaction(operation) {
        return base.repository.withTransaction((transaction) =>
          operation({
            ...transaction,
            getFramePublicationSource: read,
          }),
        );
      },
    };

    await expect(
      publishFrameProviderProduct({
        repository,
        input: publicationInput(),
      }),
    ).rejects.toMatchObject({
      code: "provider-product-not-found",
      message: "Produit fournisseur introuvable.",
    });
    expect(read).toHaveBeenCalledWith({
      providerProductId: "provider-product-1",
      extractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
    });
  });
});

describe("PostgreSQL frame publication source read model", () => {
  it("exports the direct read model factory", () => {
    expect(createExportedReadModel).toBe(
      createPostgresFramePublicationSourceReadModel,
    );
    expectTypeOf<FramePublicationTransaction>().toMatchTypeOf<
      FramePublicationSourceReader
    >();
  });

  it("performs no source read during construction", () => {
    const { sql } = createOpaqueSql();

    createPostgresFramePublicationSourceReadModel({ sql });

    expect(commonReaderMocks.read).not.toHaveBeenCalled();
  });

  it("constructs the common reader with the exact shared Sql", () => {
    const { sql } = createOpaqueSql();

    createPostgresFramePublicationSourceReadModel({ sql });

    expect(commonReaderMocks.create).toHaveBeenCalledWith({
      sql,
      errors: FRAME_POSTGRES_PUBLICATION_ERRORS,
      messages: FRAME_POSTGRES_PUBLICATION_MESSAGES,
    });
  });

  it("does not begin or close a transaction during construction or reading", async () => {
    const { sql, begin, end } = createOpaqueSql();
    commonReaderMocks.read.mockResolvedValue(null);
    const readModel =
      createPostgresFramePublicationSourceReadModel({ sql });

    await readModel.getFramePublicationSource({
      providerProductId: "provider-product-1",
      extractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
    });

    expect(begin).not.toHaveBeenCalled();
    expect(end).not.toHaveBeenCalled();
  });

  it("maps the common source once and returns the mapped frame source by identity", async () => {
    const mappedSource = frameSource();
    const { sql } = createOpaqueSql();
    commonReaderMocks.read.mockResolvedValue(commonSource());
    mapperMocks.frameSource.mockReturnValueOnce(mappedSource);

    const source =
      await createPostgresFramePublicationSourceReadModel({
        sql,
      }).getFramePublicationSource({
        providerProductId: "provider-product-1",
        extractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
      });

    expect(commonReaderMocks.read).toHaveBeenCalledOnce();
    expect(commonReaderMocks.read).toHaveBeenCalledWith({
      providerProductId: "provider-product-1",
      extractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
    });
    expect(mapperMocks.frameSource).toHaveBeenCalledOnce();
    expect(source).toBe(mappedSource);
  });

  it("preserves null and common reader errors", async () => {
    const { sql } = createOpaqueSql();
    const readModel =
      createPostgresFramePublicationSourceReadModel({ sql });
    commonReaderMocks.read.mockResolvedValueOnce(null);

    await expect(
      readModel.getFramePublicationSource({
        providerProductId: "provider-product-1",
        extractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
      }),
    ).resolves.toBeNull();

    const readerError = new Error("frame SQL read failed");
    commonReaderMocks.read.mockRejectedValueOnce(readerError);
    await expect(
      readModel.getFramePublicationSource({
        providerProductId: "provider-product-1",
        extractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
      }),
    ).rejects.toBe(readerError);
  });
});

describe("frame publication transaction non-regression", () => {
  it("keeps the publication wrapper inside repository.withTransaction", async () => {
    const base = createInMemoryFramePublicationRepository({
      sources: [frameSource()],
    });
    const withTransactionCall = vi.fn();
    const repository: FramePublicationRepository = {
      withTransaction<T>(
        operation: (
          transaction: FramePublicationTransaction,
        ) => Promise<T>,
      ) {
        withTransactionCall();
        return base.repository.withTransaction(operation);
      },
    };

    await publishFrameProviderProduct({
      repository,
      input: publicationInput(),
      clock: { now: () => new Date("2026-07-19T12:00:00.000Z") },
    });

    expect(withTransactionCall).toHaveBeenCalledOnce();
  });

  it("uses the shared categorical reader in the transaction repository", async () => {
    const fake = createTransactionSql();
    const mappedSource = frameSource();
    commonReaderMocks.read.mockResolvedValue(commonSource());
    mapperMocks.frameSource.mockReturnValueOnce(mappedSource);
    const repository =
      createPostgresFramePublicationTransactionRepository({
        transaction: fake.transaction,
      });

    const source = await repository.withTransaction((transaction) =>
      transaction.getFramePublicationSource({
        providerProductId: "provider-product-1",
        extractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
      }),
    );

    expect(commonReaderMocks.create.mock.calls[0]?.[0].sql).toBe(
      fake.transaction,
    );
    expect(source).toBe(mappedSource);
  });

  it("keeps frame component writes on the historical TransactionSql", async () => {
    const fake = createTransactionSql([
      {
        id: "component-frame",
        category_id: "category-frame",
        brand: "ByFPV",
        model: "F225",
        slug: "byfpv-f225-frame",
        description: null,
        image_url: null,
        specifications: completeSpecifications,
        price_cents: null,
        catalog_status: "active",
        withdrawn_at: null,
      },
    ]);
    const repository =
      createPostgresFramePublicationTransactionRepository({
        transaction: fake.transaction,
      });

    await repository.withTransaction((transaction) =>
      transaction.createPublicComponent({
        categoryId: "category-frame",
        brand: "ByFPV",
        model: "F225",
        slug: "byfpv-f225-frame",
        description: null,
        imageUrl: null,
        specifications: completeSpecifications,
        priceCents: null,
        catalogStatus: "active",
        withdrawnAt: null,
        createdAt: new Date("2026-07-19T12:00:00.000Z"),
      }),
    );

    expect(fake.query).toHaveBeenCalledOnce();
    expect(fake.queries[0]).toContain("insert into public.components");
  });
});
