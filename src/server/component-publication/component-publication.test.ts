import { afterEach, describe, expect, it, vi } from "vitest";
import type {
  BuilderComponentRouteSlug,
} from "../../features/builder/builder-component-routes";
import type {
  ProviderProductPublication,
} from "../provider-product-publication/provider-product-publication-types";
import { FPV_PRODUCT_SPEC_EXTRACTOR_VERSION } from "../product-spec-extraction/product-spec-extractor";
import {
  createInMemoryMotorPublicationRepository,
} from "../motor-publication/in-memory-motor-publication-repository";
import {
  publishMotorProviderProduct,
} from "../motor-publication/motor-publication";
import { MotorPublicationError } from "../motor-publication/motor-publication-errors";
import type {
  MotorPublicationSource,
} from "../motor-publication/motor-publication-types";
import {
  createInMemoryPropellerPublicationRepository,
} from "../propeller-publication/in-memory-propeller-publication-repository";
import {
  publishPropellerProviderProduct,
} from "../propeller-publication/propeller-publication";
import { PropellerPublicationError } from "../propeller-publication/propeller-publication-errors";
import type {
  InMemoryProviderPublicationReadinessSource,
} from "../provider-publication-readiness";
import type {
  ComponentPublicationAdapter,
} from "./component-publication-adapter";
import { ComponentPublicationError } from "./component-publication-errors";
import {
  createInMemoryComponentPublicationRepository,
  type ComponentPublicationMemoryTransaction,
} from "./in-memory-component-publication-repository";
import { publishProviderProductComponent } from "./component-publication";

const now = new Date("2026-07-18T10:00:00.000Z");

const mockVirtualModule = vi.mock as unknown as (
  moduleName: string,
  factory: () => unknown,
  options: { virtual: true },
) => void;

mockVirtualModule("server-only", () => ({}), { virtual: true });

afterEach(() => {
  vi.resetModules();
  vi.clearAllMocks();
});

type TestSource = {
  id: string;
  slug: string;
  brand?: string;
  model?: string;
  specifications: Record<string, unknown>;
};

type TestInput = {
  providerProductId: string;
  structuredSourceRevision?: number;
  category?: BuilderComponentRouteSlug;
  note?: string | null;
};

type TestPrepared = {
  brand: string;
  model: string;
  slug: string;
  specifications: Record<string, unknown>;
};

type TestResult = {
  providerProductId: string;
  publicComponentId: string;
  publicationId: string;
  category: BuilderComponentRouteSlug;
  slug: string;
  publicationStatus: "published";
  componentCatalogStatus: "active";
  changed: boolean;
};

function source(overrides: Partial<TestSource> = {}): TestSource {
  return {
    id: "provider-product-1",
    slug: "component-slug",
    brand: "Brand",
    model: "Model",
    specifications: { value: 1 },
    ...overrides,
  };
}

function publication(
  overrides: Partial<ProviderProductPublication> = {},
): ProviderProductPublication {
  return {
    id: "publication-1",
    providerProductId: "provider-product-1",
    publicComponentId: null,
    publicationStatus: "unpublished",
    createdAt: now,
    updatedAt: now,
    publishedAt: null,
    withdrawnAt: null,
    ...overrides,
  };
}

