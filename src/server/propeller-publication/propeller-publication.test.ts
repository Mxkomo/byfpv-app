import { describe, expect, it, vi } from "vitest";
import type { TransactionSql } from "postgres";
import { PropellerSpecificationsSchema } from "../../features/catalog/propeller-specifications";
import { FPV_PRODUCT_SPEC_EXTRACTOR_VERSION } from "../product-spec-extraction/product-spec-extractor";
import type {
  InMemoryProviderPublicationReadinessSource,
  PropellerPublicationDraftOverrides,
} from "../provider-publication-readiness";
import type { PropellerPublicationQualityIssueCode } from "../propeller-publication-quality";
import type { ProviderProductPublication } from "../provider-product-publication";
import { PropellerPublicationError } from "./propeller-publication-errors";
import { createInMemoryPropellerPublicationRepository } from "./in-memory-propeller-publication-repository";
import { publishPropellerProviderProduct } from "./propeller-publication";
import {
  parsePropellerPublicationExtractionSpecifications,
  parsePropellerPublicationPublicSpecifications,
  toPropellerPublicationReadinessSource,
} from "./postgres-propeller-publication-mappers";
import type {
  PropellerPublicationRepository,
  PropellerPublicationTransaction,
} from "./propeller-publication-types";

const now = new Date("2026-07-15T12:00:00.000Z");

