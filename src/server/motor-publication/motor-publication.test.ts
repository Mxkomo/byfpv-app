import { describe, expect, it } from "vitest";
import type { MotorSpecifications } from "../../features/catalog/motor-specifications";
import { FPV_PRODUCT_SPEC_EXTRACTOR_VERSION } from "../product-spec-extraction/product-spec-extractor";
import type { MotorPublicationQualityAcknowledgement } from "../motor-publication-quality/motor-publication-quality-types";
import { evaluateMotorPublicationQuality } from "../motor-publication-quality/evaluate-motor-publication-quality";
import { prepareMotorPublicationDraft } from "../provider-publication-readiness/motor-publication-draft";
import type { ProviderProductPublication } from "../provider-product-publication";
import { createInMemoryMotorPublicationRepository } from "./in-memory-motor-publication-repository";
import { MotorPublicationError } from "./motor-publication-errors";
import { publishMotorProviderProduct } from "./motor-publication";
import {
  narrowMotorPublicationExtraction,
  resolveMotorPublicationConfirmedOverrides,
} from "./motor-publication-source";
import type {
  MotorPublicationSource,
  PublishMotorProviderProductInput,
} from "./motor-publication-types";

const CLOCK_NOW = new Date("2026-07-18T12:00:00.000Z");

function completeSpecifications(
  overrides: Partial<MotorSpecifications> = {},
): MotorSpecifications {
  return {
    stator_width_mm: 22,
    stator_height_mm: 7,
    kv: 1950,
    mount_pattern_mm: "16x16",
    propeller_mount_type: "standard-shaft",
    shaft_diameter_mm: 5,
    motor_weight_grams: 33,
    min_battery_cells: 4,
    max_battery_cells: 6,
    ...overrides,
  };
}