function createAdapter(
  category: BuilderComponentRouteSlug,
  log: string[] = [],
) {
  return {
    category,
    loadSource({ transaction, providerProductId }) {
      return transaction.getPublicationSource({ providerProductId });
    },
    preparePublication({ source: loadedSource }) {
      log.push("prepare");
      return {
        brand: loadedSource.brand ?? "Brand",
        model: loadedSource.model ?? "Model",
        slug: loadedSource.slug,
        specifications: loadedSource.specifications,
      };
    },
    getSlug(prepared) {
      return prepared.slug;
    },
    getPublicCategory({ transaction }) {
      return transaction.getPublicCategoryBySlug({ slug: category });
    },
    toPublicComponentInsert({ prepared, categoryId, now: createdAt }) {
      return {
        categoryId,
        brand: prepared.brand,
        model: prepared.model,
        slug: prepared.slug,
        description: null,
        imageUrl: null,
        specifications: prepared.specifications,
        priceCents: null,
        catalogStatus: "active",
        withdrawnAt: null,
        createdAt,
      };
    },
    createPublicComponent({ transaction, input }) {
      return transaction.createPublicComponent(input);
    },
    getPublicationNote({ input }) {
      return input.note ?? null;
    },
    toPublicResult({
      providerProductId,
      publicationId,
      publicComponent,
      publicationChanged,
    }) {
      return {
        providerProductId,
        publicComponentId: publicComponent.id,
        publicationId,
        category,
        slug: publicComponent.slug,
        publicationStatus: "published",
        componentCatalogStatus: publicComponent.catalogStatus,
        changed: publicationChanged,
      };
    },
  } satisfies ComponentPublicationAdapter<
    ComponentPublicationMemoryTransaction<TestSource, Record<string, unknown>>,
    TestInput,
    TestSource,
    TestPrepared,
    Record<string, unknown>,
    TestResult
  >;
}

function store({
  sources = [source()],
  categories = [{ id: "category-motor", slug: "motor" as const }],
  publications = [],
  events = [],
  slugConflicts = [],
  failAfterComponentCreate = null,
}: Partial<
  Parameters<
    typeof createInMemoryComponentPublicationRepository<
      TestSource,
      Record<string, unknown>
    >
  >[0]
> = {}) {
  return createInMemoryComponentPublicationRepository<
    TestSource,
    Record<string, unknown>
  >({
    sources,
    sourceId: (candidate) => candidate.id,
    categories,
    publications,
    events,
    slugConflicts,
    failAfterComponentCreate,
  });
}

async function publish({
  repository = store().repository,
  adapter = createAdapter("motor"),
  input = { providerProductId: "provider-product-1" },
}: {
  repository?: ReturnType<typeof store>["repository"];
  adapter?: ReturnType<typeof createAdapter>;
  input?: TestInput;
} = {}) {
  return publishProviderProductComponent({
    repository,
    adapter,
    input,
    clock: { now: () => now },
  });
}

describe("structured source revision concurrency", () => {
  it("rejects a revision changed after preview while holding the publication lock", async () => {
    const adapter = createAdapter("motor");
    const repository = {
      withTransaction: vi.fn(async (operation) =>
        operation({
          lockProviderProductForPublication: vi.fn(async () => true),
          getStructuredSpecSourceEvent: vi.fn(async () => ({
            id: "event-3",
            revision: 3,
          })),
          attachStructuredSpecSourceEvent: vi.fn(async () => true),
        }),
      ),
    } as never;

    await expect(
      publishProviderProductComponent({
        repository,
        adapter,
        input: {
          providerProductId: "provider-product-1",
          structuredSourceRevision: 2,
        },
      }),
    ).rejects.toMatchObject({
      code: "stale-structured-source-revision",
    });
  });
});

async function expectPublicationError(promise: Promise<unknown>, code: string) {
  await expect(promise).rejects.toMatchObject({ code });
}

