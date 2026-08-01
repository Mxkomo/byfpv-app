import { describe, expect, it } from "vitest";
import type { ProductClassificationRepository } from "../product-classification/product-classification-types";
import {
  createInMemoryProductIngestionRepository,
} from "../product-ingestion/in-memory-product-ingestion-repository";
import {
  hashProviderPayload,
  sanitizeProviderPayload,
} from "../product-ingestion/provider-payload";
import type {
  ProductIngestionSource,
  ProviderIngestionRecord,
} from "../product-ingestion/product-ingestion-types";
import type {
  ProviderProductStructuredSpecSourceRepository,
  SaveProviderProductStructuredSpecSourceRepositoryInput,
} from "../provider-product-structured-spec-source/provider-product-structured-spec-source-types";
import { createInMemoryProviderMarketOfferRepository } from "../provider-market-offers/in-memory-provider-market-offer-repository";
import { createInMemoryProviderProductVariantResolutionRepository } from "../provider-product-variants/in-memory-provider-product-variant-resolution-repository";
import { createInMemoryProviderProductReviewRepository } from "../provider-product-review/in-memory-provider-product-review-repository";
import { getProviderProductReviewProduct } from "../provider-product-review/provider-product-review";
import { parseAliExpressMotorImportCliArgs } from "./aliexpress-motor-import-cli";
import {
  createSafeAliExpressMotorImportSummary,
  normalizeAliExpressMotorImportInput,
  runAliExpressMotorImport,
} from "./aliexpress-motor-ingestion";

const firstDate = new Date("2026-07-31T10:00:00.000Z");
const secondDate = new Date("2026-07-31T11:00:00.000Z");

function createRecord(
  externalProductId: string,
  overrides: Partial<ProviderIngestionRecord["normalized"]> = {},
): ProviderIngestionRecord {
  const rawPayload = sanitizeProviderPayload({
    product_id: externalProductId,
    product_title: "T-Motor 2207 brushless motor 1950KV",
    second_level_category_name: "FPV brushless motor",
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
      title: "T-Motor 2207 brushless motor 1950KV",
      imageUrl: "https://example.invalid/motor.jpg",
      productUrl: `https://www.aliexpress.com/item/${externalProductId}.html`,
      affiliateUrl: `https://s.click.aliexpress.com/e/${externalProductId}`,
      priceAmount: "17.90",
      priceCurrency: "EUR",
      ...overrides,
    },
  };
}

function createSource(records: ProviderIngestionRecord[]): ProductIngestionSource {
  return {
    async fetch(input) {
      expect(input).toMatchObject({
        shipToCountry: "FR",
        targetCurrency: "EUR",
        targetLanguage: "FR",
      });

      return {
        fetchedCount: records.length,
        records,
        missingAffiliateLinkCount: records.filter(
          (record) => record.normalized.affiliateUrl === null,
        ).length,
      };
    },
  };
}

function createPipelineRepositories() {
  const productStore = createInMemoryProductIngestionRepository();
  const offerStore = createInMemoryProviderMarketOfferRepository();
  const variantStore = createInMemoryProviderProductVariantResolutionRepository();
  const classifications: Array<
    Parameters<ProductClassificationRepository["saveClassification"]>[0]
  > = [];
  const structuredSources: Array<
    SaveProviderProductStructuredSpecSourceRepositoryInput<"motor">
  > = [];
  const structuredSourceEvents: Array<{
    providerProductId: string;
    sourceSnapshotId: string | null;
    extractionId: string;
    revision: number;
    specs: unknown;
  }> = [];
  const classification: ProductClassificationRepository = {
    async getUnclassifiedProducts() {
      return [];
    },
    async saveClassification(input) {
      classifications.push(structuredClone(input));
    },
  };
  const structuredSpecSource = {
    getSource: async () => null,
    async saveSourceAndExtraction(input: SaveProviderProductStructuredSpecSourceRepositoryInput<"motor">) {
      structuredSources.push(structuredClone(input));
      const extractionId = `extraction-${structuredSources.length}`;
      structuredSourceEvents.push({
        providerProductId: input.providerProductId,
        sourceSnapshotId: input.sourceSnapshotId,
        extractionId,
        revision: structuredSources.length,
        specs: structuredClone(input.extractionSpecs),
      });
      return {
        source: {
          id: `source-${structuredSources.length}`,
          providerProductId: input.providerProductId,
          category: "motor" as const,
          sourceVersion: "motor-draft-v1" as const,
          revision: structuredSources.length,
          currentExtractionId: extractionId,
          sourceSnapshotId: input.sourceSnapshotId,
          specs: input.draft,
          createdBy: input.createdBy,
          createdAt: input.extractedAt,
          updatedAt: input.extractedAt,
        },
        extractionId,
        extractorVersion: input.extractorVersion,
        changed: true,
      };
    },
    getFcEscStackSource: async () => null,
    saveFcEscStackSourceAndExtraction: async () => {
      throw new Error("Unexpected FC ESC stack save.");
    },
  } as unknown as ProviderProductStructuredSpecSourceRepository;

  return {
    repositories: {
      productIngestion: productStore.repository,
      classification,
      structuredSpecSource,
      marketOffer: offerStore.repository,
      variantResolution: variantStore.repository,
    },
    productStore,
    offerStore,
    variantStore,
    classifications,
    structuredSources,
    structuredSourceEvents,
  };
}

