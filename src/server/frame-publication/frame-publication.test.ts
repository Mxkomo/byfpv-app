import { describe, expect, it } from "vitest";
import type { FrameSpecifications } from "../../features/catalog/frame-specifications";
import { ComponentPublicationDomainError } from "../component-publication";
import {
  evaluateFramePublicationQuality,
  type FramePublicationQualityAcknowledgement,
} from "../frame-publication-quality";
import { FPV_PRODUCT_SPEC_EXTRACTOR_VERSION } from "../product-spec-extraction/product-spec-extractor";
import {
  prepareFramePublicationDraft,
} from "../provider-publication-readiness/frame-publication-draft";
import type { ProviderProductPublication } from "../provider-product-publication";
import { createInMemoryFramePublicationRepository } from "./in-memory-frame-publication-repository";
import { FramePublicationError } from "./frame-publication-errors";
import { publishFrameProviderProduct } from "./frame-publication";
import type {
  FramePublicationRepository,
  FramePublicationSource,
  PublishFrameProviderProductInput,
} from "./frame-publication-types";

const CLOCK_NOW = new Date("2026-07-19T12:00:00.000Z");

function completeSpecifications(
  overrides: Partial<FrameSpecifications> = {},
): FrameSpecifications {
  return {
    wheelbase_mm: 225,
    max_prop_size_inches: 5,
    motor_mount_patterns_mm: ["16x16", "19x19"],
    stack_mount_patterns_mm: ["20x20", "30.5x30.5"],
    camera_widths_mm: [19, 20],
    frame_weight_grams: 118,
    frame_format: "freestyle-x",
    digital_vtx_mount_patterns_mm: null,
    duct_diameter_mm: null,
    frame_class: null,
    ...overrides,
  };
}

function source(
  overrides: Partial<FramePublicationSource["providerProduct"]> = {},
): FramePublicationSource {
  return {
    providerProduct: {
      id: "provider-product-1",
      reviewStatus: "approved",
      reviewedCategory: "frame",
      title: "ByFPV 5 inch 225mm Wheelbase FPV Frame Kit",
      imageUrl: "https://example.test/provider-frame.jpg",
      classification: { category: "frame", confidence: "high" },
      ...overrides,
    },
    extraction: {
      extractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
      category: "frame",
      specifications: {
        supportedPropSizeIn: {
          value: 5,
          confidence: "high",
          evidence: "5 inch",
        },
        wheelbaseMm: {
          value: 225,
          confidence: "high",
          evidence: "225mm wheelbase",
        },
      },
    },
  };
}

function input(
  overrides: Partial<PublishFrameProviderProductInput> = {},
): PublishFrameProviderProductInput {
  return {
    providerProductId: "provider-product-1",
    overrides: {
      brand: "ByFPV",
      model: "F225",
      slug: "byfpv-f225-frame",
      description: null,
      imageUrl: null,
      specifications: completeSpecifications(),
    },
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
    createdAt: CLOCK_NOW,
    updatedAt: CLOCK_NOW,
    publishedAt: null,
    withdrawnAt: null,
    ...overrides,
  };
}

function createStore(
  options: Parameters<typeof createInMemoryFramePublicationRepository>[0] = {},
) {
  return createInMemoryFramePublicationRepository({
    sources: [source()],
    ...options,
  });
}

async function publishWithStore(
  store: ReturnType<typeof createInMemoryFramePublicationRepository>,
  publishInput = input(),
) {
  return publishFrameProviderProduct({
    repository: store.repository,
    input: publishInput,
    clock: { now: () => CLOCK_NOW },
  });
}

async function expectFramePublicationError(
  action: () => Promise<unknown>,
  code: FramePublicationError["code"],
) {
  try {
    await action();
  } catch (error) {
    expect(error).toBeInstanceOf(FramePublicationError);
    expect((error as FramePublicationError).code).toBe(code);
    return error as FramePublicationError;
  }

  throw new Error(`Expected FramePublicationError ${code}.`);
}