describe("component publication contract and adapters", () => {
  it("lets the adapter control the category", async () => {
    await expect(
      publish({
        repository: store({
          categories: [{ id: "category-propeller", slug: "propeller" }],
        }).repository,
        adapter: createAdapter("propeller"),
      }),
    ).resolves.toMatchObject({ category: "propeller" });
  });

  it("does not read category from input", async () => {
    await expect(
      publish({ input: { providerProductId: "provider-product-1", category: "propeller" } }),
    ).resolves.toMatchObject({ category: "motor" });
  });

  it("keeps the motor wrapper using motor", async () => {
    await expect(
      publishMotorProviderProduct({
        repository: createInMemoryMotorPublicationRepository({
          sources: [readyMotorSource()],
        }).repository,
        input: motorPublicationInput(),
        clock: { now: () => now },
      }),
    ).resolves.toMatchObject({ category: "motor" });
  });

  it("keeps the propeller wrapper using propeller", async () => {
    await expect(
      publishPropellerProviderProduct({
        repository: createInMemoryPropellerPublicationRepository({
          readinessSources: [readyPropellerSource()],
        }).repository,
        input: {
          providerProductId: "provider-product-1",
          overrides: propellerOverrides(),
        },
        clock: { now: () => now },
      }),
    ).resolves.toMatchObject({ publicationStatus: "published" });
  });

  it("does not depend on motor specification fields", async () => {
    await expect(
      publish({
        repository: store({
          sources: [source({ specifications: { kv: 1950 } })],
        }).repository,
      }),
    ).resolves.toMatchObject({ slug: "component-slug" });
  });

  it("does not depend on propeller specification fields", async () => {
    await expect(
      publish({
        repository: store({
          sources: [source({ specifications: { diameter_inches: 5 } })],
        }).repository,
      }),
    ).resolves.toMatchObject({ slug: "component-slug" });
  });

  it("lets the adapter prepare a generic component", async () => {
    const memory = store({ sources: [source({ brand: "Prepared" })] });

    await publish({ repository: memory.repository });

    expect(memory.components[0]?.brand).toBe("Prepared");
  });

  it("keeps price null", async () => {
    const memory = store();

    await publish({ repository: memory.repository });

    expect(memory.components[0]?.priceCents).toBeNull();
  });
});

describe("component publication state matrix", () => {
  it("publishes without an existing publication row", async () => {
    await expect(publish()).resolves.toMatchObject({ publicationStatus: "published" });
  });

  it("publishes from unlinked unpublished rows", async () => {
    await expect(
      publish({ repository: store({ publications: [publication()] }).repository }),
    ).resolves.toMatchObject({ publicationStatus: "published" });
  });

  it("rejects linked unpublished rows", async () => {
    await expectPublicationError(
      publish({
        repository: store({
          publications: [publication({ publicComponentId: "component-existing" })],
        }).repository,
      }),
      "publication-already-linked",
    );
  });

  it("rejects published rows", async () => {
    await expectPublicationError(
      publish({
        repository: store({
          publications: [publication({ publicationStatus: "published" })],
        }).repository,
      }),
      "publication-already-published",
    );
  });

  it("rejects withdrawn rows", async () => {
    await expectPublicationError(
      publish({
        repository: store({
          publications: [publication({ publicationStatus: "withdrawn" })],
        }).repository,
      }),
      "publication-withdrawn",
    );
  });

  it("rejects missing providers", async () => {
    await expectPublicationError(
      publish({ repository: store({ sources: [] }).repository }),
      "provider-product-not-found",
    );
  });

  it("rejects missing sources after lock", async () => {
    const memory = store();
    const repository = {
      async withTransaction(operation) {
        return memory.repository.withTransaction((transaction) =>
          operation({
            ...transaction,
            lockProviderProductForPublication: async () => true,
            getPublicationSource: async () => null,
          }),
        );
      },
    } as ReturnType<typeof store>["repository"];

    await expectPublicationError(publish({ repository }), "provider-product-not-found");
  });

  it("rejects different public categories", async () => {
    await expectPublicationError(
      publish({ repository: store({ categories: [] }).repository }),
      "public-category-not-found",
    );
  });
});