describe("AliExpress Motor import CLI", () => {
  it("parse la commande bornée demandée", () => {
    expect(
      parseAliExpressMotorImportCliArgs([
        "--query",
        "fpv motor 2207",
        "--limit",
        "5",
        "--market",
        "FR",
        "--dry-run",
      ]),
    ).toEqual({
      query: "fpv motor 2207",
      limit: 5,
      market: "FR",
      dryRun: true,
    });
  });

  it("refuse une pagination non bornée et un marché non FR", () => {
    expect(() =>
      parseAliExpressMotorImportCliArgs([
        "--query",
        "motor",
        "--limit",
        "51",
        "--market",
        "FR",
      ]),
    ).toThrow("Utilisation");
    expect(() =>
      normalizeAliExpressMotorImportInput({
        query: "motor",
        limit: 5,
        market: "DE",
        dryRun: true,
      }),
    ).toThrow("invalides");
  });
});

describe("AliExpress Motor import pipeline", () => {
  it("effectue un dry-run sans repository ni écriture", async () => {
    const summary = await runAliExpressMotorImport({
      source: createSource([createRecord("1001")]),
      input: {
        query: "fpv motor 2207",
        limit: 1,
        market: "FR",
        dryRun: true,
      },
      clock: { now: () => firstDate },
    });

    expect(summary).toMatchObject({
      dryRun: true,
      receivedCount: 1,
      validCount: 1,
      persistedCount: 0,
      motorClassificationCount: 1,
    });
    expect(summary.items[0]?.classification.category).toBe("motor");
    expect(summary.items[0]?.extraction).toMatchObject({
      category: "motor",
      specs: {
        kv: { value: 1950 },
        statorDiameterMm: { value: 22 },
        statorHeightMm: { value: 7 },
      },
    });
  });

  it("conserve un produit sans URL affiliée", async () => {
    const summary = await runAliExpressMotorImport({
      source: createSource([createRecord("1001", { affiliateUrl: null })]),
      input: {
        query: "fpv motor",
        limit: 1,
        market: "FR",
        dryRun: true,
      },
    });

    expect(summary.validCount).toBe(1);
    expect(summary.missingAffiliateLinkCount).toBe(1);
    expect(summary.items[0]?.affiliateUrlAvailable).toBe(false);
  });

  it("rejette individuellement un prix invalide sans perdre le batch", async () => {
    const summary = await runAliExpressMotorImport({
      source: createSource([
        createRecord("valid"),
        createRecord("invalid", { priceAmount: "free" }),
      ]),
      input: {
        query: "fpv motor",
        limit: 2,
        market: "FR",
        dryRun: true,
      },
    });

    expect(summary).toMatchObject({ validCount: 1, rejectedCount: 1 });
    expect(summary.rejections).toEqual([
      {
        externalProductId: "invalid",
        reason: "Prix AliExpress absent ou invalide.",
      },
    ]);
  });

  it("préserve une classification ambiguë en attente au lieu de forcer Motor", async () => {
    const summary = await runAliExpressMotorImport({
      source: createSource([
        createRecord("ambiguous", {
          title: "FPV replacement accessories bundle",
        }),
      ]),
      input: {
        query: "fpv motor",
        limit: 1,
        market: "FR",
        dryRun: true,
      },
    });

    expect(summary.items[0]?.classification.category).toBe("unknown");
    expect(summary.items[0]?.extraction).toBeNull();
  });

  it("persiste un produit unknown sans source ni extraction Motor canonique", async () => {
    const pipeline = createPipelineRepositories();
    const summary = await runAliExpressMotorImport({
      source: createSource([
        createRecord("ambiguous-write", {
          title: "FPV replacement accessories bundle",
        }),
      ]),
      repositories: pipeline.repositories,
      input: {
        query: "fpv motor",
        limit: 1,
        market: "FR",
        dryRun: false,
      },
      clock: { now: () => firstDate },
    });

    expect(summary).toMatchObject({
      persistedCount: 1,
      unknownClassificationCount: 1,
      motorClassificationCount: 0,
    });
    expect(pipeline.productStore.products).toHaveLength(1);
    expect(pipeline.classifications[0]?.result).toMatchObject({
      category: "unknown",
      confidence: "low",
    });
    expect(pipeline.structuredSources).toEqual([]);
    expect(pipeline.variantStore.resolutions.size).toBe(0);
  });

  it("conserve le produit réel ambigu sans créer de source Motor canonique", async () => {
    const pipeline = createPipelineRepositories();
    const title =
      "IFlight-Moteur FPV Unibell XING2 2207, 2750KV 4S / 1750KV 6S, avec arbre en alliage de titane de 5mm";
    const summary = await runAliExpressMotorImport({
      source: createSource([
        createRecord("1005005611180263", { title }),
      ]),
      repositories: pipeline.repositories,
      input: {
        query: "fpv motor 2207",
        limit: 1,
        market: "FR",
        dryRun: false,
      },
      clock: { now: () => firstDate },
    });
    const productId = summary.items[0]?.providerProductId ?? "";

    expect(summary.items[0]).toMatchObject({
      classification: { category: "motor" },
      variantResolution: {
        status: "ambiguous",
        detectedKvValues: [2750, 1750],
      },
      status: "persisted",
    });
    expect(summary.items[0]?.extraction).toMatchObject({
      category: "motor",
      specs: {
        statorDiameterMm: { value: 22 },
        statorHeightMm: { value: 7 },
      },
    });
    expect(
      (summary.items[0]?.extraction?.category === "motor" &&
        summary.items[0].extraction.specs.kv) ||
        undefined,
    ).toBeUndefined();
    expect(pipeline.structuredSources).toEqual([]);
    expect(pipeline.variantStore.resolutions.get(productId)).toMatchObject({
      status: "ambiguous",
      sourceSnapshotId: summary.items[0]?.sourceSnapshotId,
    });
  });

  it("ingère deux fois sans dupliquer le provider product et conserve l’historique", async () => {
    const pipeline = createPipelineRepositories();
    const input = {
      query: "fpv motor 2207",
      limit: 1,
      market: "FR" as const,
      dryRun: false,
    };

    const first = await runAliExpressMotorImport({
      source: createSource([createRecord("1001")]),
      repositories: pipeline.repositories,
      input,
      clock: { now: () => firstDate },
    });
    const second = await runAliExpressMotorImport({
      source: createSource([createRecord("1001")]),
      repositories: pipeline.repositories,
      input,
      clock: { now: () => secondDate },
    });

    expect(first.persistedCount).toBe(1);
    expect(second.persistedCount).toBe(1);
    expect(pipeline.productStore.products).toHaveLength(1);
    expect(pipeline.productStore.products[0]?.reviewStatus).toBe("pending");
    expect(pipeline.productStore.snapshots).toHaveLength(2);
    expect(pipeline.offerStore.offers).toHaveLength(1);
    expect(pipeline.offerStore.offers[0]).toMatchObject({
      scope: "listing",
      providerVariantId: null,
      countryCode: "FR",
      price: { amount: "17.90", currency: "EUR" },
      availabilityStatus: "unknown",
    });
    expect(pipeline.offerStore.observations).toHaveLength(2);
    expect(pipeline.classifications).toHaveLength(2);
    expect(pipeline.classifications[0]?.result.category).toBe("motor");
    expect(pipeline.variantStore.resolutions.size).toBe(1);
    expect(pipeline.variantStore.resolutionEvents).toHaveLength(2);
    expect(pipeline.variantStore.resolutions.get(
      pipeline.productStore.products[0]?.id ?? "",
    )).toMatchObject({
      status: "not-required",
      sourceSnapshotId: second.items[0]?.sourceSnapshotId,
    });
    expect(pipeline.structuredSources).toHaveLength(2);
    expect(pipeline.structuredSources[0]).toMatchObject({
      category: "motor",
      sourceSnapshotId: first.items[0]?.sourceSnapshotId,
      draft: {
        stator_width_mm: 22,
        stator_height_mm: 7,
        kv: 1950,
      },
      extractionSpecs: {
        kv: { value: 1950 },
      },
    });
    expect(pipeline.structuredSources[1]?.sourceSnapshotId).toBe(
      second.items[0]?.sourceSnapshotId,
    );
    expect(pipeline.structuredSourceEvents).toMatchObject([
      {
        revision: 1,
        sourceSnapshotId: first.items[0]?.sourceSnapshotId,
      },
      {
        revision: 2,
        sourceSnapshotId: second.items[0]?.sourceSnapshotId,
      },
    ]);
    expect(first.items[0]?.sourceSnapshotId).not.toBe(
      second.items[0]?.sourceSnapshotId,
    );
  });

  it("alimente Review depuis l’événement de source structurée canonique", async () => {
    const pipeline = createPipelineRepositories();
    const summary = await runAliExpressMotorImport({
      source: createSource([createRecord("review-motor")]),
      repositories: pipeline.repositories,
      input: {
        query: "fpv motor 2207",
        limit: 1,
        market: "FR",
        dryRun: false,
      },
      clock: { now: () => firstDate },
    });
    const product = pipeline.productStore.products[0];
    const event = pipeline.structuredSourceEvents[0];

    expect(product).toBeDefined();
    expect(event).toMatchObject({
      providerProductId: product?.id,
      sourceSnapshotId: summary.items[0]?.sourceSnapshotId,
      revision: 1,
      specs: {
        kv: { value: 1950 },
      },
    });

    const reviewStore = createInMemoryProviderProductReviewRepository({
      products: [
        {
          id: product?.id ?? "missing-product",
          provider: "aliexpress",
          externalProductId: "review-motor",
          title: product?.title ?? null,
          reviewStatus: "pending",
          reviewedCategory: null,
          price: { amount: "17.90", currency: "EUR" },
          supplierUrl: product?.affiliateUrl ?? null,
          imageUrls: product?.imageUrl ? [product.imageUrl] : [],
          classification: {
            category: "motor",
            confidence: "high",
            score: 100,
            version: "fpv-product-rules-v1",
          },
          structuredSpecSource: {
            category: "motor",
            revision: event?.revision ?? 0,
            updatedAt: firstDate,
          },
          specExtractions: event
            ? [
                {
                  id: event.extractionId,
                  category: "motor",
                  extractorVersion: "spec-rules-v3",
                  specs: event.specs,
                  extractedAt: firstDate,
                },
              ]
            : [],
          createdAt: firstDate,
          updatedAt: firstDate,
        },
      ],
    });

    const reviewProduct = await getProviderProductReviewProduct({
      repository: reviewStore.repository,
      providerProductId: product?.id ?? "missing-product",
    });

    expect(reviewProduct.structuredSpecSource).toMatchObject({
      category: "motor",
      revision: 1,
    });
    expect(reviewProduct.specExtraction).toMatchObject({
      id: event?.extractionId,
      specs: event?.specs,
    });
    expect(reviewProduct.specExtraction?.specs).not.toBe(
      pipeline.productStore.snapshots[0]?.record.snapshot.rawPayload,
    );
  });

  it("ne place aucun secret ni URL affiliée dans le résumé console", async () => {
    const secret = "do-not-log-this-secret";
    const summary = await runAliExpressMotorImport({
      source: createSource([
        createRecord("1001", {
          affiliateUrl: `https://example.invalid/${secret}`,
        }),
      ]),
      input: {
        query: "fpv motor",
        limit: 1,
        market: "FR",
        dryRun: true,
      },
    });
    const safeOutput = JSON.stringify(createSafeAliExpressMotorImportSummary(summary));
    const parsed = JSON.parse(safeOutput) as {
      products: Array<Record<string, unknown>>;
    };

    expect(safeOutput).not.toContain(secret);
    expect(parsed.products[0]).not.toHaveProperty("affiliateUrl");
    expect(safeOutput).toContain("affiliateUrlAvailable");
  });
});