function qualityAcknowledgementsFor({
  publicationInput,
  publicationSource,
}: {
  publicationInput: PublishFrameProviderProductInput;
  publicationSource: FramePublicationSource;
}): FramePublicationQualityAcknowledgement[] {
  const extraction =
    publicationSource.extraction?.category === "frame"
      ? publicationSource.extraction
      : null;
  const draft = prepareFramePublicationDraft({
    providerProduct: {
      providerProductId: publicationSource.providerProduct.id,
      reviewStatus: publicationSource.providerProduct.reviewStatus,
      reviewedCategory: publicationSource.providerProduct.reviewedCategory,
      title: publicationSource.providerProduct.title,
      imageUrl: publicationSource.providerProduct.imageUrl,
      classification: publicationSource.providerProduct.classification,
    },
    extraction,
    overrides: publicationInput.overrides,
  });
  const assessment = evaluateFramePublicationQuality({
    providerTitle: publicationSource.providerProduct.title,
    reviewedCategory: publicationSource.providerProduct.reviewedCategory as
      | "frame"
      | null,
    classification: publicationSource.providerProduct.classification,
    draft,
    extraction,
  });

  return assessment.warnings.map((warning) => ({
    code: warning.code,
    fingerprint: warning.fingerprint,
  }));
}

describe("frame publication nominal contract", () => {
  it("publishes a nominal frame after locking and rereading the source", async () => {
    const store = createStore();
    const result = await publishWithStore(store);

    expect(result).toMatchObject({
      providerProductId: "provider-product-1",
      publicationStatus: "published",
      changed: true,
    });
    expect(store.operationLog.slice(0, 3)).toEqual([
      "lock-provider",
      "read-source",
      "read-publication",
    ]);
  });

  it("uses the server-controlled frame category", async () => {
    const store = createStore();
    const result = await publishWithStore(store);

    expect(result.category).toBe("frame");
    expect(store.components[0]?.categoryId).toBe("category-frame");
  });

  it("inserts exactly the ten validated frame specifications", async () => {
    const store = createStore();
    await publishWithStore(store);

    expect(Object.keys(store.components[0]?.specifications ?? {})).toEqual([
      "wheelbase_mm",
      "max_prop_size_inches",
      "motor_mount_patterns_mm",
      "stack_mount_patterns_mm",
      "camera_widths_mm",
      "frame_weight_grams",
      "frame_format",
      "digital_vtx_mount_patterns_mm",
      "duct_diameter_mm",
      "frame_class",
    ]);
    expect(store.components[0]?.specifications).toEqual(completeSpecifications());
  });

  it("keeps the public component price null", async () => {
    const store = createStore();
    await publishWithStore(store);

    expect(store.components[0]?.priceCents).toBeNull();
  });

  it("creates an active public component", async () => {
    const store = createStore();
    const result = await publishWithStore(store);

    expect(store.components[0]?.catalogStatus).toBe("active");
    expect(result.componentCatalogStatus).toBe("active");
  });

  it("keeps withdrawnAt null", async () => {
    const store = createStore();
    await publishWithStore(store);

    expect(store.components[0]?.withdrawnAt).toBeNull();
  });

  it("links the created component through the publication foundation", async () => {
    const store = createStore();
    const result = await publishWithStore(store);

    expect(store.publications[0]?.publicComponentId).toBe(
      result.publicComponentId,
    );
    expect(store.events[0]?.nextPublicComponentId).toBe(
      result.publicComponentId,
    );
  });

  it("returns a deterministic result for the same source, input and clock", async () => {
    const first = await publishWithStore(createStore());
    const second = await publishWithStore(createStore());

    expect(first).toEqual(second);
  });
});