describe("component publication transaction and atomicity", () => {
  it("locks the provider before preparation", async () => {
    const log: string[] = [];
    const memory = store();

    await publish({ repository: memory.repository, adapter: createAdapter("motor", log) });

    expect(memory.operationLog.indexOf("lock-provider")).toBeLessThan(
      log.indexOf("prepare") === -1 ? Number.POSITIVE_INFINITY : 1,
    );
    expect(memory.operationLog[0]).toBe("lock-provider");
  });

  it("recalculates adapter preparation after the lock", async () => {
    const log: string[] = [];
    const memory = store();

    await publish({ repository: memory.repository, adapter: createAdapter("motor", log) });

    expect(memory.operationLog[0]).toBe("lock-provider");
    expect(log).toEqual(["prepare"]);
  });

  it("inserts an active public component", async () => {
    const memory = store();

    await publish({ repository: memory.repository });

    expect(memory.components[0]).toMatchObject({
      catalogStatus: "active",
      withdrawnAt: null,
    });
  });

  it("calls the foundation with the created component id", async () => {
    const memory = store();

    await publish({ repository: memory.repository });

    expect(memory.events[0]?.nextPublicComponentId).toBe("component-1");
  });

  it("rolls back the component on foundation failure", async () => {
    const memory = store({ failAfterComponentCreate: "publication" });

    await expectPublicationError(
      publish({ repository: memory.repository }),
      "publication-foundation-failed",
    );
    expect(memory.components).toHaveLength(0);
  });

  it("rolls back publication on failure", async () => {
    const memory = store({ failAfterComponentCreate: "event" });

    await expectPublicationError(
      publish({ repository: memory.repository }),
      "publication-foundation-failed",
    );
    expect(memory.publications).toHaveLength(0);
  });

  it("rolls back events on failure", async () => {
    const memory = store({ failAfterComponentCreate: "event" });

    await expectPublicationError(
      publish({ repository: memory.repository }),
      "publication-foundation-failed",
    );
    expect(memory.events).toHaveLength(0);
  });

  it("encapsulates sensitive repository errors", async () => {
    const sensitiveMessage =
      "postgres://user:secret@remote.example/db SQL failed on host remote.example";
    const expectSafeRepositoryError = async (
      repository: ReturnType<typeof store>["repository"],
    ) => {
      await expect(publish({ repository })).rejects.toMatchObject({
        code: "repository-error",
        message: "Transaction de publication impossible.",
      });
      await expect(publish({ repository })).rejects.toBeInstanceOf(
        ComponentPublicationError,
      );
      await expect(publish({ repository })).rejects.not.toThrow(
        /postgres:\/\/|secret|SQL|remote\.example/,
      );
    };

    const sensitiveRepository = {
      async withTransaction() {
        throw new Error(sensitiveMessage);
      },
    } as ReturnType<typeof store>["repository"];

    await expectSafeRepositoryError(sensitiveRepository);

    const callbackRepository = {
      async withTransaction(operation) {
        return store().repository.withTransaction((transaction) =>
          operation({
            ...transaction,
            lockProviderProductForPublication: async () => {
              throw new Error(sensitiveMessage);
            },
          }),
        );
      },
    } as ReturnType<typeof store>["repository"];

    await expectSafeRepositoryError(callbackRepository);

    const commitRepository = {
      async withTransaction(operation) {
        return store().repository.withTransaction(async (transaction) => {
          await operation(transaction);
          throw new Error(sensitiveMessage);
        });
      },
    } as ReturnType<typeof store>["repository"];

    await expectSafeRepositoryError(commitRepository);

    const spoofedError = new Error(sensitiveMessage);
    spoofedError.name = "MotorPublicationError";
    Object.assign(spoofedError, { code: "slug-conflict" });

    const spoofedRepository = {
      async withTransaction() {
        throw spoofedError;
      },
    } as ReturnType<typeof store>["repository"];

    await expectSafeRepositoryError(spoofedRepository);

    const componentBusinessRepository = {
      async withTransaction() {
        throw new ComponentPublicationError(
          "slug-conflict",
          "Un composant public utilise déjà ce slug.",
        );
      },
    } as ReturnType<typeof store>["repository"];
    const motorBusinessRepository = {
      async withTransaction() {
        throw new MotorPublicationError("slug-conflict", "Slug conflict.");
      },
    } as ReturnType<typeof store>["repository"];
    const propellerBusinessRepository = {
      async withTransaction() {
        throw new PropellerPublicationError("slug-conflict", "Slug conflict.");
      },
    } as ReturnType<typeof store>["repository"];

    await expectPublicationError(
      publish({ repository: componentBusinessRepository }),
      "slug-conflict",
    );
    await expect(
      publish({ repository: componentBusinessRepository }),
    ).rejects.toBeInstanceOf(ComponentPublicationError);
    await expect(
      publish({ repository: motorBusinessRepository }),
    ).rejects.toBeInstanceOf(MotorPublicationError);
    await expect(
      publish({ repository: propellerBusinessRepository }),
    ).rejects.toBeInstanceOf(PropellerPublicationError);
  });
});

