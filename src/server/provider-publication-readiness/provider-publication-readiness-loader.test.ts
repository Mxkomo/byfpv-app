import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { FPV_PRODUCT_SPEC_EXTRACTOR_VERSION } from "../product-spec-extraction/product-spec-extractor";
import type {
  ExtractedSpecConfidence,
  ExtractedSpecValue,
} from "../product-spec-extraction/product-spec-types";
import {
  createInMemoryProviderPublicationReadinessRepository,
  loadPropellerPublicationReadinessDraft,
  type InMemoryProviderPublicationReadinessSource,
} from "./index";

function extracted<T>(
  value: T,
  confidence: ExtractedSpecConfidence = "high",
  evidence = `${value}`,
): ExtractedSpecValue<T> {
  return {
    value,
    confidence,
    evidence,
  };
}

function source(
  overrides: {
    providerProduct?: Partial<
      InMemoryProviderPublicationReadinessSource["providerProduct"]
    >;
    extractions?: InMemoryProviderPublicationReadinessSource["extractions"];
  } = {},
): InMemoryProviderPublicationReadinessSource {
  return {
    providerProduct: {
      id: "provider-product-1",
      reviewStatus: "approved",
      reviewedCategory: "propeller",
      title: "HQProp 5x4.3x3 propeller",
      imageUrl: "https://example.test/propeller.jpg",
      ...overrides.providerProduct,
    },
    extractions: overrides.extractions ?? [
      {
        extractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
        category: "propeller",
        specifications: {
          diameterIn: extracted(5, "high", "5 inch"),
          pitchIn: extracted(4.3, "medium", "4.3 pitch"),
          bladeCount: extracted(3, "low", "3 blades"),
        },
      },
    ],
  };
}

function createRepository(
  sources: readonly InMemoryProviderPublicationReadinessSource[] = [source()],
) {
  return createInMemoryProviderPublicationReadinessRepository({ sources });
}

async function loadDraft(
  store = createRepository(),
  input: Partial<Parameters<typeof loadPropellerPublicationReadinessDraft>[0]> = {},
) {
  return loadPropellerPublicationReadinessDraft({
    repository: store.repository,
    providerProductId: "provider-product-1",
    ...input,
  });
}

async function expectAsyncError(promise: Promise<unknown>, code: string) {
  try {
    await promise;
    throw new Error("Expected provider publication readiness error.");
  } catch (error) {
    expect(error).toMatchObject({ code });
  }
}

describe("provider publication readiness in-memory repository", () => {
  it("returns an existing source", async () => {
    const store = createRepository();

    await expect(
      store.repository.getPropellerReadinessSource({
        providerProductId: "provider-product-1",
        extractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
      }),
    ).resolves.toMatchObject({
      providerProduct: { id: "provider-product-1" },
    });
  });

  it("returns null when the provider product is absent", async () => {
    const store = createRepository([]);

    await expect(
      store.repository.getPropellerReadinessSource({
        providerProductId: "missing",
        extractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
      }),
    ).resolves.toBeNull();
  });

  it("keeps a present extraction", async () => {
    const store = createRepository();
    const result = await store.repository.getPropellerReadinessSource({
      providerProductId: "provider-product-1",
      extractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
    });

    expect(result?.extraction).toMatchObject({
      extractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
      category: "propeller",
    });
  });

  it("keeps a null extraction", async () => {
    const store = createRepository([source({ extractions: [] })]);
    const result = await store.repository.getPropellerReadinessSource({
      providerProductId: "provider-product-1",
      extractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
    });

    expect(result?.extraction).toBeNull();
  });

  it("maps repository failures safely", async () => {
    const store = createInMemoryProviderPublicationReadinessRepository({
      sources: [source()],
      failReads: true,
    });

    await expectAsyncError(
      store.repository.getPropellerReadinessSource({
        providerProductId: "provider-product-1",
        extractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
      }),
      "repository-error",
    );
  });
});

describe("provider publication readiness loader preconditions", () => {
  it("accepts a valid id", async () => {
    const draft = await loadDraft();

    expect(draft.providerProductId).toBe("provider-product-1");
  });

  it("rejects an empty id", async () => {
    const store = createRepository();

    await expectAsyncError(
      loadDraft(store, { providerProductId: " " }),
      "invalid-input",
    );
    expect(store.reads).toHaveLength(0);
  });

  it("returns not-found when the provider is absent", async () => {
    const store = createRepository([]);

    await expectAsyncError(loadDraft(store), "not-found");
  });

  it("lets the mapper reject pending provider products", async () => {
    const store = createRepository([
      source({ providerProduct: { reviewStatus: "pending" } }),
    ]);

    await expectAsyncError(loadDraft(store), "invalid-input");
  });

  it("lets the mapper reject unsupported reviewed categories", async () => {
    const store = createRepository([
      source({ providerProduct: { reviewedCategory: "motor" } }),
    ]);

    await expectAsyncError(loadDraft(store), "unsupported-category");
  });
});