describe("frame publication preconditions", () => {
  it("rejects missing products and a source identity different from the locked product", async () => {
    await expectFramePublicationError(
      () =>
        publishWithStore(
          createStore(),
          input({ providerProductId: "  " }),
        ),
      "invalid-input",
    );
    await expectFramePublicationError(
      () => publishWithStore(createInMemoryFramePublicationRepository()),
      "provider-product-not-found",
    );

    const mismatchedStore = createStore();
    const mismatchedRepository: FramePublicationRepository = {
      withTransaction(operation) {
        return mismatchedStore.repository.withTransaction((transaction) =>
          operation({
            ...transaction,
            async getFramePublicationSource(readInput) {
              const currentSource =
                await transaction.getFramePublicationSource(readInput);

              if (!currentSource) {
                return null;
              }

              return {
                ...currentSource,
                providerProduct: {
                  ...currentSource.providerProduct,
                  id: "provider-product-2",
                },
              };
            },
          }),
        );
      },
    };

    await expectFramePublicationError(
      () =>
        publishFrameProviderProduct({
          repository: mismatchedRepository,
          input: input({ providerProductId: "provider-product-1" }),
          clock: { now: () => CLOCK_NOW },
        }),
      "invalid-database-data",
    );
    expect(mismatchedStore.operationLog).toEqual([
      "lock-provider",
      "read-source",
      "read-publication",
    ]);
    expect(mismatchedStore.components).toEqual([]);
    expect(mismatchedStore.publications).toEqual([]);
    expect(mismatchedStore.events).toEqual([]);
  });

  it("rejects provider products that are not approved", async () => {
    for (const reviewStatus of ["pending", "rejected"] as const) {
      await expectFramePublicationError(
        () =>
          publishWithStore(
            createStore({ sources: [source({ reviewStatus })] }),
          ),
        "review-not-approved",
      );
    }
  });

  it("rejects an absent reviewed category", async () => {
    await expectFramePublicationError(
      () =>
        publishWithStore(
          createStore({ sources: [source({ reviewedCategory: null })] }),
        ),
      "unsupported-category",
    );
  });

  it("rejects a non-frame reviewed category", async () => {
    await expectFramePublicationError(
      () =>
        publishWithStore(
          createStore({ sources: [source({ reviewedCategory: "motor" })] }),
      ),
      "unsupported-category",
    );

    const nonFrameExtraction: FramePublicationSource = {
      ...source(),
      extraction: {
        extractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
        category: "motor",
      },
    };
    await expectFramePublicationError(
      () =>
        publishWithStore(
          createStore({ sources: [nonFrameExtraction] }),
        ),
      "unsupported-category",
    );
  });

  it("rejects an incomplete readiness draft", async () => {
    await expectFramePublicationError(
      () =>
        publishWithStore(
          createStore(),
          input({ overrides: { brand: "ByFPV" } }),
        ),
      "draft-not-ready",
    );
  });

  it("rejects a missing public frame category before insertion", async () => {
    const store = createStore({ categories: [] });

    await expectFramePublicationError(
      () => publishWithStore(store),
      "public-category-not-found",
    );
    expect(store.components).toEqual([]);
  });

  it("allows an unlinked unpublished row and rejects an already linked one", async () => {
    const allowedStore = createStore({ publications: [publication()] });
    await publishWithStore(allowedStore);
    expect(allowedStore.publications[0]?.publicationStatus).toBe("published");

    await expectFramePublicationError(
      () =>
        publishWithStore(
          createStore({
            publications: [
              publication({ publicComponentId: "component-existing" }),
            ],
          }),
        ),
      "publication-already-linked",
    );
  });

  it("rejects published and withdrawn publication states", async () => {
    await expectFramePublicationError(
      () =>
        publishWithStore(
          createStore({
            publications: [
              publication({
                publicComponentId: "component-existing",
                publicationStatus: "published",
                publishedAt: CLOCK_NOW,
              }),
            ],
          }),
        ),
      "publication-already-published",
    );
    await expectFramePublicationError(
      () =>
        publishWithStore(
          createStore({
            publications: [
              publication({
                publicComponentId: "component-existing",
                publicationStatus: "withdrawn",
                withdrawnAt: CLOCK_NOW,
              }),
            ],
          }),
      ),
      "publication-withdrawn",
    );
    await expectFramePublicationError(
      () =>
        publishWithStore(
          createStore({
            publications: [
              publication({
                publicationStatus:
                  "archived" as ProviderProductPublication["publicationStatus"],
              }),
            ],
          }),
        ),
      "invalid-publication-state",
    );
  });
});

