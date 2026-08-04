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
import { parseAliExpressPropellerImportCliArgs } from "./aliexpress-propeller-import-cli";
import {
  createSafeAliExpressPropellerImportSummary,
  assertLocalAliExpressPropellerImportDatabase,
  runAliExpressPropellerImport,
} from "./aliexpress-propeller-ingestion";

const firstDate = new Date("2026-08-03T10:00:00.000Z");

function createRecord(
  externalProductId: string,
  overrides: Partial<ProviderIngestionRecord["normalized"]> = {},
): ProviderIngestionRecord {
  const title =
    overrides.title ??
    "5 inch tri-blade propeller pitch 4.3 for FPV racing drone";
  const rawPayload = sanitizeProviderPayload({
    product_id: externalProductId,
    product_title: title,
    second_level_category_name: "FPV propeller",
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
      imageUrl: "https://example.invalid/propeller.jpg",
      productUrl: `https://www.aliexpress.com/item/${externalProductId}.html`,
      affiliateUrl: `https://s.click.aliexpress.com/e/${externalProductId}`,
      priceAmount: "3.90",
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
    idPrefix: "propeller-import",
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

describe("AliExpress Propeller import CLI", () => {
  it("exige un mode explicite et une confirmation locale en écriture", () => {
    expect(
      parseAliExpressPropellerImportCliArgs([
        "--query",
        "5 inch tri-blade propeller",
        "--limit",
        "20",
        "--dry-run",
      ]),
    ).toEqual({
      query: "5 inch tri-blade propeller",
      limit: 20,
      market: "FR",
      dryRun: true,
      execute: false,
      confirmLocalWrite: false,
    });

    expect(() =>
      parseAliExpressPropellerImportCliArgs([
        "--query",
        "propeller",
        "--limit",
        "20",
        "--execute",
      ]),
    ).toThrow("Utilisation");
  });

  it("refuse une base distante avant toute écriture", () => {
    expect(() =>
      assertLocalAliExpressPropellerImportDatabase({
        databaseUrl: "postgresql://user:secret@db.example.com:5432/postgres",
      }),
    ).toThrow("base locale");
  });
});

describe("AliExpress Propeller import pipeline", () => {
  it("transmet la query exacte au client partagé et ne fait aucune écriture en dry-run", async () => {
    const pipeline = createPipeline();
    const { source, calls } = createSource([createRecord("propeller-1")]);
    const summary = await runAliExpressPropellerImport({
      source,
      input: {
        query: "5 inch tri-blade propeller",
        limit: 20,
        market: "FR",
        dryRun: true,
      },
      clock: { now: () => firstDate },
    });

    expect(calls).toEqual([
      {
        keywords: "5 inch tri-blade propeller",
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

  it("extrait uniquement les valeurs Propeller explicitement présentes", async () => {
    const { source } = createSource([
      createRecord("propeller-2"),
      createRecord("propeller-3", {
        title: "Gemfan 5 inch propeller, no pitch or blade count stated",
      }),
    ]);
    const summary = await runAliExpressPropellerImport({
      source,
      input: { query: "propeller", limit: 20, market: "FR", dryRun: true },
      clock: { now: () => firstDate },
    });
    const safe = createSafeAliExpressPropellerImportSummary(summary);

    expect(safe.products[0]).toMatchObject({
      externalProductId: "propeller-2",
      classificationCategory: "propeller",
      extractedPropellerSpecs: {
        diameterIn: { value: 5 },
        pitchIn: { value: 4.3 },
        bladeCount: { value: 3 },
      },
    });
    expect(safe.products[1]).toMatchObject({
      externalProductId: "propeller-3",
      classificationCategory: "propeller",
      extractedPropellerSpecs: {
        diameterIn: { value: 5 },
      },
    });
    expect(safe.products[1].extractedPropellerSpecs).not.toHaveProperty(
      "pitchIn",
    );
    expect(safe.products[1].extractedPropellerSpecs).not.toHaveProperty(
      "bladeCount",
    );
  });

  it("persiste uniquement en mode --execute et journalise la classification", async () => {
    const pipeline = createPipeline();
    const { source } = createSource([createRecord("propeller-4")]);
    const summary = await runAliExpressPropellerImport({
      source,
      repositories: pipeline.repositories,
      lookupRepository: pipeline.lookupRepository,
      input: {
        query: "5 inch tri-blade propeller",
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
      result: { category: "propeller" },
    });
  });
});