function source(
  overrides: Partial<MotorPublicationSource["providerProduct"]> = {},
): MotorPublicationSource {
  return {
    providerProduct: {
      id: "provider-product-1",
      reviewStatus: "approved",
      reviewedCategory: "motor",
      title: "T-Motor F60 Pro V 2207 1950KV brushless motor",
      imageUrl: "https://example.test/provider-motor.jpg",
      classification: { category: "motor", confidence: "high" },
      ...overrides,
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

function input(
  overrides: Partial<PublishMotorProviderProductInput> = {},
): PublishMotorProviderProductInput {
  return {
    providerProductId: "provider-product-1",
    overrides: {
      brand: "T-Motor",
      model: "F60 Pro V",
      slug: "t-motor-f60-pro-v-1950kv",
      description: null,
      imageUrl: null,
      specifications: completeSpecifications(),
    },
    humanConfirmations: {
      identity: true,
      specifications: true,
      technicalReference: {
        structuredSourceRevision: 4,
        variantResolutionKey: "variant-resolution:unavailable",
      },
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

async function expectMotorPublicationError(
  action: () => Promise<unknown>,
  code: MotorPublicationError["code"],
) {
  try {
    await action();
  } catch (error) {
    expect(error).toBeInstanceOf(MotorPublicationError);
    expect((error as MotorPublicationError).code).toBe(code);
    return error as MotorPublicationError;
  }

  throw new Error(`Expected MotorPublicationError ${code}.`);
}

function createStore(options: Parameters<typeof createInMemoryMotorPublicationRepository>[0] = {}) {
  return createInMemoryMotorPublicationRepository({
    sources: [source()],
    ...options,
  });
}

async function publishWithStore(
  store: ReturnType<typeof createInMemoryMotorPublicationRepository>,
  publishInput = input(),
) {
  return publishMotorProviderProduct({
    repository: store.repository,
    input: publishInput,
    clock: { now: () => CLOCK_NOW },
  });
}

function qualityAcknowledgementsFor({
  publicationInput,
  publicationSource,
}: {
  publicationInput: PublishMotorProviderProductInput;
  publicationSource: MotorPublicationSource;
}): MotorPublicationQualityAcknowledgement[] {
  const extraction = narrowMotorPublicationExtraction(
    publicationSource.extraction,
  );
  const confirmedOverrides = resolveMotorPublicationConfirmedOverrides({
    source: publicationSource,
    extraction,
    overrides: publicationInput.overrides,
    confirmations: publicationInput.humanConfirmations,
  });
  const draft = prepareMotorPublicationDraft({
    providerProduct: {
      providerProductId: publicationSource.providerProduct.id,
      reviewStatus: publicationSource.providerProduct.reviewStatus,
      reviewedCategory: publicationSource.providerProduct.reviewedCategory,
      title: publicationSource.providerProduct.title,
      imageUrl: publicationSource.providerProduct.imageUrl,
      classification: publicationSource.providerProduct.classification,
    },
    extraction,
    overrides: confirmedOverrides,
    confirmations: {
      identity: publicationInput.humanConfirmations?.identity ?? false,
    },
  });
  const assessment = evaluateMotorPublicationQuality({
    providerTitle: publicationSource.providerProduct.title,
    classification: publicationSource.providerProduct.classification,
    draft,
    extraction:
      publicationSource.extraction?.category === "motor"
        ? publicationSource.extraction
        : null,
  });

  return assessment.warnings.map((warning) => ({
    code: warning.code,
    fingerprint: warning.fingerprint,
  }));
}

describe("motor publication input and preconditions", () => {
  it("refuses a direct publication call without explicit human confirmations", async () => {
    const store = createStore();
    const directInput = { ...input(), humanConfirmations: undefined };

    await expectMotorPublicationError(
      () => publishWithStore(store, directInput),
      "draft-not-ready",
    );
    expect(store.components).toHaveLength(0);
    expect(store.publications).toHaveLength(0);
  });

  it("refuses publication when the confirmed variant reference is obsolete", async () => {
    const store = createStore();
    const staleInput = input();
    staleInput.humanConfirmations = {
      identity: true,
      specifications: true,
      technicalReference: {
        structuredSourceRevision: 4,
        variantResolutionKey: "variant-obsolete",
      },
    };

    await expectMotorPublicationError(
      () => publishWithStore(store, staleInput),
      "draft-not-ready",
    );
    expect(store.components).toHaveLength(0);
    expect(store.publications).toHaveLength(0);
  });


  it("rejects an empty providerProductId", async () => {
    await expectMotorPublicationError(
      () => publishWithStore(createStore(), input({ providerProductId: "  " })),
      "invalid-input",
    );
  });

  it("rejects a missing provider product", async () => {
    await expectMotorPublicationError(
      () => publishWithStore(createInMemoryMotorPublicationRepository()),
      "provider-product-not-found",
    );
  });

  it("rejects pending provider products", async () => {
    await expectMotorPublicationError(
      () => publishWithStore(createStore({ sources: [source({ reviewStatus: "pending" })] })),
      "review-not-approved",
    );
  });

  it("rejects rejected provider products", async () => {
    await expectMotorPublicationError(
      () => publishWithStore(createStore({ sources: [source({ reviewStatus: "rejected" })] })),
      "review-not-approved",
    );
  });

  it("rejects a missing reviewed category", async () => {
    await expectMotorPublicationError(
      () => publishWithStore(createStore({ sources: [source({ reviewedCategory: null })] })),
      "unsupported-category",
    );
  });

  it("rejects a non-motor reviewed category", async () => {
    await expectMotorPublicationError(
      () => publishWithStore(createStore({ sources: [source({ reviewedCategory: "propeller" })] })),
      "unsupported-category",
    );
  });

  it("publishes an approved motor provider product", async () => {
    const store = createStore();
    const result = await publishWithStore(store);

    expect(result).toMatchObject({
      providerProductId: "provider-product-1",
      category: "motor",
      publicationStatus: "published",
      componentCatalogStatus: "active",
      changed: true,
    });
  });

  it("ignores any caller-provided public price", async () => {
    const store = createStore();

    await publishWithStore(
      store,
      { ...input(), priceCents: 12345 } as PublishMotorProviderProductInput,
    );

    expect(store.components[0]?.priceCents).toBeNull();
  });
});

describe("motor publication readiness and quality", () => {
  it("rejects an incomplete draft", async () => {
    await expectMotorPublicationError(
      () =>
        publishWithStore(
          createStore(),
          input({ overrides: { brand: "T-Motor" } }),
        ),
      "draft-not-ready",
    );
  });

  it("ignores invalid technical values supplied by the browser", async () => {
    const store = createStore();

    await publishWithStore(
      store,
      input({
        overrides: {
          ...input().overrides,
          specifications: { ...completeSpecifications(), kv: 1950.5 },
        },
      }),
    );

    expect(store.components[0]?.specifications.kv).toBe(1950);
  });

  it("rejects high-confidence non-motor classification via quality", async () => {
    await expectMotorPublicationError(
      () =>
        publishWithStore(
          createStore({
            sources: [
              source({ classification: { category: "frame", confidence: "high" } }),
            ],
          }),
        ),
      "quality-blocked",
    );
  });

  it("rejects unacknowledged high-confidence unknown classification", async () => {
    await expectMotorPublicationError(
      () =>
        publishWithStore(
          createStore({
            sources: [
              source({ classification: { category: "unknown", confidence: "high" } }),
            ],
          }),
        ),
      "quality-warning-unacknowledged",
    );
  });

  it("accepts acknowledged high-confidence unknown classification", async () => {
    const publicationSource = source({
      classification: { category: "unknown", confidence: "high" },
    });
    const publicationInput = input();
    const store = createStore({ sources: [publicationSource] });

    const result = await publishWithStore(store, {
      ...publicationInput,
      acknowledgedQualityWarnings: qualityAcknowledgementsFor({
        publicationInput,
        publicationSource,
      }),
    });

    expect(result.acknowledgedWarningCodes).toEqual(["classification-unknown"]);
  });

  it("does not create an extraction warning from a tampered browser value", async () => {
    const store = createStore();

    const result = await publishWithStore(
      store,
      input({
        overrides: {
          ...input().overrides,
          specifications: { ...completeSpecifications(), kv: 1750 },
        },
      }),
    );

    expect(result.acknowledgedWarningCodes).toEqual([]);
    expect(store.components[0]?.specifications.kv).toBe(1950);
  });

  it("rejects stale quality acknowledgements", async () => {
    const publicationSource = source({
      classification: { category: "unknown", confidence: "high" },
    });
    const publicationInput = input();
    const currentAcknowledgements = qualityAcknowledgementsFor({
      publicationInput,
      publicationSource,
    });

    await expectMotorPublicationError(
      () =>
        publishWithStore(createStore({ sources: [publicationSource] }), {
          ...publicationInput,
          acknowledgedQualityWarnings: [
            ...currentAcknowledgements,
            {
              code: "missing-motor-title-signal",
              fingerprint: "motor-quality-v1:ffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff",
            },
          ],
        }),
      "stale-quality-acknowledgement",
    );
  });

  it("accepts all current warnings when acknowledged", async () => {
    const publicationInput = input();
    const publicationSource = source({
      classification: { category: "unknown", confidence: "high" },
    });
    const store = createStore({ sources: [publicationSource] });
    const result = await publishWithStore(store, {
      ...publicationInput,
      acknowledgedQualityWarnings: qualityAcknowledgementsFor({
        publicationInput,
        publicationSource,
      }),
    });

    expect(result.publicationStatus).toBe("published");
    expect(result.acknowledgedWarningCodes).toEqual([
      "classification-unknown",
    ]);
  });
});

describe("motor publication existing publication policy", () => {
  it("allows publication when no publication exists", async () => {
    const store = createStore();

    await publishWithStore(store);

    expect(store.publications[0]?.publicationStatus).toBe("published");
  });

  it("allows unpublished publication without a linked component", async () => {
    const store = createStore({ publications: [publication()] });

    await publishWithStore(store);

    expect(store.publications[0]?.publicationStatus).toBe("published");
  });

  it("rejects unpublished publication with a linked component", async () => {
    await expectMotorPublicationError(
      () =>
        publishWithStore(
          createStore({
            publications: [publication({ publicComponentId: "component-existing" })],
          }),
        ),
      "publication-already-linked",
    );
  });

  it("rejects an already published publication", async () => {
    await expectMotorPublicationError(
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
  });

  it("rejects withdrawn publication", async () => {
    await expectMotorPublicationError(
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
  });

  it("rejects an incoherent publication state", async () => {
    await expectMotorPublicationError(
      () =>
        publishWithStore(
          createStore({
            publications: [
              publication({
                publicationStatus: "archived" as ProviderProductPublication["publicationStatus"],
              }),
            ],
          }),
        ),
      "invalid-publication-state",
    );
  });
});

describe("motor publication public component mapping", () => {
  it("publishes the confirmed short slug instead of deriving one from the provider title", async () => {
    const publicationSource = source({
      title:
        "iFlight-Moteur FPV Unibell XING2 2207, 2750KV 4S / 1750KV 6S, avec arbre en alliage de titane de 5mm...",
      variantResolution: {
        status: "resolved",
        candidates: [
          { kv: 2750, batteryCells: 4, motorSize: "2207" },
          { kv: 1750, batteryCells: 6, motorSize: "2207" },
        ],
        resolvedVariantId: null,
        resolvedCandidate: {
          kv: 1750,
          batteryCells: 6,
          motorSize: "2207",
        },
      },
    });
    publicationSource.extraction = {
      extractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
      category: "motor",
      specifications: {
        kv: { value: 1750, confidence: "high", evidence: "review" },
        statorDiameterMm: { value: 22, confidence: "high", evidence: "review" },
        statorHeightMm: { value: 7, confidence: "high", evidence: "review" },
        mountPatternMm: { value: "16x16", confidence: "high", evidence: "review" },
        propellerMountType: { value: "standard-shaft", confidence: "high", evidence: "review" },
        shaftDiameterMm: { value: 5, confidence: "high", evidence: "review" },
        motorWeightGrams: { value: 30.5, confidence: "high", evidence: "review" },
        inputCellMin: { value: 6, confidence: "high", evidence: "review" },
        inputCellMax: { value: 6, confidence: "high", evidence: "review" },
      },
    };
    const store = createStore({ sources: [publicationSource] });

    await publishWithStore(
      store,
      input({
        overrides: {
          brand: "iFlight",
          model: "XING2 2207 1750KV",
          slug: "iflight-xing2-2207-1750kv",
          description: null,
          imageUrl: null,
        },
        humanConfirmations: {
          identity: true,
          specifications: true,
          technicalReference: {
            structuredSourceRevision: 4,
            variantResolutionKey: "motor-candidate-v1:1750:6:2207",
          },
        },
      }),
    );

    expect(store.components).toHaveLength(1);
    expect(store.components[0]).toMatchObject({
      brand: "iFlight",
      model: "XING2 2207 1750KV",
      slug: "iflight-xing2-2207-1750kv",
    });
    expect(store.components[0]?.slug).not.toContain("2750kv-4s");
  });

  it("resolves the public motor category", async () => {
    const store = createStore();

    await publishWithStore(store);

    expect(store.components[0]?.categoryId).toBe("category-motor");
  });

  it("inserts exactly the nine public motor specifications", async () => {
    const store = createStore();

    await publishWithStore(store);

    expect(Object.keys(store.components[0]?.specifications ?? {})).toEqual([
      "stator_width_mm",
      "stator_height_mm",
      "kv",
      "mount_pattern_mm",
      "propeller_mount_type",
      "shaft_diameter_mm",
      "motor_weight_grams",
      "min_battery_cells",
      "max_battery_cells",
    ]);
    expect(store.components[0]?.specifications).toEqual(completeSpecifications());
  });

  it("keeps price_cents null", async () => {
    const store = createStore();

    await publishWithStore(store);

    expect(store.components[0]?.priceCents).toBeNull();
  });

  it("creates an active catalog component", async () => {
    const store = createStore();

    await publishWithStore(store);

    expect(store.components[0]?.catalogStatus).toBe("active");
  });

  it("keeps withdrawn_at null", async () => {
    const store = createStore();

    await publishWithStore(store);

    expect(store.components[0]?.withdrawnAt).toBeNull();
  });

  it("does not publish a provider image that is only suggested", async () => {
    const store = createStore();
    const { imageUrl, ...overridesWithoutImage } = input().overrides;

    await publishWithStore(store, input({ overrides: overridesWithoutImage }));

    expect(imageUrl).toBeNull();
    expect(store.components[0]?.imageUrl).toBeNull();
  });

  it("publishes a human-confirmed image URL", async () => {
    const store = createStore();

    await publishWithStore(
      store,
      input({
        overrides: {
          ...input().overrides,
          imageUrl: "https://example.test/confirmed-motor.jpg",
        },
      }),
    );

    expect(store.components[0]?.imageUrl).toBe(
      "https://example.test/confirmed-motor.jpg",
    );
  });
});

describe("motor publication transaction ordering and rollback", () => {
  it("locks the provider before business reads", async () => {
    const store = createStore();

    await publishWithStore(store);

    expect(store.operationLog.slice(0, 3)).toEqual([
      "lock-provider",
      "read-source",
      "read-publication",
    ]);
  });

  it("recalculates readiness after the lock", async () => {
    const store = createStore();

    await publishWithStore(store);

    expect(store.operationLog.indexOf("read-source")).toBeGreaterThan(
      store.operationLog.indexOf("lock-provider"),
    );
  });

  it("recalculates quality after the lock", async () => {
    const store = createStore({
      sources: [source({ classification: { category: "frame", confidence: "high" } })],
    });

    await expectMotorPublicationError(
      () => publishWithStore(store),
      "quality-blocked",
    );
    expect(store.operationLog).toEqual([
      "lock-provider",
      "read-source",
      "read-publication",
    ]);
  });

  it("detects slug conflicts before insertion", async () => {
    const store = createStore({
      slugConflicts: [{ id: "component-existing", slug: input().overrides.slug ?? "" }],
    });

    await expectMotorPublicationError(
      () => publishWithStore(store),
      "slug-conflict",
    );
    expect(store.operationLog).toContain("slug-check");
    expect(store.operationLog).not.toContain("create-component");
  });

  it("rolls back component creation when a later publication step fails", async () => {
    const store = createStore({ failAfterComponentCreate: "publication" });

    await expectMotorPublicationError(
      () => publishWithStore(store),
      "publication-foundation-failed",
    );
    expect(store.components).toEqual([]);
    expect(store.publications).toEqual([]);
    expect(store.events).toEqual([]);
  });

  it("rolls back component, publication and event on raw foundation failure", async () => {
    const sensitiveMessage =
      "postgres://user:secret@remote.example/db SQL insert failed";
    const store = createStore({
      foundationFailureError: new Error(sensitiveMessage),
    });

    const error = await expectMotorPublicationError(
      () => publishWithStore(store),
      "publication-foundation-failed",
    );

    expect(error.message).not.toContain(sensitiveMessage);
    expect(error.message).not.toContain("postgres://");
    expect(error.message).not.toContain("remote.example");
    expect(store.components).toEqual([]);
    expect(store.publications).toEqual([]);
    expect(store.events).toEqual([]);
  });

  it("calls the publication foundation with the created component", async () => {
    const store = createStore();
    const result = await publishWithStore(store);

    expect(store.operationLog.at(-1)).toBe("publish");
    expect(store.publications[0]?.publicComponentId).toBe(result.publicComponentId);
    expect(store.events[0]?.nextPublicComponentId).toBe(result.publicComponentId);
  });
});