function fullOverrides(): PropellerPublicationDraftOverrides {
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

function source(
  overrides: Partial<InMemoryProviderPublicationReadinessSource["providerProduct"]> = {},
): InMemoryProviderPublicationReadinessSource {
  return {
    providerProduct: {
      id: "provider-product-1",
      reviewStatus: "approved",
      reviewedCategory: "propeller",
      title: "HQProp 5x4.3x3 propeller",
      imageUrl: "https://example.test/suggested.jpg",
      ...overrides,
    },
    extractions: [
      {
        extractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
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

function store({
  readinessSources = [source()],
  publications = [],
  components = [],
  slugConflicts = [],
  categories,
  failAfterComponentCreate,
}: Parameters<typeof createInMemoryPropellerPublicationRepository>[0] = {}) {
  return createInMemoryPropellerPublicationRepository({
    readinessSources,
    publications,
    components,
    slugConflicts,
    categories,
    failAfterComponentCreate,
  });
}

async function publish(
  repository: PropellerPublicationRepository,
  overrides = fullOverrides(),
  acknowledgedQualityWarningCodes: readonly PropellerPublicationQualityIssueCode[] = [],
) {
  return publishPropellerProviderProduct({
    repository,
    input: {
      providerProductId: "provider-product-1",
      overrides,
      acknowledgedQualityWarningCodes,
    },
    clock: { now: () => now },
  });
}

async function expectPublicationError(
  promise: Promise<unknown>,
  code: string,
) {
  await expect(promise).rejects.toMatchObject({ code });
}

describe("propeller transactional publication preconditions and readiness", () => {
  it("accepts a valid id", async () => {
    const memory = store();

    await expect(publish(memory.repository)).resolves.toMatchObject({
      providerProductId: "provider-product-1",
    });
  });

  it("rejects an empty id", async () => {
    await expectPublicationError(
      publishPropellerProviderProduct({
        repository: store().repository,
        input: { providerProductId: " ", overrides: fullOverrides() },
      }),
      "invalid-input",
    );
  });

  it("rejects absent providers", async () => {
    await expectPublicationError(publish(store({ readinessSources: [] }).repository), "not-found");
  });

  it("rejects pending providers", async () => {
    await expectPublicationError(
      publish(store({ readinessSources: [source({ reviewStatus: "pending" })] }).repository),
      "publication-not-ready",
    );
  });

  it("rejects rejected providers", async () => {
    await expectPublicationError(
      publish(store({ readinessSources: [source({ reviewStatus: "rejected" })] }).repository),
      "publication-not-ready",
    );
  });

  it("rejects the wrong reviewed category", async () => {
    await expectPublicationError(
      publish(store({ readinessSources: [source({ reviewedCategory: "motor" })] }).repository),
      "invalid-input",
    );
  });

  it("rejects incomplete drafts", async () => {
    await expectPublicationError(
      publish(store().repository, { brand: "HQProp" }),
      "publication-not-ready",
    );
  });

  it("accepts ready drafts", async () => {
    await expect(publish(store().repository)).resolves.toMatchObject({
      publicationStatus: "published",
    });
  });
});

describe("propeller transactional publication component mapping", () => {
  it("resolves the propeller category", async () => {
    const memory = store();

    await publish(memory.repository);

    expect(memory.components[0]?.categoryId).toBe("category-propeller");
  });

  it("maps confirmed brand", async () => {
    const memory = store();

    await publish(memory.repository);

    expect(memory.components[0]?.brand).toBe("HQProp");
  });

  it("maps confirmed model", async () => {
    const memory = store();

    await publish(memory.repository);

    expect(memory.components[0]?.model).toBe("Ethix S5");
  });

  it("maps confirmed slug", async () => {
    const memory = store();

    await publish(memory.repository);

    expect(memory.components[0]?.slug).toBe("hqprop-ethix-s5");
  });

  it("maps human description", async () => {
    const memory = store();

    await publish(memory.repository);

    expect(memory.components[0]?.description).toBe("Confirmed propeller");
  });

  it("maps human image", async () => {
    const memory = store();

    await publish(memory.repository);

    expect(memory.components[0]?.imageUrl).toBe("https://example.test/propeller.jpg");
  });

  it("keeps priceCents null", async () => {
    const memory = store();

    await publish(memory.repository);

    expect(memory.components[0]?.priceCents).toBeNull();
  });
});

describe("propeller transactional publication specs", () => {
  it("stores the eight final specs", async () => {
    const memory = store();

    await publish(memory.repository);

    expect(Object.keys(memory.components[0]?.specifications ?? {})).toHaveLength(8);
  });

  it("uses the real PropellerSpecificationsSchema", async () => {
    const memory = store();

    await publish(memory.repository);

    expect(
      PropellerSpecificationsSchema.safeParse(memory.components[0]?.specifications)
        .success,
    ).toBe(true);
  });

  it("does not publish unconfirmed suggestions", async () => {
    await expectPublicationError(
      publish(store().repository, {
        ...fullOverrides(),
        specifications: {
          shaft_hole_mm: 5,
          hub_thickness_mm: 6,
          propeller_weight_grams: 4.2,
          material: "polycarbonate",
          mount_type: "t-mount",
        },
      }),
      "publication-not-ready",
    );
  });

  it("turns unconfirmed optional image suggestions into null", async () => {
    const memory = store();
    const overrides = fullOverrides();
    delete overrides.imageUrl;

    await publish(memory.repository, overrides);

    expect(memory.components[0]?.imageUrl).toBeNull();
  });

  it("turns absent optional description into null", async () => {
    const memory = store();
    const overrides = fullOverrides();
    delete overrides.description;

    await publish(memory.repository, overrides);

    expect(memory.components[0]?.description).toBeNull();
  });
});

describe("propeller transactional publication slug and category", () => {
  it("rejects absent public categories", async () => {
    await expectPublicationError(
      publish(store({ categories: [] }).repository),
      "public-category-not-found",
    );
  });

  it("rejects existing slugs", async () => {
    await expectPublicationError(
      publish(
        store({
          slugConflicts: [{ id: "component-existing", slug: "hqprop-ethix-s5" }],
        }).repository,
      ),
      "slug-conflict",
    );
  });

  it("maps unique slug races safely", async () => {
    const repository: PropellerPublicationRepository = {
      withTransaction(operation) {
        return store().repository.withTransaction(async (transaction) => {
          const racingTransaction: PropellerPublicationTransaction = {
            ...transaction,
            async findPublicComponentSlugConflict() {
              return null;
            },
            async createPublicComponent() {
              throw new PropellerPublicationError(
                "slug-conflict",
                "slug conflict",
              );
            },
          };

          return operation(racingTransaction);
        });
      },
    };

    await expectPublicationError(publish(repository), "slug-conflict");
  });

  it("creates no component on slug conflict", async () => {
    const memory = store({
      slugConflicts: [{ id: "component-existing", slug: "hqprop-ethix-s5" }],
    });

    await expectPublicationError(publish(memory.repository), "slug-conflict");

    expect(memory.components).toHaveLength(0);
  });

  it("uses the real category id", async () => {
    const memory = store({
      categories: [{ id: "real-propeller-category", slug: "propeller" }],
    });

    await publish(memory.repository);

    expect(memory.components[0]?.categoryId).toBe("real-propeller-category");
  });
});

describe("propeller transactional publication existing publication policy", () => {
  it("allows no existing publication", async () => {
    const memory = store();

    await publish(memory.repository);

    expect(memory.publications).toHaveLength(1);
  });

  it("rejects already published providers", async () => {
    await expectPublicationError(
      publish(
        store({
          publications: [
            publication({
              publicationStatus: "published",
              publicComponentId: "component-1",
              publishedAt: now,
            }),
          ],
        }).repository,
      ),
      "already-published",
    );
  });

  it("rejects withdrawn publications", async () => {
    await expectPublicationError(
      publish(
        store({
          publications: [
            publication({
              publicationStatus: "withdrawn",
              publicComponentId: "component-1",
              withdrawnAt: now,
            }),
          ],
        }).repository,
      ),
      "withdrawn-republication-not-supported",
    );
  });

  it("rejects unpublished publications already linked to a component", async () => {
    await expectPublicationError(
      publish(
        store({
          publications: [publication({ publicComponentId: "component-1" })],
        }).repository,
      ),
      "existing-component-link",
    );
  });

  it("does not create a second component after success", async () => {
    const memory = store();

    await publish(memory.repository);
    await expectPublicationError(publish(memory.repository), "already-published");

    expect(memory.components).toHaveLength(1);
  });

  it("preserves the unique provider relationship", async () => {
    const memory = store();

    await publish(memory.repository);

    expect(
      memory.publications.filter(
        (candidate) => candidate.providerProductId === "provider-product-1",
      ),
    ).toHaveLength(1);
  });
});

describe("propeller transactional publication atomicity", () => {
  it("creates component and publication together", async () => {
    const memory = store();

    await publish(memory.repository);

    expect(memory.components).toHaveLength(1);
    expect(memory.publications[0]?.publicationStatus).toBe("published");
  });

  it("rolls back the component when publication fails", async () => {
    const memory = store({ failAfterComponentCreate: "publication" });

    await expectPublicationError(publish(memory.repository), "repository-error");

    expect(memory.components).toHaveLength(0);
    expect(memory.publications).toHaveLength(0);
  });

  it("rolls back component and publication when event creation fails", async () => {
    const memory = store({ failAfterComponentCreate: "event" });

    await expectPublicationError(publish(memory.repository), "repository-error");

    expect(memory.components).toHaveLength(0);
    expect(memory.publications).toHaveLength(0);
    expect(memory.events).toHaveLength(0);
  });

  it("creates nothing when an error happens before insert", async () => {
    const memory = store({ categories: [] });

    await expectPublicationError(publish(memory.repository), "public-category-not-found");

    expect(memory.components).toHaveLength(0);
  });

  it("uses one transaction context", async () => {
    const memory = store();

    await publish(memory.repository);

    expect(memory.transactions).toHaveLength(1);
    expect(memory.operationLog).toEqual([
      "lock-provider",
      "read-publication",
      "slug-check",
      "create-component",
      "publish",
    ]);
  });
});

describe("propeller transactional publication quality", () => {
  it("recalculates quality after the provider lock", async () => {
    const memory = store({
      readinessSources: [source({ title: "5 inch freestyle frame kit" })],
    });

    await expectPublicationError(
      publish(memory.repository),
      "publication-quality-blocked",
    );

    expect(memory.operationLog).toEqual(["lock-provider", "read-publication"]);
  });

  it("prevents inserts when blockers are present", async () => {
    const memory = store();

    await expectPublicationError(
      publish(memory.repository, { ...fullOverrides(), brand: "todo" }),
      "publication-quality-blocked",
    );

    expect(memory.components).toHaveLength(0);
  });

  it("prevents inserts when warnings are not acknowledged", async () => {
    const memory = store({
      readinessSources: [source({ title: "FPV spare parts" })],
    });

    await expectPublicationError(
      publish(memory.repository),
      "publication-quality-warning-unacknowledged",
    );

    expect(memory.components).toHaveLength(0);
  });

  it("continues when warnings are acknowledged", async () => {
    const memory = store({
      readinessSources: [source({ title: "FPV spare parts" })],
    });

    await publish(memory.repository, fullOverrides(), [
      "missing-propeller-title-signal",
    ]);

    expect(memory.components).toHaveLength(1);
    expect(memory.events[0]?.note).toBe(
      "quality-warnings-acknowledged:missing-propeller-title-signal",
    );
  });

  it("does not let the client hide a recalculated blocker", async () => {
    const memory = store({
      readinessSources: [source({ title: "5 inch freestyle frame kit" })],
    });

    await expectPublicationError(
      publish(memory.repository, fullOverrides(), [
        "missing-propeller-title-signal",
      ]),
      "invalid-quality-acknowledgement",
    );

    expect(memory.components).toHaveLength(0);
  });

  it("rolls back components, publications and events after a quality-approved failure", async () => {
    const memory = store({
      readinessSources: [source({ title: "FPV spare parts" })],
      failAfterComponentCreate: "event",
    });

    await expectPublicationError(
      publish(memory.repository, fullOverrides(), [
        "missing-propeller-title-signal",
      ]),
      "repository-error",
    );

    expect(memory.components).toHaveLength(0);
    expect(memory.publications).toHaveLength(0);
    expect(memory.events).toHaveLength(0);
  });
});

describe("propeller transactional publication security", () => {
  it("maps only validated public specifications without provider prices", () => {
    const specifications = fullOverrides().specifications;

    expect(
      parsePropellerPublicationPublicSpecifications(specifications),
    ).toEqual(PropellerSpecificationsSchema.parse(specifications));
  });

  it("maps the common provider source without market or price data", () => {
    const mapped = toPropellerPublicationReadinessSource({
      providerProduct: {
        id: "provider-product-1",
        reviewStatus: "approved",
        reviewedCategory: "propeller",
        title: "HQProp 5x4.3x3 propeller",
        imageUrl: null,
        classification: { category: "propeller", confidence: "high" },
      },
      extraction: null,
    });

    expect(mapped.providerProduct).toEqual({
      id: "provider-product-1",
      reviewStatus: "approved",
      reviewedCategory: "propeller",
      title: "HQProp 5x4.3x3 propeller",
      imageUrl: null,
    });
  });

  it("rejects extraction payload fields outside the propeller contract", () => {
    expect(() =>
      parsePropellerPublicationExtractionSpecifications({
        diameterIn: { value: 5, confidence: "high", evidence: "5 inch" },
        rawPayload: { secret: true },
      }),
    ).toThrowError(
      expect.objectContaining({ code: "invalid-database-data" }),
    );
  });

  it("exposes the common transaction publication operation without invoking it", async () => {
    vi.doMock("server-only", () => ({}));
    const {
      createPostgresPropellerPublicationTransactionRepository,
    } = await import("./postgres-propeller-publication-repository");
    const transaction = Object.assign(vi.fn(), {
      json: vi.fn((value: unknown) => value),
      begin: vi.fn(),
    });
    const repository =
      createPostgresPropellerPublicationTransactionRepository({
        config: { databaseUrl: "postgres://local-test/not-contacted" },
        transaction: transaction as unknown as TransactionSql,
      });

    await repository.withTransaction(async (context) => {
      expect(context.publicationRepository).toBeDefined();
      expect(context.publishProviderProduct).toBeTypeOf("function");
    });

    expect(transaction).not.toHaveBeenCalled();
    expect(transaction.begin).not.toHaveBeenCalled();
  });
});