type MarketOffersSpy = (input: {
  providerProductId: string;
  publicComponentId: string;
  publishedAt: Date;
}) => Promise<void>;

function withMarketOffersSpy(
  repository: ReturnType<typeof store>["repository"],
  publishComponentMarketOffers: MarketOffersSpy,
) {
  return {
    withTransaction<T>(
      operation: (
        transaction: ComponentPublicationMemoryTransaction<
          TestSource,
          Record<string, unknown>
        > & {
          publishComponentMarketOffers: MarketOffersSpy;
        },
      ) => Promise<T>,
    ) {
      return repository.withTransaction((transaction) =>
        operation({ ...transaction, publishComponentMarketOffers }),
      );
    },
  };
}

describe("component publication market offers", () => {
  it("publishes market offers with the created component id before the foundation flips", async () => {
    const memory = store();
    const publishComponentMarketOffers = vi.fn<MarketOffersSpy>(
      async () => undefined,
    );

    await publish({
      repository: withMarketOffersSpy(
        memory.repository,
        publishComponentMarketOffers,
      ) as unknown as ReturnType<typeof store>["repository"],
    });

    expect(publishComponentMarketOffers).toHaveBeenCalledExactlyOnceWith({
      providerProductId: "provider-product-1",
      publicComponentId: "component-1",
      publishedAt: now,
    });
    expect(memory.events[0]?.nextPublicComponentId).toBe("component-1");
  });

  it("does not publish the component when market offers persistence fails", async () => {
    const memory = store();
    const publishComponentMarketOffers = vi.fn<MarketOffersSpy>(async () => {
      throw new ComponentPublicationError(
        "repository-error",
        "Offre de marché du composant impossible.",
      );
    });

    await expectPublicationError(
      publish({
        repository: withMarketOffersSpy(
          memory.repository,
          publishComponentMarketOffers,
        ) as unknown as ReturnType<typeof store>["repository"],
      }),
      "repository-error",
    );
    expect(memory.components).toHaveLength(0);
    expect(memory.events).toHaveLength(0);
  });

  it("does not require publishComponentMarketOffers to be implemented", async () => {
    const memory = store();

    await expect(publish({ repository: memory.repository })).resolves.toMatchObject({
      publicComponentId: "component-1",
    });
  });
});