describe("frame publication quality acknowledgements", () => {
  it("rejects a quality blocker recalculated after the lock", async () => {
    const store = createStore({
      sources: [
        source({
          classification: { category: "motor", confidence: "high" },
        }),
      ],
    });

    await expectFramePublicationError(
      () => publishWithStore(store),
      "quality-blocked",
    );
    expect(store.operationLog).toEqual([
      "lock-provider",
      "read-source",
      "read-publication",
    ]);
  });

  it("rejects a current warning that is not acknowledged", async () => {
    await expectFramePublicationError(
      () =>
        publishWithStore(
          createStore({
            sources: [
              source({
                classification: { category: "unknown", confidence: "high" },
              }),
            ],
          }),
        ),
      "quality-warning-unacknowledged",
    );
  });

  it("publishes when the current warning has an exact acknowledgement", async () => {
    const publicationSource = source({
      classification: { category: "unknown", confidence: "high" },
    });
    const publicationInput = input();
    const result = await publishWithStore(
      createStore({ sources: [publicationSource] }),
      {
        ...publicationInput,
        acknowledgedQualityWarnings: qualityAcknowledgementsFor({
          publicationInput,
          publicationSource,
        }),
      },
    );

    expect(result.acknowledgedWarningCodes).toEqual([
      "classification-unknown",
    ]);
  });

  it("rejects stale acknowledgements", async () => {
    await expectFramePublicationError(
      () =>
        publishWithStore(createStore(), {
          ...input(),
          acknowledgedQualityWarnings: [
            {
              code: "classification-unknown",
              fingerprint:
                "frame-quality-v1:ffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff",
            },
          ],
        }),
      "stale-quality-acknowledgement",
    );
  });

  it("rejects an acknowledgement scoped to another provider product", async () => {
    const firstSource = source({
      classification: { category: "unknown", confidence: "high" },
    });
    const firstInput = input();
    const firstAcknowledgements = qualityAcknowledgementsFor({
      publicationInput: firstInput,
      publicationSource: firstSource,
    });
    const secondSource = source({
      id: "provider-product-2",
      classification: { category: "unknown", confidence: "high" },
    });

    await expectFramePublicationError(
      () =>
        publishWithStore(
          createStore({ sources: [secondSource] }),
          {
            ...input({ providerProductId: "provider-product-2" }),
            acknowledgedQualityWarnings: firstAcknowledgements,
          },
        ),
      "stale-quality-acknowledgement",
    );
  });

  it("publishes a warning-free frame without acknowledgements", async () => {
    const store = createStore();
    const sensitiveNote =
      "postgres://user:secret@remote.example/db SQL must not persist";
    const result = await publishWithStore(
      store,
      {
        ...input(),
        note: sensitiveNote,
      } as PublishFrameProviderProductInput,
    );

    expect(result.acknowledgedWarningCodes).toEqual([]);
    expect(store.events[0]?.note).toBeNull();
    expect(JSON.stringify(store.events[0]?.note)).not.toContain(sensitiveNote);
  });

  it("stores a stable note containing only acknowledged warning codes", async () => {
    const publicationSource = source({
      classification: { category: "unknown", confidence: "high" },
    });
    const publicationInput = input();
    const acknowledgements = qualityAcknowledgementsFor({
      publicationInput,
      publicationSource,
    });
    const firstStore = createStore({ sources: [publicationSource] });
    const secondStore = createStore({ sources: [publicationSource] });
    const sensitiveNote =
      "postgres://user:secret@remote.example/db SQL must not persist";

    await publishWithStore(firstStore, {
      ...publicationInput,
      acknowledgedQualityWarnings: acknowledgements,
      note: sensitiveNote,
    } as PublishFrameProviderProductInput);
    await publishWithStore(secondStore, {
      ...publicationInput,
      acknowledgedQualityWarnings: acknowledgements,
      note: "another forged free-form note",
    } as PublishFrameProviderProductInput);

    expect(firstStore.events[0]?.note).toBe(
      "quality-warnings-acknowledged:classification-unknown",
    );
    expect(firstStore.events[0]?.note).toBe(secondStore.events[0]?.note);
    expect(firstStore.events[0]?.note).not.toContain(sensitiveNote);
    expect(secondStore.events[0]?.note).not.toContain("forged free-form");
  });

  it("does not copy provider titles, evidence or fingerprints into the note", async () => {
    const publicationSource = source({
      classification: { category: "unknown", confidence: "high" },
    });
    const publicationInput = input();
    const store = createStore({ sources: [publicationSource] });
    const acknowledgements = qualityAcknowledgementsFor({
      publicationInput,
      publicationSource,
    });

    await publishWithStore(store, {
      ...publicationInput,
      acknowledgedQualityWarnings: acknowledgements,
    });

    const note = store.events[0]?.note ?? "";
    expect(note).not.toContain(publicationSource.providerProduct.title ?? "");
    expect(note).not.toContain("225mm wheelbase");
    expect(note).not.toContain("frame-quality-v1:");
  });
});