describe("provider publication readiness current extraction", () => {
  it("requests FPV_PRODUCT_SPEC_EXTRACTOR_VERSION from the repository", async () => {
    const store = createRepository();

    await loadDraft(store);

    expect(store.reads[0]).toEqual({
      providerProductId: "provider-product-1",
      extractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
    });
  });

  it("passes v2 extraction to the mapper", async () => {
    const draft = await loadDraft();

    expect(draft.specifications.diameter_inches).toMatchObject({
      source: "extracted",
      value: 5,
    });
  });

  it("accepts absent extraction", async () => {
    const store = createRepository([source({ extractions: [] })]);
    const draft = await loadDraft(store);

    expect(draft.specifications.diameter_inches.status).toBe("missing");
  });

  it("does not select older extraction versions in the memory contract", async () => {
    const store = createRepository([
      source({
        extractions: [
          {
            extractorVersion: "spec-rules-v1",
            category: "propeller",
            specifications: {
              diameterIn: extracted(6),
            },
          },
        ],
      }),
    ]);
    const draft = await loadDraft(store);

    expect(draft.specifications.diameter_inches.status).toBe("missing");
  });

  it("propagates incompatible extraction categories safely", async () => {
    const store = createRepository([
      source({
        extractions: [
          {
            extractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
            category: "motor",
          },
        ],
      }),
    ]);

    await expectAsyncError(loadDraft(store), "unsupported-category");
  });

  it("propagates incompatible extraction versions safely", async () => {
    const store = createRepository();
    store.repository.getPropellerReadinessSource = async () => ({
      providerProduct: source().providerProduct,
      extraction: {
        extractorVersion: "spec-rules-v1",
        category: "propeller",
        specifications: {},
      },
    });

    await expectAsyncError(loadDraft(store), "unsupported-version");
  });
});

describe("provider publication readiness draft output", () => {
  it("returns providerProductId", async () => {
    const draft = await loadDraft();

    expect(draft.providerProductId).toBe("provider-product-1");
  });

  it("returns reviewedCategory propeller", async () => {
    const draft = await loadDraft();

    expect(draft.reviewedCategory).toBe("propeller");
  });

  it("keeps the diameter suggestion", async () => {
    const draft = await loadDraft();

    expect(draft.specifications.diameter_inches).toMatchObject({
      status: "suggested",
      value: 5,
    });
  });

  it("keeps confidence and evidence", async () => {
    const draft = await loadDraft();

    expect(draft.specifications.pitch_inches).toMatchObject({
      confidence: "medium",
      evidence: "4.3 pitch",
    });
  });

  it("returns missing fields when extraction is absent", async () => {
    const store = createRepository([source({ extractions: [] })]);
    const draft = await loadDraft(store);

    expect(draft.readiness.missingFields).toContain(
      "specifications.diameter_inches",
    );
  });

  it("keeps priceCents null", async () => {
    const draft = await loadDraft();

    expect(draft.price.priceCents).toBeNull();
  });
});

describe("provider publication readiness overrides", () => {
  it("turns brand override into confirmed human input", async () => {
    const draft = await loadDraft(createRepository(), {
      overrides: { brand: "HQProp" },
    });

    expect(draft.identity.brand).toEqual({
      status: "confirmed",
      source: "human",
      value: "HQProp",
    });
  });

  it("replaces extracted specs with a human override", async () => {
    const draft = await loadDraft(createRepository(), {
      overrides: {
        specifications: {
          diameter_inches: 5.2,
        },
      },
    });

    expect(draft.specifications.diameter_inches).toEqual({
      status: "confirmed",
      source: "human",
      value: 5.2,
    });
  });

  it("rejects invalid overrides", async () => {
    await expectAsyncError(
      loadDraft(createRepository(), {
        overrides: {
          specifications: {
            diameter_inches: 0,
          },
        },
      }),
      "invalid-input",
    );
  });

  it("does not persist overrides into the repository", async () => {
    const store = createRepository();

    await loadDraft(store, { overrides: { brand: "HQProp" } });
    const secondDraft = await loadDraft(store);

    expect(secondDraft.identity.brand.status).toBe("missing");
    expect(store.sources[0]?.providerProduct).not.toHaveProperty("brand");
  });
});

describe("provider publication readiness safety and projection", () => {
  it("keeps the source contract free of raw payload, global price, and market offer fields", async () => {
    const store = createRepository();
    const result = await store.repository.getPropellerReadinessSource({
      providerProductId: "provider-product-1",
      extractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
    });
    const serialized = JSON.stringify(result);

    expect(serialized).not.toContain("rawPayload");
    expect(serialized).not.toContain("priceAmount");
    expect(serialized).not.toContain("priceCurrency");
    expect(serialized).not.toContain("marketOffer");
  });

  it("keeps the PostgreSQL repository read-only with a minimal projection", () => {
    const sourceText = readFileSync(
      "src/server/provider-publication-readiness/postgres-provider-publication-readiness-repository.ts",
      "utf8",
    ).toLowerCase();

    expect(sourceText).not.toMatch(/\bselect\s+\*/);
    expect(sourceText).not.toMatch(/\binsert\b|\bupdate\b|\bdelete\b/);
    expect(sourceText).not.toContain("raw_payload");
    expect(sourceText).not.toContain("price_amount");
    expect(sourceText).not.toContain("price_currency");
    expect(sourceText).not.toContain("provider_product_market_offers");
    expect(sourceText).toContain(
      "extraction.id = source.current_extraction_id",
    );
    expect(sourceText).toContain(
      "extraction.extraction_origin = 'structured-source'",
    );
    expect(sourceText).not.toContain("order by spec.extracted_at desc");
  });
});