describe("component publication slug and compatibility", () => {
  it("rejects pre-existing slugs", async () => {
    await expectPublicationError(
      publish({
        repository: store({
          slugConflicts: [{ id: "component-existing", slug: "component-slug" }],
        }).repository,
      }),
      "slug-conflict",
    );
  });

  it("maps unique slug races", async () => {
    const repository = {
      async withTransaction(operation) {
        const transaction =
          await store().repository.withTransaction(async (createdTransaction) => createdTransaction);
        return operation({
          ...transaction,
          createPublicComponent: async () => {
            throw new ComponentPublicationError(
              "slug-conflict",
              "Un composant public utilise déjà ce slug.",
            );
          },
        });
      },
    } as ReturnType<typeof store>["repository"];

    await expectPublicationError(publish({ repository }), "slug-conflict");
  });

  it("preserves the motor result shape", async () => {
    await expect(
      publishMotorProviderProduct({
        repository: createInMemoryMotorPublicationRepository({
          sources: [readyMotorSource()],
        }).repository,
        input: motorPublicationInput(),
        clock: { now: () => now },
      }),
    ).resolves.toMatchObject({
      componentCatalogStatus: "active",
      acknowledgedWarningCodes: [],
      changed: true,
    });
  });

  it("preserves the propeller result shape", async () => {
    const publicationWithWarning =
      createInMemoryPropellerPublicationRepository({
        readinessSources: [
          readyPropellerSource({ title: "FPV spare parts" }),
        ],
      });

    await expect(
      publishPropellerProviderProduct({
        repository: publicationWithWarning.repository,
        input: {
          providerProductId: "provider-product-1",
          overrides: propellerOverrides(),
          acknowledgedQualityWarningCodes: [
            "missing-propeller-title-signal",
          ],
        },
        clock: { now: () => now },
      }),
    ).resolves.toMatchObject({
      publicComponentSlug: "hqprop-ethix-s5",
      publicationStatus: "published",
    });
    expect(publicationWithWarning.events[0]?.note).toBe(
      "quality-warnings-acknowledged:missing-propeller-title-signal",
    );

    await expect(
      publishPropellerProviderProduct({
        repository: createInMemoryPropellerPublicationRepository({
          readinessSources: [readyPropellerSource()],
        }).repository,
        input: {
          providerProductId: "provider-product-1",
          overrides: propellerOverrides(),
          acknowledgedQualityWarningCodes: [
            "missing-propeller-title-signal",
          ],
        },
        clock: { now: () => now },
      }),
    ).rejects.toMatchObject({ code: "invalid-quality-acknowledgement" });
  });

  it("preserves motor publication error instanceof", async () => {
    await expect(
      publishMotorProviderProduct({
        repository: createInMemoryMotorPublicationRepository({
          sources: [readyMotorSource()],
          slugConflicts: [{ id: "existing", slug: "t-motor-f60-pro-v-1950kv" }],
        }).repository,
        input: motorPublicationInput(),
      }),
    ).rejects.toBeInstanceOf(MotorPublicationError);
  });

  it("preserves propeller publication error instanceof", async () => {
    await expect(
      publishPropellerProviderProduct({
        repository: createInMemoryPropellerPublicationRepository({
          readinessSources: [readyPropellerSource()],
          slugConflicts: [{ id: "existing", slug: "hqprop-ethix-s5" }],
        }).repository,
        input: {
          providerProductId: "provider-product-1",
          overrides: propellerOverrides(),
        },
      }),
    ).rejects.toBeInstanceOf(PropellerPublicationError);
  });

  it("keeps historical memory factories compatible", async () => {
    const memory = createInMemoryMotorPublicationRepository({
      sources: [readyMotorSource()],
    });

    await publishMotorProviderProduct({
      repository: memory.repository,
      input: motorPublicationInput(),
    });

    expect(memory.operationLog).toContain("create-component");
  });

  it("keeps transaction-bound repository behavior injectable", async () => {
    vi.resetModules();
    const [
      { createPostgresMotorPublicationTransactionRepository },
      { createPostgresPropellerPublicationTransactionRepository },
      { MotorPublicationError: TransactionMotorPublicationError },
      { PropellerPublicationError: TransactionPropellerPublicationError },
      {
        ComponentPublicationError:
          TransactionComponentPublicationError,
      },
    ] = await Promise.all([
      import("../motor-publication/postgres-motor-publication-repository"),
      import("../propeller-publication/postgres-propeller-publication-repository"),
      import("../motor-publication/motor-publication-errors"),
      import("../propeller-publication/propeller-publication-errors"),
      import("./component-publication-errors"),
    ]);
    const transaction = Object.assign(vi.fn(), { begin: vi.fn() });
    const motorRepository = createPostgresMotorPublicationTransactionRepository({
      transaction: transaction as never,
    });
    const propellerRepository =
      createPostgresPropellerPublicationTransactionRepository({
        config: { databaseUrl: "postgres://local-test/db" },
        transaction: transaction as never,
      });

    await expect(
      motorRepository.withTransaction(async (context) => {
        expect(context).toHaveProperty("lockProviderProductForPublication");
        expect(context).toHaveProperty("getMotorPublicationSource");
        return "motor-ok";
      }),
    ).resolves.toBe("motor-ok");
    await expect(
      propellerRepository.withTransaction(async (context) => {
        expect(context).toHaveProperty("lockProviderProductForPublication");
        expect(context).toHaveProperty("readinessRepository");
        return "propeller-ok";
      }),
    ).resolves.toBe("propeller-ok");

    await expect(
      motorRepository.withTransaction(async () => {
        throw new TransactionMotorPublicationError("slug-conflict", "Slug conflict.");
      }),
    ).rejects.toMatchObject({ code: "slug-conflict" });
    await expect(
      motorRepository.withTransaction(async () => {
        throw new TransactionMotorPublicationError("slug-conflict", "Slug conflict.");
      }),
    ).rejects.toBeInstanceOf(TransactionMotorPublicationError);
    await expect(
      propellerRepository.withTransaction(async () => {
        throw new TransactionPropellerPublicationError(
          "slug-conflict",
          "Slug conflict.",
        );
      }),
    ).rejects.toMatchObject({ code: "slug-conflict" });
    await expect(
      propellerRepository.withTransaction(async () => {
        throw new TransactionPropellerPublicationError(
          "slug-conflict",
          "Slug conflict.",
        );
      }),
    ).rejects.toBeInstanceOf(TransactionPropellerPublicationError);

    await expect(
      motorRepository.withTransaction(async () => {
        throw new TransactionComponentPublicationError(
          "slug-conflict",
          "Slug conflict.",
        );
      }),
    ).rejects.toMatchObject({ code: "slug-conflict" });

    await expect(
      motorRepository.withTransaction(async () => {
        throw new TransactionComponentPublicationError(
          "slug-conflict",
          "Slug conflict.",
        );
      }),
    ).rejects.toBeInstanceOf(TransactionComponentPublicationError);

    await expect(
      propellerRepository.withTransaction(async () => {
        throw new TransactionComponentPublicationError(
          "slug-conflict",
          "Slug conflict.",
        );
      }),
    ).rejects.toMatchObject({ code: "slug-conflict" });

    await expect(
      propellerRepository.withTransaction(async () => {
        throw new TransactionComponentPublicationError(
          "slug-conflict",
          "Slug conflict.",
        );
      }),
    ).rejects.toBeInstanceOf(TransactionComponentPublicationError);

    await expect(
      motorRepository.withTransaction(async () => {
        throw new Error(
          "postgres://user:secret@remote.example/db SQL failed on host remote.example",
        );
      }),
    ).rejects.toMatchObject({
      code: "repository-error",
      message: "Transaction de publication moteur impossible.",
    });
    await expect(
      propellerRepository.withTransaction(async () => {
        throw new Error(
          "postgres://user:secret@remote.example/db SQL failed on host remote.example",
        );
      }),
    ).rejects.toMatchObject({
      code: "repository-error",
      message: "Transaction de publication propeller impossible.",
    });
    await expect(
      motorRepository.withTransaction(async () => {
        throw new Error(
          "postgres://user:secret@remote.example/db SQL failed on host remote.example",
        );
      }),
    ).rejects.not.toThrow(/postgres:\/\/|secret|SQL|remote\.example/);
    await expect(
      propellerRepository.withTransaction(async () => {
        throw new Error(
          "postgres://user:secret@remote.example/db SQL failed on host remote.example",
        );
      }),
    ).rejects.not.toThrow(/postgres:\/\/|secret|SQL|remote\.example/);

    expect(transaction).not.toHaveBeenCalled();
    expect(transaction.begin).not.toHaveBeenCalled();
  });
});

