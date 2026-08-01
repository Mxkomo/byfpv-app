import type { JSONValue, Sql, TransactionSql } from "postgres";
import {
  beforeEach,
  describe,
  expect,
  expectTypeOf,
  it,
  vi,
} from "vitest";
import type { MotorSpecifications } from "../../features/catalog/motor-specifications";
import type {
  ComponentPublicationProviderSource,
} from "../component-publication/postgres-component-publication-types";
import { FPV_PRODUCT_SPEC_EXTRACTOR_VERSION } from "../product-spec-extraction/product-spec-extractor";
import {
  createPostgresMotorPublicationSourceReadModel as createExportedReadModel,
} from "./index";
import { createInMemoryMotorPublicationRepository } from "./in-memory-motor-publication-repository";
import {
  createMotorPublicationVariantResolutionKey,
  createPostgresMotorPublicationSourceReadModel,
  loadMotorPublicationSource,
  narrowMotorPublicationExtraction,
  resolveMotorPublicationConfirmedOverrides,
  toMotorPublicationDraftProviderProduct,
  type MotorPublicationSourceReader,
} from "./motor-publication-source";
import { MotorPublicationError } from "./motor-publication-errors";
import { publishMotorProviderProduct } from "./motor-publication";
import type {
  MotorPublicationRepository,
  MotorPublicationSource,
  MotorPublicationTransaction,
  PublishMotorProviderProductInput,
} from "./motor-publication-types";
import {
  createPostgresMotorPublicationTransactionRepository,
} from "./postgres-motor-publication-repository";
import {
  MOTOR_POSTGRES_PUBLICATION_ERRORS,
  MOTOR_POSTGRES_PUBLICATION_MESSAGES,
} from "./postgres-motor-publication-mappers";

vi.mock("server-only", () => ({}));

