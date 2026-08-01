import { describe, expect, it } from "vitest";
import type { ProductClassificationRepository } from "../product-classification/product-classification-types";
import { createInMemoryProductIngestionRepository } from "../product-ingestion/in-memory-product-ingestion-repository";
import {
  hashProviderPayload,
  sanitizeProviderPayload,
} from "../product-ingestion/provider-payload";
import type {
  ProductIngestionSource,
  ProviderIngestionRecord,
} from "../product-ingestion/product-ingestion-types";
import { createInMemoryProductSpecExtractionRepository } from "../product-spec-extraction/in-memory-product-spec-repository";
import { createInMemoryProviderMarketOfferRepository } from "../provider-market-offers/in-memory-provider-market-offer-repository";
import { parseAliExpressFrameImportCliArgs } from "./aliexpress-frame-import-cli";
import {
  createSafeAliExpressFrameImportSummary,
  assertLocalAliExpressFrameImportDatabase,
  runAliExpressFrameImport,
} from "./aliexpress-frame-ingestion";

const firstDate = new Date("2026-08-01T10:00:00.000Z");
const secondDate = new Date("2026-08-01T11:00:00.000Z");

function createRecord(
  externalProductId: string,
  overrides: Partial<ProviderIngestionRecord["normalized"]> = {},
): ProviderIngestionRecord {
  const title =
    overrides.title ??
    "5 inch true-X FPV frame 225mm wheelbase motor mount 16x16 stack mount 30.5x30.5 19mm camera frame weight 120g carbon";
  const rawPayload = sanitizeProviderPayload({
    product_id: externalProductId,
    product_title: title,
    second_level_category_name: "FPV frame kit",
  });

  return {
    snapshot: {
      provider: "aliexpress",
      externalProductId,
      rawPayload,
      payloadHash: hashProviderPayload(rawPayload),
      fetchedAt: firstDate,
    },
    normalized: {
      provider: "aliexpress",
      externalProductId,
      title,
      imageUrl: "https://example.invalid/frame.jpg",
      productUrl: `https://www.aliexpress.com/item/${externalProductId}.html`,
      affiliateUrl: `https://s.click.aliexpress.com/e/${externalProductId}`,
      priceAmount: "35.90",
      priceCurrency: "EUR",
      ...overrides,
    },
  };
}

function createSource(records: ProviderIngestionRecord[]) {
  const calls: Array<Record<string, unknown>> = [];
  const source: ProductIngestionSource = {
    async fetch(input) {
      calls.push({ ...input });
      return {
        fetchedCount: records.length,
        records,
        missingAffiliateLinkCount: records.filter(
          (record) => record.normalized.affiliateUrl === null,
        ).length,
      };
    },
  };
  return { source, calls };
}

function createPipeline() {
  const products = createInMemoryProductIngestionRepository({
    idPrefix: "frame-import",
  });
  const offers = createInMemoryProviderMarketOfferRepository();
  const extractions = createInMemoryProductSpecExtractionRepository({
    products: [],
  });
  const classifications: Array<
    Parameters<ProductClassificationRepository["saveClassification"]>[0]
  > = [];
  const classification: ProductClassificationRepository = {
    async getUnclassifiedProducts() {
      return [];
    },
    async saveClassification(input) {
      classifications.push(structuredClone(input));
    },
  };

  return {
    repositories: {
      productIngestion: products.repository,
      classification,
      specExtraction: extractions.repository,
      marketOffer: offers.repository,
    },
    lookupRepository: {
      async findExistingExternalProductIds(input: {
        provider: "aliexpress";
        externalProductIds: readonly string[];
      }) {
        return new Set(
          products.products
            .filter(
              (product) =>
                product.provider === input.provider &&
                input.externalProductIds.includes(product.externalProductId),
            )
            .map((product) => product.externalProductId),
        );
      },
    },
    products,
    offers,
    extractions,
    classifications,
  };
}