function motorOverrides() {
  return {
    brand: "T-Motor",
    model: "F60 Pro V",
    slug: "t-motor-f60-pro-v-1950kv",
    description: null,
    imageUrl: null,
    specifications: {
      stator_width_mm: 22,
      stator_height_mm: 7,
      kv: 1950,
      mount_pattern_mm: "16x16",
      propeller_mount_type: "standard-shaft",
      shaft_diameter_mm: 5,
      motor_weight_grams: 33,
      min_battery_cells: 4,
      max_battery_cells: 6,
    },
  };
}

function motorPublicationInput() {
  return {
    providerProductId: "provider-product-1",
    overrides: motorOverrides(),
    humanConfirmations: {
      identity: true,
      specifications: true,
      technicalReference: {
        structuredSourceRevision: 4,
        variantResolutionKey: "variant-resolution:unavailable",
      },
    },
  };
}

function readyMotorSource(): MotorPublicationSource {
  return {
    providerProduct: {
      id: "provider-product-1",
      reviewStatus: "approved",
      reviewedCategory: "motor",
      title: "T-Motor F60 Pro V 1950KV brushless motor",
      imageUrl: "https://example.test/provider-motor.jpg",
      classification: { category: "motor", confidence: "high" },
    },
    extraction: {
      extractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
      category: "motor",
      specifications: {
        kv: { value: 1950, confidence: "high", evidence: "1950KV" },
        statorDiameterMm: { value: 22, confidence: "high", evidence: "2207" },
        statorHeightMm: { value: 7, confidence: "high", evidence: "2207" },
        mountPatternMm: { value: "16x16", confidence: "high", evidence: "16x16" },
        propellerMountType: { value: "standard-shaft", confidence: "high", evidence: "M5" },
        shaftDiameterMm: { value: 5, confidence: "high", evidence: "5mm" },
        motorWeightGrams: { value: 33, confidence: "high", evidence: "33g" },
        inputCellMin: { value: 4, confidence: "high", evidence: "4S" },
        inputCellMax: { value: 6, confidence: "high", evidence: "6S" },
      },
    },
    structuredSource: {
      revision: 4,
      currentExtractionId: "extraction-4",
      sourceSnapshotId: "snapshot-1",
    },
  };
}

