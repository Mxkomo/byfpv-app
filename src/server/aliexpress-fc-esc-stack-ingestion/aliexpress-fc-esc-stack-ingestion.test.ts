import { describe, expect, it } from "vitest";
import type { ProductClassificationRepository } from "../product-classification/product-classification-types";
import { createInMemoryProductIngestionRepository } from "../product-ingestion/in-memory-product-ingestion-repository";
import { hashProviderPayload, sanitizeProviderPayload } from "../product-ingestion/provider-payload";
import type { ProductIngestionSource, ProviderIngestionRecord } from "../product-ingestion/product-ingestion-types";
import { createInMemoryProductSpecExtractionRepository } from "../product-spec-extraction/in-memory-product-spec-repository";
import { createInMemoryProviderMarketOfferRepository } from "../provider-market-offers/in-memory-provider-market-offer-repository";
import { parseAliExpressFcEscStackImportCliArgs } from "./aliexpress-fc-esc-stack-import-cli";
import {
  assertLocalAliExpressFcEscStackImportDatabase,
  runAliExpressFcEscStackImport,
} from "./aliexpress-fc-esc-stack-ingestion";
import {
  analyzeAliExpressFcEscStackRecord,
  classifyAliExpressFcEscStackRecord,
  extractAliExpressFcEscStackRecord,
} from "./fc-esc-stack-analysis";

const observedAt = new Date("2026-08-02T10:00:00.000Z");

function record(title: string, externalProductId = "stack-1"): ProviderIngestionRecord {
  const rawPayload = sanitizeProviderPayload({ product_id: externalProductId, product_title: title });
  return {
    snapshot: { provider: "aliexpress", externalProductId, rawPayload, payloadHash: hashProviderPayload(rawPayload), fetchedAt: observedAt },
    normalized: {
      provider: "aliexpress", externalProductId, title,
      imageUrl: "https://example.invalid/stack.jpg",
      productUrl: `https://www.aliexpress.com/item/${externalProductId}.html`,
      affiliateUrl: `https://s.click.aliexpress.com/e/${externalProductId}`,
      priceAmount: "89.90", priceCurrency: "EUR",
    },
  };
}

function source(records: ProviderIngestionRecord[]): ProductIngestionSource {
  return { async fetch() { return { fetchedCount: records.length, records, missingAffiliateLinkCount: 0 }; } };
}

function pipeline() {
  const products = createInMemoryProductIngestionRepository({ idPrefix: "stack-import" });
  const offers = createInMemoryProviderMarketOfferRepository();
  const extractions = createInMemoryProductSpecExtractionRepository({ products: [] });
  const classifications: unknown[] = [];
  const classification: ProductClassificationRepository = {
    async getUnclassifiedProducts() { return []; },
    async saveClassification(input) { classifications.push(structuredClone(input)); },
  };
  return {
    products, offers, extractions, classifications,
    repositories: { productIngestion: products.repository, classification, specExtraction: extractions.repository, marketOffer: offers.repository },
  };
}

describe("AliExpress FC + ESC Stack analysis", () => {
  it("classifie une stack complète et extrait uniquement les preuves explicites", () => {
    const item = record("SpeedyBee F405 V4 flight controller + BLS 55A 4-in-1 ESC stack 30.5x30.5mm 3-6S BMI270 6 UART");
    expect(classifyAliExpressFcEscStackRecord(item)).toMatchObject({ category: "fc-esc-stack", confidence: "high" });
    expect(extractAliExpressFcEscStackRecord(item)).toMatchObject({
      category: "fc-esc-stack",
      specs: {
        mountPatternMm: { value: "30.5x30.5", evidence: expect.stringContaining("30.5") },
        flightController: { mcu: { value: "F405" }, gyro: { value: "BMI270" }, uartCount: { value: 6 }, inputCellMax: { value: 6 } },
        esc: { architecture: { value: "4in1" }, continuousCurrentA: { value: 55 }, inputCellMax: { value: 6 } },
      },
    });
  });

  it.each([
    ["SpeedyBee F405 V4 flight controller 30.5x30.5", "standalone-fc"],
    ["BLS 55A 4-in-1 ESC 30.5x30.5", "standalone-esc"],
    ["F405 55A 4-in-1 ESC AIO all in one board", "aio"],
    ["FC ESC stack replacement cable connector", "accessory"],
  ])("rejette prudemment %s", (title) => {
    expect(classifyAliExpressFcEscStackRecord(record(title)).category).toBe("unknown");
  });

  it("signale les annonces multi-modèles et bundles optionnels", () => {
    const analysis = analyzeAliExpressFcEscStackRecord(record("SpeedyBee F405 V4 or Kakute H7 FC only / ESC only BLS 55A E55S 60A 4-in-1 ESC stack"));
    expect(analysis.ambiguities).toEqual(expect.arrayContaining([
      "multiple-fc-models", "multiple-esc-models", "multiple-esc-currents", "optional-or-variable-bundle",
    ]));
  });
});

describe("AliExpress FC + ESC Stack import", () => {
  it("exige execute + confirmation locale et refuse une base distante", () => {
    expect(parseAliExpressFcEscStackImportCliArgs(["--query", "stack", "--limit", "10", "--dry-run"])).toMatchObject({ dryRun: true, execute: false });
    expect(() => parseAliExpressFcEscStackImportCliArgs(["--query", "stack", "--limit", "10", "--execute"])).toThrow("Utilisation");
    expect(() => assertLocalAliExpressFcEscStackImportDatabase({ databaseUrl: "postgresql://user:secret@db.example.com/postgres" })).toThrow("base locale");
  });

  it("ne fait aucune écriture en dry-run", async () => {
    const store = pipeline();
    const summary = await runAliExpressFcEscStackImport({ source: source([record("F405 flight controller 55A 4-in-1 ESC stack")]), input: { query: "stack", limit: 10, market: "FR", dryRun: true } });
    expect(summary.targetCategoryCount).toBe(1);
    expect(store.products.products).toEqual([]);
    expect(store.offers.offers).toEqual([]);
  });

  it("persiste uniquement ingestion, classification, extraction et offre listing sans variant", async () => {
    const store = pipeline();
    const summary = await runAliExpressFcEscStackImport({
      source: source([record("F405 flight controller 55A 4-in-1 ESC stack 30.5x30.5mm 3-6S")]),
      repositories: store.repositories,
      input: { query: "stack", limit: 10, market: "FR", dryRun: false },
      clock: { now: () => observedAt },
    });
    expect(summary.persistedCount).toBe(1);
    expect(store.offers.offers).toHaveLength(1);
    expect(store.offers.offers[0]).toMatchObject({ scope: "listing", providerVariantId: null });
    expect(store.classifications).toHaveLength(1);
    expect(store.extractions.extractions).toHaveLength(1);
    expect(store.products.products[0]).toMatchObject({ reviewStatus: "pending" });
    expect(store.products.products[0]).not.toHaveProperty("reviewedCategory");
  });
});