describe("AliExpress Frame import CLI", () => {
  it("exige un mode explicite et une confirmation locale en écriture", () => {
    expect(
      parseAliExpressFrameImportCliArgs([
        "--query",
        "5 inch fpv frame 225mm carbon",
        "--limit",
        "20",
        "--dry-run",
      ]),
    ).toEqual({
      query: "5 inch fpv frame 225mm carbon",
      limit: 20,
      market: "FR",
      dryRun: true,
      execute: false,
      confirmLocalWrite: false,
    });

    expect(() =>
      parseAliExpressFrameImportCliArgs([
        "--query",
        "frame",
        "--limit",
        "20",
        "--execute",
      ]),
    ).toThrow("Utilisation");
  });

  it("refuse une base distante avant toute écriture", () => {
    expect(() =>
      assertLocalAliExpressFrameImportDatabase({
        databaseUrl: "postgresql://user:secret@db.example.com:5432/postgres",
      }),
    ).toThrow("base locale");
  });
});

describe("AliExpress Frame import pipeline", () => {
  it("transmet la query exacte au client partagé et ne fait aucune écriture en dry-run", async () => {
    const pipeline = createPipeline();
    const { source, calls } = createSource([createRecord("frame-1")]);
    const summary = await runAliExpressFrameImport({
      source,
      input: {
        query: "5 inch fpv frame 225mm carbon",
        limit: 20,
        market: "FR",
        dryRun: true,
      },
      clock: { now: () => firstDate },
    });

    expect(calls).toEqual([
      {
        keywords: "5 inch fpv frame 225mm carbon",
        limit: 20,
        shipToCountry: "FR",
        targetCurrency: "EUR",
        targetLanguage: "FR",
      },
    ]);
    expect(summary).toMatchObject({
      receivedCount: 1,
      targetCategoryCount: 1,
      persistedCount: 0,
    });
    expect(pipeline.products.products).toEqual([]);
    expect(pipeline.offers.offers).toEqual([]);
    expect(pipeline.extractions.extractions).toEqual([]);
  });

  it("extrait uniquement les valeurs Frame explicitement présentes", async () => {
    const summary = await runAliExpressFrameImport({
      source: createSource([createRecord("frame-explicit")]).source,
      input: {
        query: "frame",
        limit: 1,
        market: "FR",
        dryRun: true,
      },
    });

    expect(summary.items[0]?.extraction).toEqual({
      category: "frame",
      specs: {
        supportedPropSizeIn: expect.objectContaining({ value: 5 }),
        wheelbaseMm: expect.objectContaining({ value: 225 }),
        motorMountPatternsMm: expect.objectContaining({ value: ["16x16"] }),
        stackMountPatternsMm: expect.objectContaining({ value: ["30.5x30.5"] }),
        cameraWidthsMm: expect.objectContaining({ value: [19] }),
        frameWeightGrams: expect.objectContaining({ value: 120 }),
        frameFormat: expect.objectContaining({ value: "true-x" }),
      },
    });
  });

  it("reconnaît conservativement un titre Frame traduit en français", async () => {
    const summary = await runAliExpressFrameImport({
      source: createSource([
        createRecord("frame-fr", {
          title:
            "Kit de châssis FPV en fibre de carbone 5 pouces, empattement de 225 mm, pour FC F7",
        }),
      ]).source,
      input: {
        query: "frame",
        limit: 1,
        market: "FR",
        dryRun: true,
      },
    });

    expect(summary.items[0]?.classification).toMatchObject({
      category: "frame",
      confidence: "high",
    });
    expect(summary.items[0]?.extraction).toMatchObject({
      category: "frame",
      specs: {
        supportedPropSizeIn: { value: 5 },
        wheelbaseMm: { value: 225 },
      },
    });
  });

  it("persiste une offre listing sans provider variant ni approbation Review", async () => {
    const pipeline = createPipeline();
    const summary = await runAliExpressFrameImport({
      source: createSource([createRecord("frame-write")]).source,
      repositories: pipeline.repositories,
      lookupRepository: pipeline.lookupRepository,
      input: {
        query: "frame",
        limit: 1,
        market: "FR",
        dryRun: false,
      },
      clock: { now: () => firstDate },
    });

    expect(summary).toMatchObject({
      persistedCount: 1,
      createdCount: 1,
      updatedCount: 0,
    });
    expect(summary.items[0]).toMatchObject({
      offerScope: "listing",
      providerVariantId: null,
      persistenceOperation: "create",
    });
    expect(pipeline.products.products).toHaveLength(1);
    expect(pipeline.products.products[0]?.reviewStatus).toBe("pending");
    expect(pipeline.offers.offers).toMatchObject([
      {
        countryCode: "FR",
        scope: "listing",
        providerVariantId: null,
        price: { amount: "35.90", currency: "EUR" },
      },
    ]);
    expect(pipeline.extractions.extractions).toHaveLength(1);
  });

  it("conserve un snapshot append-only par run sans dupliquer le produit ni l’offre logique", async () => {
    const pipeline = createPipeline();
    const input = {
      query: "frame",
      limit: 1,
      market: "FR" as const,
      dryRun: false,
    };
    const first = await runAliExpressFrameImport({
      source: createSource([createRecord("same-frame")]).source,
      repositories: pipeline.repositories,
      lookupRepository: pipeline.lookupRepository,
      input,
      clock: { now: () => firstDate },
    });
    const second = await runAliExpressFrameImport({
      source: createSource([createRecord("same-frame")]).source,
      repositories: pipeline.repositories,
      lookupRepository: pipeline.lookupRepository,
      input,
      clock: { now: () => secondDate },
    });

    expect(first.createdCount).toBe(1);
    expect(second.updatedCount).toBe(1);
    expect(first.items[0]?.sourceSnapshotId).not.toBe(
      second.items[0]?.sourceSnapshotId,
    );
    expect(pipeline.products.products).toHaveLength(1);
    expect(pipeline.products.snapshots).toHaveLength(2);
    expect(pipeline.offers.offers).toHaveLength(1);
    expect(pipeline.offers.observations).toHaveLength(2);
    expect(pipeline.extractions.extractions).toHaveLength(1);
  });

  it("ne force pas les accessoires Frame en catégorie Frame", async () => {
    for (const [id, title] of [
      ["arm", "5 inch FPV frame replacement arm carbon"],
      ["bras", "Bras en fibre de carbone pour cadre FPV 5 pouces"],
      ["tpu", "TPU protection for 5 inch FPV frame"],
      ["canopy", "FPV camera canopy replacement accessory"],
    ] as const) {
      const summary = await runAliExpressFrameImport({
        source: createSource([createRecord(id, { title })]).source,
        input: {
          query: "frame",
          limit: 1,
          market: "FR",
          dryRun: true,
        },
      });

      expect(summary.items[0]?.classification.category).not.toBe("frame");
      expect(summary.items[0]?.extraction).toBeNull();
    }
  });

  it("signale plusieurs variantes sans créer de résolution synthétique", async () => {
    const summary = await runAliExpressFrameImport({
      source: createSource([
        createRecord("multi-frame", {
          title:
            "FPV frame 3 inch 3.5 inch 5 inch, 160mm wheelbase 225mm wheelbase, deadcat true-X, stack mount 20x20 stack mounting 30.5x30.5, 14mm camera 19mm camera analog HD",
        }),
      ]).source,
      input: {
        query: "frame",
        limit: 1,
        market: "FR",
        dryRun: true,
      },
    });
    const item = summary.items[0];

    expect(item?.analysis.ambiguities).toEqual(
      expect.arrayContaining([
        "multiple-prop-sizes",
        "multiple-wheelbases",
        "multiple-frame-formats",
        "multiple-stack-patterns",
        "multiple-camera-widths",
        "multiple-video-versions",
      ]),
    );
    expect(item?.providerVariantId).toBeNull();
    expect(item).not.toHaveProperty("resolvedCandidate");
  });

  it("retire les secrets et URLs affiliées du résumé console", async () => {
    const secret = "never-log-this";
    const summary = await runAliExpressFrameImport({
      source: createSource([
        createRecord("safe", {
          affiliateUrl: `https://example.invalid/${secret}`,
        }),
      ]).source,
      input: {
        query: "frame",
        limit: 1,
        market: "FR",
        dryRun: true,
      },
    });
    const output = JSON.stringify(createSafeAliExpressFrameImportSummary(summary));

    expect(output).not.toContain(secret);
    expect(output).not.toContain("affiliateUrl\"");
    expect(output).toContain("affiliateUrlAvailable");
  });
});