const commonReaderMocks = vi.hoisted(() => ({
  create: vi.fn(),
  read: vi.fn(),
}));
const mapperMocks = vi.hoisted(() => ({
  motorSource: vi.fn(),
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

vi.mock("./postgres-motor-publication-mappers", async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import("./postgres-motor-publication-mappers")
    >();
  mapperMocks.motorSource.mockImplementation(
    actual.toMotorPublicationSourceFromProviderSource,
  );

  return {
    ...actual,
    toMotorPublicationSourceFromProviderSource:
      mapperMocks.motorSource,
  };
});

const completeSpecifications: MotorSpecifications = {
  stator_width_mm: 22,
  stator_height_mm: 7,
  kv: 1950,
  mount_pattern_mm: "16x16",
  propeller_mount_type: "standard-shaft",
  shaft_diameter_mm: 5,
  motor_weight_grams: 33,
  min_battery_cells: 4,
  max_battery_cells: 6,
};

function motorSource(): MotorPublicationSource {
  return {
    providerProduct: {
      id: "provider-product-1",
      reviewStatus: "approved",
      reviewedCategory: "motor",
      title: "T-Motor F60 2207 1950KV",
      imageUrl: "https://example.test/motor.jpg",
      classification: {
        category: "motor",
        confidence: "high",
      },
    },
    extraction: {
      extractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
      category: "motor",
      specifications: {
        kv: {
          value: 1950,
          confidence: "high",
          evidence: "1950KV",
        },
        statorDiameterMm: {
          value: 22,
          confidence: "high",
          evidence: "2207",
        },
        statorHeightMm: {
          value: 7,
          confidence: "high",
          evidence: "2207",
        },
        mountPatternMm: {
          value: "16x16",
          confidence: "high",
          evidence: "16x16",
        },
        propellerMountType: {
          value: "standard-shaft",
          confidence: "high",
          evidence: "M5",
        },
        shaftDiameterMm: {
          value: 5,
          confidence: "high",
          evidence: "5mm",
        },
        motorWeightGrams: {
          value: 33,
          confidence: "high",
          evidence: "33g",
        },
        inputCellMin: {
          value: 4,
          confidence: "high",
          evidence: "4S",
        },
        inputCellMax: {
          value: 6,
          confidence: "high",
          evidence: "6S",
        },
      },
    },
    structuredSource: {
      revision: 4,
      currentExtractionId: "extraction-4",
      sourceSnapshotId: "snapshot-1",
    },
  };
}

function commonSource(): ComponentPublicationProviderSource {
  const source = motorSource();
  const extraction = source.extraction;

  return {
    providerProduct: source.providerProduct,
    extraction:
      extraction?.category === "motor"
        ? extraction
        : null,
  };
}

function publicationInput(
  publicationSource: MotorPublicationSource = motorSource(),
): PublishMotorProviderProductInput {
  return {
    providerProductId: "provider-product-1",
    overrides: {
      brand: "T-Motor",
      model: "F60",
      slug: "t-motor-f60-1950kv",
      description: null,
      imageUrl: null,
      specifications: completeSpecifications,
    },
    note: "Publication moteur",
    humanConfirmations: {
      identity: true,
      specifications: true,
      technicalReference: {
        structuredSourceRevision:
          publicationSource.structuredSource?.revision ?? 0,
        variantResolutionKey: createMotorPublicationVariantResolutionKey(
          publicationSource.providerProduct.variantResolution,
        ),
      },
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

describe("shared motor publication source loader", () => {
  it("calls the motor reader exactly once", async () => {
    const source = motorSource();
    const read = vi.fn(async () => source);

    await loadMotorPublicationSource({
      reader: { getMotorPublicationSource: read },
      providerProductId: "provider-product-1",
    });

    expect(read).toHaveBeenCalledOnce();
  });

  it("passes the exact providerProductId", async () => {
    const read = vi.fn(async () => motorSource());

    await loadMotorPublicationSource({
      reader: { getMotorPublicationSource: read },
      providerProductId: "provider-product-exact",
    });

    expect(read).toHaveBeenCalledWith(
      expect.objectContaining({
        providerProductId: "provider-product-exact",
      }),
    );
  });

  it("uses the historical extractor version", async () => {
    const read = vi.fn(async () => motorSource());

    await loadMotorPublicationSource({
      reader: { getMotorPublicationSource: read },
      providerProductId: "provider-product-1",
    });

    expect(read).toHaveBeenCalledWith(
      expect.objectContaining({
        extractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
      }),
    );
  });

  it("returns the motor source by identity", async () => {
    const source = motorSource();

    await expect(
      loadMotorPublicationSource({
        reader: {
          async getMotorPublicationSource() {
            return source;
          },
        },
        providerProductId: "provider-product-1",
      }),
    ).resolves.toBe(source);
  });

  it("uses the exact historical error when the source is absent", async () => {
    await expect(
      loadMotorPublicationSource({
        reader: {
          async getMotorPublicationSource() {
            return null;
          },
        },
        providerProductId: "provider-product-1",
      }),
    ).rejects.toEqual(
      new MotorPublicationError(
        "provider-product-not-found",
        "Produit fournisseur introuvable.",
      ),
    );
  });

  it("propagates a motor reader error by identity", async () => {
    const readerError = new MotorPublicationError(
      "repository-error",
      "Lecture moteur impossible.",
    );

    await expect(
      loadMotorPublicationSource({
        reader: {
          async getMotorPublicationSource() {
            throw readerError;
          },
        },
        providerProductId: "provider-product-1",
      }),
    ).rejects.toBe(readerError);
  });
});

describe("shared motor publication source helpers", () => {
  it("narrows a motor extraction by identity", () => {
    const extraction = motorSource().extraction;

    expect(narrowMotorPublicationExtraction(extraction)).toBe(
      extraction,
    );
  });

  it("preserves a null extraction accepted by the historical draft", () => {
    expect(narrowMotorPublicationExtraction(null)).toBeNull();
  });

  it("uses the exact historical error for another extraction category", () => {
    expect(() =>
      narrowMotorPublicationExtraction({
        extractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
        category: "frame",
      }),
    ).toThrowError(
      new MotorPublicationError(
        "unsupported-category",
        "L'extraction courante n'est pas une extraction moteur.",
      ),
    );
  });

  it("adapts every historical provider product field without cloning classification", () => {
    const providerProduct = motorSource().providerProduct;

    const adapted =
      toMotorPublicationDraftProviderProduct(providerProduct);

    expect(adapted).toEqual({
      providerProductId: "provider-product-1",
      reviewStatus: "approved",
      reviewedCategory: "motor",
      title: "T-Motor F60 2207 1950KV",
      imageUrl: "https://example.test/motor.jpg",
      classification: providerProduct.classification,
    });
    expect(adapted.classification).toBe(providerProduct.classification);
  });

  it("makes the historical wrapper load through the shared reader contract", async () => {
    const base = createInMemoryMotorPublicationRepository({
      sources: [motorSource()],
    });
    const read = vi.fn(async () => null);
    const repository: MotorPublicationRepository = {
      withTransaction(operation) {
        return base.repository.withTransaction((transaction) =>
          operation({
            ...transaction,
            getMotorPublicationSource: read,
          }),
        );
      },
    };

    await expect(
      publishMotorProviderProduct({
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

describe("PostgreSQL motor publication source read model", () => {
  it("exports the direct read model factory", () => {
    expect(createExportedReadModel).toBe(
      createPostgresMotorPublicationSourceReadModel,
    );
    expectTypeOf<MotorPublicationTransaction>().toMatchTypeOf<
      MotorPublicationSourceReader
    >();
  });

  it("performs no source read during construction", () => {
    const { sql } = createOpaqueSql();

    createPostgresMotorPublicationSourceReadModel({ sql });

    expect(commonReaderMocks.read).not.toHaveBeenCalled();
  });

  it("constructs the common reader with the exact shared Sql", () => {
    const { sql } = createOpaqueSql();

    createPostgresMotorPublicationSourceReadModel({ sql });

    expect(commonReaderMocks.create).toHaveBeenCalledWith({
      sql,
      errors: MOTOR_POSTGRES_PUBLICATION_ERRORS,
      messages: MOTOR_POSTGRES_PUBLICATION_MESSAGES,
    });
  });

  it("does not begin or close a transaction during construction or reading", async () => {
    const { sql, begin, end } = createOpaqueSql();
    commonReaderMocks.read.mockResolvedValue(null);
    const readModel =
      createPostgresMotorPublicationSourceReadModel({ sql });

    await readModel.getMotorPublicationSource({
      providerProductId: "provider-product-1",
      extractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
    });

    expect(begin).not.toHaveBeenCalled();
    expect(end).not.toHaveBeenCalled();
  });

  it("maps the common source once and returns the mapped motor source by identity", async () => {
    const mappedSource = motorSource();
    const { sql } = createOpaqueSql();
    commonReaderMocks.read.mockResolvedValue(commonSource());
    mapperMocks.motorSource.mockReturnValueOnce(mappedSource);

    const source =
      await createPostgresMotorPublicationSourceReadModel({
        sql,
      }).getMotorPublicationSource({
        providerProductId: "provider-product-1",
        extractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
      });

    expect(commonReaderMocks.read).toHaveBeenCalledOnce();
    expect(commonReaderMocks.read).toHaveBeenCalledWith({
      providerProductId: "provider-product-1",
      extractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
    });
    expect(mapperMocks.motorSource).toHaveBeenCalledOnce();
    expect(source).toBe(mappedSource);
  });

  it("preserves null and common reader errors", async () => {
    const { sql } = createOpaqueSql();
    const readModel =
      createPostgresMotorPublicationSourceReadModel({ sql });
    commonReaderMocks.read.mockResolvedValueOnce(null);

    await expect(
      readModel.getMotorPublicationSource({
        providerProductId: "provider-product-1",
        extractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
      }),
    ).resolves.toBeNull();

    const readerError = new Error("motor SQL read failed");
    commonReaderMocks.read.mockRejectedValueOnce(readerError);
    await expect(
      readModel.getMotorPublicationSource({
        providerProductId: "provider-product-1",
        extractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
      }),
    ).rejects.toBe(readerError);
  });
});

describe("motor publication transaction non-regression", () => {
  it("refuses a technical confirmation after the resolved variant changes", () => {
    const source = motorSource();
    source.providerProduct.variantResolution = {
      status: "resolved",
      candidates: [
        { kv: 2750, batteryCells: 4, motorSize: "2207" },
        { kv: 1750, batteryCells: 6, motorSize: "2207" },
      ],
      resolvedVariantId: null,
      resolvedCandidate: { kv: 1750, batteryCells: 6, motorSize: "2207" },
    };

    expect(() =>
      resolveMotorPublicationConfirmedOverrides({
        source,
        extraction: narrowMotorPublicationExtraction(source.extraction),
        overrides: publicationInput(source).overrides,
        confirmations: {
          identity: true,
          specifications: true,
          technicalReference: {
            structuredSourceRevision: 4,
            variantResolutionKey: "motor:2207:2750:4",
          },
        },
      }),
    ).toThrowError(
      "La source structurée ou la variante a changé depuis son affichage. Recalculez la preview et vérifiez de nouveau les spécifications.",
    );
  });

  it("refuse explicitement une annonce Motor techniquement ambiguë", async () => {
    const source = motorSource();
    source.providerProduct.title =
      "IFlight XING2 2207 2750KV 4S / 1750KV 6S motor";
    const repository = createInMemoryMotorPublicationRepository({
      sources: [source],
    }).repository;

    await expect(
      publishMotorProviderProduct({ repository, input: publicationInput(source) }),
    ).rejects.toMatchObject({
      code: "ambiguous-provider-product",
      message:
        "Produit fournisseur ambigu : sélectionnez une variante technique avant publication.",
    });
  });

  it("bloque une extraction historique complète grâce à la résolution ambiguë persistée", async () => {
    const source = motorSource();
    source.providerProduct.title = "IFlight XING2 2207 2750KV motor";
    source.providerProduct.variantResolution = {
      status: "ambiguous",
      candidates: [
        { kv: 2750, batteryCells: 4, motorSize: "2207" },
        { kv: 1750, batteryCells: 6, motorSize: "2207" },
      ],
      resolvedVariantId: null,
      resolvedCandidate: null,
    };
    expect(source.extraction).toMatchObject({
      category: "motor",
      specifications: { kv: { value: 1950 } },
    });
    const repository = createInMemoryMotorPublicationRepository({
      sources: [source],
    }).repository;

    await expect(
      publishMotorProviderProduct({ repository, input: publicationInput(source) }),
    ).rejects.toMatchObject({ code: "ambiguous-provider-product" });
  });

  it("autorise une annonce ambiguë lorsque la variante est résolue", async () => {
    const source = motorSource();
    source.providerProduct.title =
      "IFlight XING2 2207 2750KV 4S / 1750KV 6S motor";
    source.providerProduct.variantResolution = {
      status: "resolved",
      candidates: [
        { kv: 1750, batteryCells: 6, motorSize: "2207" },
      ],
      resolvedVariantId: "variant-1750kv",
      resolvedCandidate: null,
    };
    const repository = createInMemoryMotorPublicationRepository({
      sources: [source],
    }).repository;

    await expect(
      publishMotorProviderProduct({ repository, input: publicationInput(source) }),
    ).resolves.toMatchObject({ category: "motor", publicationStatus: "published" });
  });

  it("autorise le blocker variants avec un candidat détecté résolu et une Review approuvée", async () => {
    const source = motorSource();
    source.providerProduct.title =
      "IFlight XING2 2207 2750KV 4S / 1750KV 6S motor";
    source.providerProduct.variantResolution = {
      status: "resolved",
      candidates: [
        { kv: 2750, batteryCells: 4, motorSize: "2207" },
        { kv: 1750, batteryCells: 6, motorSize: "2207" },
      ],
      resolvedVariantId: null,
      resolvedCandidate: { kv: 1750, batteryCells: 6, motorSize: "2207" },
    };
    const repository = createInMemoryMotorPublicationRepository({
      sources: [source],
    }).repository;

    await expect(
      publishMotorProviderProduct({ repository, input: publicationInput(source) }),
    ).resolves.toMatchObject({ category: "motor", publicationStatus: "published" });
  });

  it("n'autorise pas la publication après résolution tant que la Review reste pending", async () => {
    const source = motorSource();
    source.providerProduct.reviewStatus = "pending";
    source.providerProduct.reviewedCategory = null;
    source.providerProduct.variantResolution = {
      status: "resolved",
      candidates: [
        { kv: 2750, batteryCells: 4, motorSize: "2207" },
        { kv: 1750, batteryCells: 6, motorSize: "2207" },
      ],
      resolvedVariantId: null,
      resolvedCandidate: { kv: 1750, batteryCells: 6, motorSize: "2207" },
    };
    const repository = createInMemoryMotorPublicationRepository({
      sources: [source],
    }).repository;

    await expect(
      publishMotorProviderProduct({ repository, input: publicationInput(source) }),
    ).rejects.toMatchObject({ code: "review-not-approved" });
  });

  it("keeps the publication wrapper inside repository.withTransaction", async () => {
    const base = createInMemoryMotorPublicationRepository({
      sources: [motorSource()],
    });
    const withTransactionCall = vi.fn();
    const repository: MotorPublicationRepository = {
      withTransaction<T>(
        operation: (
          transaction: MotorPublicationTransaction,
        ) => Promise<T>,
      ) {
        withTransactionCall();
        return base.repository.withTransaction(operation);
      },
    };

    await publishMotorProviderProduct({
      repository,
      input: publicationInput(),
      clock: { now: () => new Date("2026-07-19T12:00:00.000Z") },
    });

    expect(withTransactionCall).toHaveBeenCalledOnce();
  });

  it("uses the shared categorical reader in the transaction repository", async () => {
    const fake = createTransactionSql();
    const mappedSource = motorSource();
    commonReaderMocks.read.mockResolvedValue(commonSource());
    mapperMocks.motorSource.mockReturnValueOnce(mappedSource);
    const repository =
      createPostgresMotorPublicationTransactionRepository({
        transaction: fake.transaction,
      });

    const source = await repository.withTransaction((transaction) =>
      transaction.getMotorPublicationSource({
        providerProductId: "provider-product-1",
        extractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
      }),
    );

    expect(commonReaderMocks.create.mock.calls[0]?.[0].sql).toBe(
      fake.transaction,
    );
    expect(source).toBe(mappedSource);
  });

  it("keeps motor component writes on the historical TransactionSql", async () => {
    const fake = createTransactionSql([
      {
        id: "component-motor",
        category_id: "category-motor",
        brand: "T-Motor",
        model: "F60",
        slug: "t-motor-f60-1950kv",
        description: null,
        image_url: null,
        specifications: completeSpecifications,
        price_cents: null,
        catalog_status: "active",
        withdrawn_at: null,
      },
    ]);
    const repository =
      createPostgresMotorPublicationTransactionRepository({
        transaction: fake.transaction,
      });

    await repository.withTransaction((transaction) =>
      transaction.createPublicComponent({
        categoryId: "category-motor",
        brand: "T-Motor",
        model: "F60",
        slug: "t-motor-f60-1950kv",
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