function propellerOverrides() {
  return {
    brand: "HQProp",
    model: "Ethix S5",
    slug: "hqprop-ethix-s5",
    description: "Confirmed propeller",
    imageUrl: "https://example.test/propeller.jpg",
    specifications: {
      diameter_inches: 5,
      pitch_inches: 4.3,
      blade_count: 3,
      shaft_hole_mm: 5,
      hub_thickness_mm: 6,
      propeller_weight_grams: 4.2,
      material: "polycarbonate",
      mount_type: "t-mount",
    },
  };
}

function readyPropellerSource(
  providerProductOverrides: Partial<
    InMemoryProviderPublicationReadinessSource["providerProduct"]
  > = {},
): InMemoryProviderPublicationReadinessSource {
  return {
    providerProduct: {
      id: "provider-product-1",
      reviewStatus: "approved",
      reviewedCategory: "propeller",
      title: "HQProp 5x4.3x3 propeller",
      imageUrl: "https://example.test/suggested.jpg",
      ...providerProductOverrides,
    },
    extractions: [
      {
        extractorVersion: "fpv-product-spec-extractor-v1",
        category: "propeller",
        specifications: {
          diameterIn: { value: 5, confidence: "high", evidence: "5 inch" },
          pitchIn: { value: 4.3, confidence: "high", evidence: "4.3 pitch" },
          bladeCount: { value: 3, confidence: "high", evidence: "3 blades" },
        },
      },
    ],
  };
}