describe("frame publication public data", () => {
  it("does not publish an unconfirmed provider image", async () => {
    const store = createStore();
    const overridesWithoutImage = { ...input().overrides };
    delete overridesWithoutImage.imageUrl;

    await publishWithStore(
      store,
      input({ overrides: overridesWithoutImage }),
    );

    expect(store.components[0]?.imageUrl).toBeNull();
  });

  it("publishes an explicitly confirmed image override", async () => {
    const store = createStore();

    await publishWithStore(store, {
      ...input(),
      overrides: {
        ...input().overrides,
        imageUrl: "https://example.test/confirmed-frame.jpg",
      },
    });

    expect(store.components[0]?.imageUrl).toBe(
      "https://example.test/confirmed-frame.jpg",
    );

    await expectFramePublicationError(
      () =>
        publishWithStore(createStore(), {
          ...input(),
          overrides: {
            ...input().overrides,
            imageUrl: "javascript:alert(1)",
          },
        }),
      "draft-not-ready",
    );
  });

  it("keeps an explicitly confirmed null image", async () => {
    const store = createStore();
    await publishWithStore(store);

    expect(store.components[0]?.imageUrl).toBeNull();
  });

  it("uses the confirmed slug", async () => {
    const store = createStore();
    const result = await publishWithStore(store);

    expect(result.slug).toBe("byfpv-f225-frame");
    expect(store.components[0]?.slug).toBe("byfpv-f225-frame");
  });

  it("rejects a pre-existing slug before component insertion", async () => {
    const store = createStore({
      slugConflicts: [
        { id: "component-existing", slug: "byfpv-f225-frame" },
      ],
    });

    await expectFramePublicationError(
      () => publishWithStore(store),
      "slug-conflict",
    );
    expect(store.operationLog).toContain("slug-check");
    expect(store.operationLog).not.toContain("create-component");
  });

  it("preserves a safely mapped slug race", async () => {
    const store = createStore();
    const repository: FramePublicationRepository = {
      withTransaction(operation) {
        return store.repository.withTransaction((transaction) =>
          operation({
            ...transaction,
            async createPublicComponent() {
              throw new FramePublicationError(
                "slug-conflict",
                "Un composant public utilise déjà ce slug.",
              );
            },
          }),
        );
      },
    };

    await expectFramePublicationError(
      () =>
        publishFrameProviderProduct({
          repository,
          input: input(),
          clock: { now: () => CLOCK_NOW },
        }),
      "slug-conflict",
    );
    expect(store.components).toEqual([]);
  });

  it("rejects forged invalid or extra public specifications", async () => {
    const forged = {
      ...completeSpecifications(),
      wheelbase_mm: -225,
      unsupported_field: "must-not-be-published",
    };

    await expectFramePublicationError(
      () =>
        publishWithStore(createStore(), {
          ...input(),
          overrides: {
            ...input().overrides,
            specifications: forged as FrameSpecifications,
          },
        }),
      "draft-not-ready",
    );
  });

  it("never reads a caller or provider price into priceCents", async () => {
    const sourceWithPrivatePrice = {
      ...source(),
      providerProduct: {
        ...source().providerProduct,
        priceAmount: "129.99",
        priceCurrency: "EUR",
      },
    } as FramePublicationSource;
    const store = createStore({ sources: [sourceWithPrivatePrice] });

    await publishWithStore(
      store,
      { ...input(), priceCents: 12999 } as PublishFrameProviderProductInput,
    );

    expect(store.components[0]?.priceCents).toBeNull();
  });
});

describe("frame publication transaction and errors", () => {
  it("rolls back when public component insertion fails", async () => {
    const store = createStore({ failAfterComponentCreate: "component" });

    await expectFramePublicationError(
      () => publishWithStore(store),
      "public-component-insert-failed",
    );
    expect(store.components).toEqual([]);
    expect(store.publications).toEqual([]);
    expect(store.events).toEqual([]);
  });

  it("rolls back the component when the publication foundation fails", async () => {
    const store = createStore({ failAfterComponentCreate: "publication" });

    await expectFramePublicationError(
      () => publishWithStore(store),
      "publication-foundation-failed",
    );
    expect(store.components).toEqual([]);
    expect(store.publications).toEqual([]);
    expect(store.events).toEqual([]);
  });

  it("leaves no component, publication or event after an event failure", async () => {
    const store = createStore({ failAfterComponentCreate: "event" });

    await expectFramePublicationError(
      () => publishWithStore(store),
      "publication-foundation-failed",
    );
    expect(store.components).toEqual([]);
    expect(store.publications).toEqual([]);
    expect(store.events).toEqual([]);
  });

  it("sanitizes raw and spoofed errors while preserving true frame errors", async () => {
    const sensitive =
      "postgres://user:secret@remote.example/db SQL failed on remote.example";

    for (const transactionFailureError of [
      new Error(sensitive),
      Object.assign(new Error(sensitive), {
        name: "FramePublicationError",
        code: "slug-conflict",
      }),
    ]) {
      const error = await expectFramePublicationError(
        () =>
          publishWithStore(
            createStore({ transactionFailureError }),
          ),
        "repository-error",
      );

      expect(error.message).toBe("Publication frame impossible.");
      expect(error.message).not.toMatch(
        /postgres:\/\/|secret|SQL|remote\.example/,
      );
    }

    const trusted = new FramePublicationError(
      "slug-conflict",
      "Conflit de slug frame sûr.",
    );
    const preserved = await expectFramePublicationError(
      () =>
        publishWithStore(
          createStore({ transactionFailureError: trusted }),
        ),
      "slug-conflict",
    );

    expect(preserved).toBe(trusted);
    expect(preserved).toBeInstanceOf(ComponentPublicationDomainError);
  });
});
