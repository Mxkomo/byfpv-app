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
import { parseAliExpressVideoTransmitterImportCliArgs } from "./aliexpress-video-transmitter-import-cli";
import {
  createSafeAliExpressVideoTransmitterImportSummary,
  assertLocalAliExpressVideoTransmitterImportDatabase,
  runAliExpressVideoTransmitterImport,
} from "./aliexpress-video-transmitter-ingestion";

const firstDate = new Date("2026-08-04T10:00:00.000Z");

function createRecord(
  externalProductId: string,
  overrides: Partial<ProviderIngestionRecord["normalized"]> = {},
): ProviderIngestionRecord {
  const title =
    overrides.title ?? "5.8ghz VTX 400mw Analog Video Transmitter MMCX";
  const rawPayload = sanitizeProviderPayload({
    product_id: externalProductId,
    product_title: title,
    second_level_category_name: "Video Transmitter",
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
      imageUrl: "https://example.invalid/video-transmitter.jpg",
      productUrl: `https://www.aliexpress.com/item/${externalProductId}.html`,
      affiliateUrl: `https://s.click.aliexpress.com/e/${externalProductId}`,
      priceAmount: "33.59",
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
    idPrefix: "video-transmitter-import",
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

describe("AliExpress Video Transmitter import CLI", () => {
  it("exige un mode explicite et une confirmation locale en écriture", () => {
    expect(
      parseAliExpressVideoTransmitterImportCliArgs([
        "--query",
        "5.8g vtx analog transmitter",
        "--limit",
        "20",
        "--dry-run",
      ]),
    ).toEqual({
      query: "5.8g vtx analog transmitter",
      limit: 20,
      market: "FR",
      dryRun: true,
      execute: false,
      confirmLocalWrite: false,
    });

    expect(() =>
      parseAliExpressVideoTransmitterImportCliArgs([
        "--query",
        "vtx",
        "--limit",
        "20",
        "--execute",
      ]),
    ).toThrow("Utilisation");
  });

  it("refuse une base distante avant toute écriture", () => {
    expect(() =>
      assertLocalAliExpressVideoTransmitterImportDatabase({
        databaseUrl: "postgresql://user:secret@db.example.com:5432/postgres",
      }),
    ).toThrow("base locale");
  });
});

describe("AliExpress Video Transmitter import pipeline", () => {
  it("transmet la query exacte au client partagé et ne fait aucune écriture en dry-run", async () => {
    const pipeline = createPipeline();
    const { source, calls } = createSource([createRecord("vtx-1")]);
    const summary = await runAliExpressVideoTransmitterImport({
      source,
      input: {
        query: "5.8g vtx analog transmitter",
        limit: 20,
        market: "FR",
        dryRun: true,
      },
      clock: { now: () => firstDate },
    });

    expect(calls).toEqual([
      {
        keywords: "5.8g vtx analog transmitter",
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

  it("extrait uniquement les valeurs Video Transmitter explicitement présentes", async () => {
    const { source } = createSource([
      createRecord("vtx-2"),
      createRecord("vtx-3", {
        title: "VTX sans système vidéo ni puissance indiqués",
      }),
    ]);
    const summary = await runAliExpressVideoTransmitterImport({
      source,
      input: {
        query: "vtx",
        limit: 20,
        market: "FR",
        dryRun: true,
      },
      clock: { now: () => firstDate },
    });
    const safe = createSafeAliExpressVideoTransmitterImportSummary(summary);

    expect(safe.products[0]).toMatchObject({
      externalProductId: "vtx-2",
      classificationCategory: "video-transmitter",
      extractedVideoTransmitterSpecs: {
        videoSystem: { value: "analog" },
        outputPowerMw: { value: 400 },
        connector: { value: "mmcx" },
      },
    });
    expect(safe.products[1]).toMatchObject({
      externalProductId: "vtx-3",
    });
    expect(safe.products[1].extractedVideoTransmitterSpecs).not.toHaveProperty(
      "videoSystem",
    );
    expect(safe.products[1].extractedVideoTransmitterSpecs).not.toHaveProperty(
      "outputPowerMw",
    );
  });

  it("persiste uniquement en mode --execute et journalise la classification", async () => {
    const pipeline = createPipeline();
    const { source } = createSource([createRecord("vtx-4")]);
    const summary = await runAliExpressVideoTransmitterImport({
      source,
      repositories: pipeline.repositories,
      lookupRepository: pipeline.lookupRepository,
      input: {
        query: "5.8g vtx analog transmitter",
        limit: 20,
        market: "FR",
        dryRun: false,
      },
      clock: { now: () => firstDate },
    });

    expect(summary.persistedCount).toBe(1);
    expect(summary.createdCount).toBe(1);
    expect(pipeline.products.products).toHaveLength(1);
    expect(pipeline.classifications).toHaveLength(1);
    expect(pipeline.classifications[0]).toMatchObject({
      result: { category: "video-transmitter" },
    });
  });
});
