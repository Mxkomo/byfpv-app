import { describe, expect, it } from "vitest";
import type { SearchAliExpressProductsInput } from "../aliexpress/aliexpress-client";
import type {
  AliExpressAffiliateLink,
  AliExpressProductRecord,
} from "../aliexpress/aliexpress-schemas";
import { AliExpressError } from "../aliexpress/aliexpress-errors";
import {
  createAliExpressProductIngestionSource,
  deduplicateIngestionRecordsByExternalProductId,
} from "./aliexpress-product-ingestion-source";
import {
  ProductIngestionError,
  toSafeRepositoryError,
} from "./product-ingestion-errors";
import { isLocalDatabaseHostname } from "./database-config";
import {
  hashProviderPayload,
  MAX_PROVIDER_PAYLOAD_BYTES,
  sanitizeProviderPayload,
} from "./provider-payload";
import { createInMemoryProductIngestionRepository } from "./in-memory-product-ingestion-repository";
import { runProductIngestion } from "./product-ingestion";
import type {
  ProductIngestionSource,
  ProviderIngestionRecord,
} from "./product-ingestion-types";

const firstDate = new Date("2026-07-14T10:00:00.000Z");
const secondDate = new Date("2026-07-14T11:00:00.000Z");

function createAliProductRecord(
  id: string,
  overrides: Partial<AliExpressProductRecord["normalized"]> = {},
  raw: Record<string, unknown> = {},
): AliExpressProductRecord {
  return {
    rawProduct: {
      product_id: id,
      product_title: `Product ${id}`,
      ...raw,
    },
    normalized: {
      externalId: id,
      title: `Product ${id}`,
      imageUrl: `https://example.invalid/${id}.jpg`,
      productUrl: `https://www.aliexpress.com/item/${id}.html`,
      price: { amount: "12.34", currency: "EUR" },
      ...overrides,
    },
  };
}

function createMockAliExpressClient({
  products,
  links = [],
}: {
  products: AliExpressProductRecord[];
  links?: AliExpressAffiliateLink[];
}) {
  const searchCalls: SearchAliExpressProductsInput[] = [];
  const linkCalls: Array<{ sourceUrls: string[]; shipToCountry?: string }> = [];

  return {
    searchCalls,
    linkCalls,
    client: {
      async searchProductRecords(input: SearchAliExpressProductsInput) {
        searchCalls.push(input);
        return products;
      },
      async generateAffiliateLinks(input: {
        sourceUrls: string[];
        shipToCountry?: string;
      }) {
        linkCalls.push(input);
        return links;
      },
    },
  };
}

function createRecord(
  externalProductId: string,
  overrides: Partial<ProviderIngestionRecord["normalized"]> = {},
): ProviderIngestionRecord {
  const rawPayload = sanitizeProviderPayload({
    product_id: externalProductId,
    product_title: `Product ${externalProductId}`,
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
      title: `Product ${externalProductId}`,
      imageUrl: `https://example.invalid/${externalProductId}.jpg`,
      productUrl: `https://www.aliexpress.com/item/${externalProductId}.html`,
      affiliateUrl: `https://s.click.aliexpress.com/e/${externalProductId}`,
      priceAmount: "12.34",
      priceCurrency: "EUR",
      ...overrides,
    },
  };
}

function createStaticSource({
  records,
  fetchedCount = records.length,
  missingAffiliateLinkCount = 0,
}: {
  records: ProviderIngestionRecord[];
  fetchedCount?: number;
  missingAffiliateLinkCount?: number;
}): ProductIngestionSource {
  return {
    async fetch() {
      return {
        fetchedCount,
        records,
        missingAffiliateLinkCount,
      };
    },
  };
}

describe("provider payload and hash", () => {
  it("assainit un objet simple", () => {
    const payload = sanitizeProviderPayload({
      product_id: "1",
      product_title: "Motor",
    });

    expect(payload).toEqual({
      product_id: "1",
      product_title: "Motor",
    });
    expect(typeof payload).toBe("object");
    expect(Array.isArray(payload)).toBe(false);
    expect(typeof JSON.stringify(payload)).toBe("string");
    expect(sanitizeProviderPayload({ id: "1", title: "Motor" })).toEqual({
      id: "1",
      title: "Motor",
    });
  });

  it("assainit récursivement les objets", () => {
    expect(
      sanitizeProviderPayload({
        product: { app_key: "secret", title: "Motor" },
      }),
    ).toEqual({ product: { title: "Motor" } });
  });

  it("assainit les tableaux", () => {
    expect(
      sanitizeProviderPayload({
        items: [{ title: "A", token: "hidden" }, { title: "B" }],
      }),
    ).toEqual({ items: [{ title: "A" }, { title: "B" }] });
  });

  it("ne mute pas l’entrée", () => {
    const input = { title: "Motor", sign: "hidden" };
    const snapshot = structuredClone(input);

    sanitizeProviderPayload(input);

    expect(input).toEqual(snapshot);
  });

  it("supprime les clés sensibles", () => {
    expect(
      sanitizeProviderPayload({
        secret: "a",
        signature: "b",
        access_token: "c",
        tracking_id: "d",
        cookie: "e",
        authorization: "f",
        safe: "ok",
      }),
    ).toEqual({ safe: "ok" });
  });

  it("refuse un payload trop volumineux", () => {
    expect(() =>
      sanitizeProviderPayload({ value: "x".repeat(MAX_PROVIDER_PAYLOAD_BYTES) }),
    ).toThrow(ProductIngestionError);
  });

  it("produit un hash déterministe malgré l’ordre des clés", () => {
    expect(hashProviderPayload({ a: 1, b: 2 })).toBe(
      hashProviderPayload({ b: 2, a: 1 }),
    );
    expect(hashProviderPayload({ z: 1, a: 2, é: 3, 中: 4 })).toBe(
      hashProviderPayload({ 中: 4, é: 3, a: 2, z: 1 }),
    );
  });

  it("change le hash quand le payload change", () => {
    expect(hashProviderPayload({ a: 1 })).not.toBe(hashProviderPayload({ a: 2 }));
  });
});

describe("AliExpress ingestion source", () => {
  it("normalise la recherche", async () => {
    const { client, searchCalls } = createMockAliExpressClient({
      products: [createAliProductRecord("1")],
    });
    const source = createAliExpressProductIngestionSource({ client });

    await source.fetch({ keywords: "  fpv motor  ", limit: 1, targetCurrency: "EUR" });

    expect(searchCalls[0]).toMatchObject({
      keywords: "fpv motor",
      page: 1,
      pageSize: 1,
      targetCurrency: "EUR",
    });
  });

  it("conserve le produit brut", async () => {
    const { client } = createMockAliExpressClient({
      products: [createAliProductRecord("1", {}, { custom_field: "value" })],
    });
    const source = createAliExpressProductIngestionSource({ client });
    const result = await source.fetch({ keywords: "fpv", limit: 1 });

    expect(result.records[0]?.snapshot.rawPayload).toMatchObject({
      custom_field: "value",
    });
    expect(typeof result.records[0]?.snapshot.rawPayload).toBe("object");
    expect(result.records[0]?.snapshot.rawPayload).not.toEqual(
      JSON.stringify(result.records[0]?.snapshot.rawPayload),
    );
  });

  it("assainit le produit brut", async () => {
    const { client } = createMockAliExpressClient({
      products: [createAliProductRecord("1", {}, { tracking_id: "hidden" })],
    });
    const source = createAliExpressProductIngestionSource({ client });
    const result = await source.fetch({ keywords: "fpv", limit: 1 });

    expect(result.records[0]?.snapshot.rawPayload).not.toHaveProperty("tracking_id");
  });

  it("génère les liens affiliés en batch", async () => {
    const { client, linkCalls } = createMockAliExpressClient({
      products: [createAliProductRecord("1"), createAliProductRecord("2")],
    });
    const source = createAliExpressProductIngestionSource({ client });

    await source.fetch({ keywords: "fpv", limit: 2, shipToCountry: "FR" });

    expect(linkCalls[0]).toEqual({
      sourceUrls: [
        "https://www.aliexpress.com/item/1.html",
        "https://www.aliexpress.com/item/2.html",
      ],
      shipToCountry: "FR",
    });
  });

  it("associe les liens par sourceUrl", async () => {
    const { client } = createMockAliExpressClient({
      products: [createAliProductRecord("1"), createAliProductRecord("2")],
      links: [
        {
          sourceUrl: "https://www.aliexpress.com/item/2.html",
          affiliateUrl: "https://s.click.aliexpress.com/e/2",
        },
        {
          sourceUrl: "https://www.aliexpress.com/item/1.html",
          affiliateUrl: "https://s.click.aliexpress.com/e/1",
        },
      ],
    });
    const source = createAliExpressProductIngestionSource({ client });
    const result = await source.fetch({ keywords: "fpv", limit: 2 });

    expect(result.records.map((record) => record.normalized.affiliateUrl)).toEqual([
      "https://s.click.aliexpress.com/e/1",
      "https://s.click.aliexpress.com/e/2",
    ]);
  });

  it("conserve un produit sans URL", async () => {
    const { client } = createMockAliExpressClient({
      products: [createAliProductRecord("1", { productUrl: null })],
    });
    const source = createAliExpressProductIngestionSource({ client });
    const result = await source.fetch({ keywords: "fpv", limit: 1 });

    expect(result.records[0]?.normalized.affiliateUrl).toBeNull();
    expect(result.missingAffiliateLinkCount).toBe(0);
  });

  it("compte un lien affilié manquant", async () => {
    const { client } = createMockAliExpressClient({
      products: [createAliProductRecord("1")],
      links: [],
    });
    const source = createAliExpressProductIngestionSource({ client });
    const result = await source.fetch({ keywords: "fpv", limit: 1 });

    expect(result.missingAffiliateLinkCount).toBe(1);
  });

  it("conserve les produits lors d’une indisponibilité affiliée récupérable", async () => {
    const source = createAliExpressProductIngestionSource({
      client: {
        async searchProductRecords() {
          return [createAliProductRecord("1")];
        },
        async generateAffiliateLinks() {
          throw new AliExpressError({
            category: "timeout",
            operation: "affiliate-link",
            message: "Service affilié temporairement indisponible.",
          });
        },
      },
    });
    const result = await source.fetch({ keywords: "fpv motor", limit: 1 });

    expect(result.records).toHaveLength(1);
    expect(result.records[0]?.normalized.affiliateUrl).toBeNull();
    expect(result.missingAffiliateLinkCount).toBe(1);
  });

  it.each([
    ["configuration", undefined],
    ["remote-api", undefined],
    ["invalid-response", undefined],
    ["http", 401],
  ] as const)(
    "propage une erreur affiliée non récupérable %s",
    async (category, httpStatus) => {
      const error = new AliExpressError({
        category,
        operation: "affiliate-link",
        httpStatus,
        remoteCode: category === "remote-api" ? "SIGNATURE_INVALID" : undefined,
        message: "Échec affilié sûr.",
      });
      const source = createAliExpressProductIngestionSource({
        client: {
          async searchProductRecords() {
            return [createAliProductRecord("1")];
          },
          async generateAffiliateLinks() {
            throw error;
          },
        },
      });

      await expect(
        source.fetch({ keywords: "fpv motor", limit: 1 }),
      ).rejects.toBe(error);
    },
  );

  it.each(["INVALID_APP_KEY", "SIGNATURE_INVALID"])(
    "fait échouer l’ingestion pour l’erreur d’authentification %s",
    async (remoteCode) => {
      const error = new AliExpressError({
        category: "remote-api",
        operation: "affiliate-link",
        remoteCode,
        message: "Erreur API AliExpress distante.",
      });
      const source = createAliExpressProductIngestionSource({
        client: {
          async searchProductRecords() {
            return [createAliProductRecord("1")];
          },
          async generateAffiliateLinks() {
            throw error;
          },
        },
      });

      await expect(
        source.fetch({ keywords: "fpv motor", limit: 1 }),
      ).rejects.toMatchObject({ category: "remote-api", remoteCode });
    },
  );

  it.each([429, 500, 503])(
    "conserve le produit pour une erreur HTTP affiliée récupérable %s",
    async (httpStatus) => {
      const source = createAliExpressProductIngestionSource({
        client: {
          async searchProductRecords() {
            return [createAliProductRecord("1")];
          },
          async generateAffiliateLinks() {
            throw new AliExpressError({
              category: "http",
              operation: "affiliate-link",
              httpStatus,
              message: "Service affilié temporairement indisponible.",
            });
          },
        },
      });

      const result = await source.fetch({ keywords: "fpv motor", limit: 1 });

      expect(result.records[0]?.normalized.affiliateUrl).toBeNull();
    },
  );

  it("ne masque pas une erreur inattendue ni son type", async () => {
    const unexpected = new TypeError("Contrat affilié invalide.");
    const source = createAliExpressProductIngestionSource({
      client: {
        async searchProductRecords() {
          return [createAliProductRecord("1")];
        },
        async generateAffiliateLinks() {
          throw unexpected;
        },
      },
    });

    await expect(
      source.fetch({ keywords: "fpv motor", limit: 1 }),
    ).rejects.toBe(unexpected);
  });

  it("déduplique par externalProductId", async () => {
    const { client } = createMockAliExpressClient({
      products: [createAliProductRecord("1"), createAliProductRecord("1")],
    });
    const source = createAliExpressProductIngestionSource({ client });
    const result = await source.fetch({ keywords: "fpv", limit: 2 });

    expect(result.fetchedCount).toBe(2);
    expect(result.records).toHaveLength(1);
    expect(deduplicateIngestionRecordsByExternalProductId(result.records)).toHaveLength(1);
  });
});

describe("product ingestion orchestrator", () => {
  it("termine un run réussi", async () => {
    const store = createInMemoryProductIngestionRepository();
    const summary = await runProductIngestion({
      source: createStaticSource({ records: [createRecord("1")] }),
      repository: store.repository,
      input: { keywords: "fpv", limit: 1 },
      clock: { now: () => firstDate },
    });

    expect(summary.runId).toBe("memory-run-1");
    expect(store.runs[0]?.status).toBe("succeeded");
  });

  it("retourne le compte fetched", async () => {
    const store = createInMemoryProductIngestionRepository();
    const summary = await runProductIngestion({
      source: createStaticSource({ records: [createRecord("1")], fetchedCount: 3 }),
      repository: store.repository,
      input: { keywords: "fpv", limit: 3 },
      clock: { now: () => firstDate },
    });

    expect(summary.fetchedCount).toBe(3);
  });

  it("retourne le compte unique", async () => {
    const store = createInMemoryProductIngestionRepository();
    const summary = await runProductIngestion({
      source: createStaticSource({ records: [createRecord("1"), createRecord("1")] }),
      repository: store.repository,
      input: { keywords: "fpv", limit: 2 },
      clock: { now: () => firstDate },
    });

    expect(summary.uniqueProductCount).toBe(1);
    expect(summary.storedCount).toBe(1);
    expect(store.snapshots).toHaveLength(1);
  });

  it("retourne le compte stored", async () => {
    const store = createInMemoryProductIngestionRepository();
    const summary = await runProductIngestion({
      source: createStaticSource({ records: [createRecord("1"), createRecord("2")] }),
      repository: store.repository,
      input: { keywords: "fpv", limit: 2 },
      clock: { now: () => firstDate },
    });

    expect(summary.storedCount).toBe(2);
  });

  it("retourne le compte missingAffiliateLink", async () => {
    const store = createInMemoryProductIngestionRepository();
    const summary = await runProductIngestion({
      source: createStaticSource({
        records: [createRecord("1")],
        missingAffiliateLinkCount: 1,
      }),
      repository: store.repository,
      input: { keywords: "fpv", limit: 1 },
      clock: { now: () => firstDate },
    });

    expect(summary.missingAffiliateLinkCount).toBe(1);
    expect(store.runs[0]?.status).toBe("partial");
  });

  it("relance un échec source", async () => {
    const store = createInMemoryProductIngestionRepository();
    const source: ProductIngestionSource = {
      async fetch() {
        throw new ProductIngestionError("source-error", "Source indisponible.");
      },
    };

    await expect(
      runProductIngestion({
        source,
        repository: store.repository,
        input: { keywords: "fpv", limit: 1 },
        clock: { now: () => firstDate },
      }),
    ).rejects.toMatchObject({ code: "source-error" });
    const failingFailRunRepository = {
      ...store.repository,
      async failRun() {
        throw new Error("raw database failRun failure");
      },
    };

    await expect(
      runProductIngestion({
        source,
        repository: failingFailRunRepository,
        input: { keywords: "fpv", limit: 1 },
        clock: { now: () => firstDate },
      }),
    ).rejects.toMatchObject({
      code: "source-error",
      message: "Source indisponible.",
    });
    await expect(
      runProductIngestion({
        source,
        repository: failingFailRunRepository,
        input: { keywords: "fpv", limit: 1 },
        clock: { now: () => firstDate },
      }),
    ).rejects.not.toThrow("raw database failRun failure");

    const unknownRepositoryError = toSafeRepositoryError(
      new Error(
        "raw PostgreSQL DETAIL provider_product_snapshots_raw_payload_is_object password",
      ),
      "Persistance des produits fournisseur impossible.",
    );
    expect(unknownRepositoryError).toMatchObject({
      code: "repository-error",
      message: "Persistance des produits fournisseur impossible.",
    });
    expect(String(unknownRepositoryError)).not.toContain("raw PostgreSQL DETAIL");
    expect(unknownRepositoryError.message).not.toContain(
      "provider_product_snapshots_raw_payload_is_object",
    );

    const safeRepositoryError = new ProductIngestionError(
      "repository-error",
      "Erreur repository sûre.",
    );
    expect(
      toSafeRepositoryError(
        safeRepositoryError,
        "Persistance des produits fournisseur impossible.",
      ),
    ).toBe(safeRepositoryError);
  });

  it("marque failRun avec une erreur sûre", async () => {
    const store = createInMemoryProductIngestionRepository();
    const source: ProductIngestionSource = {
      async fetch() {
        throw new Error("secret raw failure");
      },
    };

    await expect(
      runProductIngestion({
        source,
        repository: store.repository,
        input: { keywords: "fpv", limit: 1 },
        clock: { now: () => firstDate },
      }),
    ).rejects.toThrow("Erreur d’ingestion fournisseur.");
    expect(store.runs[0]).toMatchObject({
      status: "failed",
      safeErrorMessage: "Erreur d’ingestion fournisseur.",
    });
  });

  it("ne retourne aucun raw payload", async () => {
    const store = createInMemoryProductIngestionRepository();
    const summary = await runProductIngestion({
      source: createStaticSource({ records: [createRecord("1")] }),
      repository: store.repository,
      input: { keywords: "fpv", limit: 1 },
      clock: { now: () => firstDate },
    });

    expect(JSON.stringify(summary)).not.toContain("rawPayload");
    expect(summary).not.toHaveProperty("records");
  });
});

describe("product ingestion repository idempotence", () => {
  it("crée un nouveau produit pending", async () => {
    expect(isLocalDatabaseHostname("localhost")).toBe(true);
    expect(isLocalDatabaseHostname("127.0.0.1")).toBe(true);
    expect(isLocalDatabaseHostname("::1")).toBe(true);
    expect(isLocalDatabaseHostname("[::1]")).toBe(true);
    expect(isLocalDatabaseHostname("db.example.com")).toBe(false);

    const store = createInMemoryProductIngestionRepository();
    const run = await store.repository.createRun({
      provider: "aliexpress",
      sourceQuery: "fpv",
      requestedLimit: 1,
      startedAt: firstDate,
    });

    await store.repository.persistRecords({
      runId: run.id,
      records: [createRecord("1")],
      seenAt: firstDate,
    });

    expect(store.products[0]?.reviewStatus).toBe("pending");
  });

  it("réingère sans duplication", async () => {
    const store = createInMemoryProductIngestionRepository();
    const run = await store.repository.createRun({
      provider: "aliexpress",
      sourceQuery: "fpv",
      requestedLimit: 1,
      startedAt: firstDate,
    });

    await store.repository.persistRecords({
      runId: run.id,
      records: [createRecord("1")],
      seenAt: firstDate,
    });
    await store.repository.persistRecords({
      runId: run.id,
      records: [createRecord("1")],
      seenAt: secondDate,
    });

    expect(store.products).toHaveLength(1);
  });

  it("préserve firstSeen", async () => {
    const store = createInMemoryProductIngestionRepository();
    const run = await store.repository.createRun({
      provider: "aliexpress",
      sourceQuery: "fpv",
      requestedLimit: 1,
      startedAt: firstDate,
    });

    await store.repository.persistRecords({
      runId: run.id,
      records: [createRecord("1")],
      seenAt: firstDate,
    });
    await store.repository.persistRecords({
      runId: run.id,
      records: [createRecord("1")],
      seenAt: secondDate,
    });

    expect(store.products[0]?.firstSeenAt).toEqual(firstDate);
  });

  it("met à jour lastSeen", async () => {
    const store = createInMemoryProductIngestionRepository();
    const run = await store.repository.createRun({
      provider: "aliexpress",
      sourceQuery: "fpv",
      requestedLimit: 1,
      startedAt: firstDate,
    });

    await store.repository.persistRecords({
      runId: run.id,
      records: [createRecord("1")],
      seenAt: firstDate,
    });
    await store.repository.persistRecords({
      runId: run.id,
      records: [createRecord("1")],
      seenAt: secondDate,
    });

    expect(store.products[0]?.lastSeenAt).toEqual(secondDate);
  });

  it("met à jour les champs machine", async () => {
    const store = createInMemoryProductIngestionRepository();
    const run = await store.repository.createRun({
      provider: "aliexpress",
      sourceQuery: "fpv",
      requestedLimit: 1,
      startedAt: firstDate,
    });

    await store.repository.persistRecords({
      runId: run.id,
      records: [createRecord("1", { title: "Old" })],
      seenAt: firstDate,
    });
    await store.repository.persistRecords({
      runId: run.id,
      records: [createRecord("1", { title: "New", priceAmount: "14.00" })],
      seenAt: secondDate,
    });

    expect(store.products[0]).toMatchObject({
      title: "New",
      priceAmount: "14.00",
    });
  });

  it("préserve approved", async () => {
    const store = createInMemoryProductIngestionRepository();
    const run = await store.repository.createRun({
      provider: "aliexpress",
      sourceQuery: "fpv",
      requestedLimit: 1,
      startedAt: firstDate,
    });

    await store.repository.persistRecords({
      runId: run.id,
      records: [createRecord("1")],
      seenAt: firstDate,
    });
    store.setReviewStatus("aliexpress", "1", "approved");
    await store.repository.persistRecords({
      runId: run.id,
      records: [createRecord("1")],
      seenAt: secondDate,
    });

    expect(store.products[0]?.reviewStatus).toBe("approved");
  });

  it("préserve rejected", async () => {
    const store = createInMemoryProductIngestionRepository();
    const run = await store.repository.createRun({
      provider: "aliexpress",
      sourceQuery: "fpv",
      requestedLimit: 1,
      startedAt: firstDate,
    });

    await store.repository.persistRecords({
      runId: run.id,
      records: [createRecord("1")],
      seenAt: firstDate,
    });
    store.setReviewStatus("aliexpress", "1", "rejected");
    await store.repository.persistRecords({
      runId: run.id,
      records: [createRecord("1")],
      seenAt: secondDate,
    });

    expect(store.products[0]?.reviewStatus).toBe("rejected");
  });

  it("conserve chaque observation persistée comme un snapshot append-only", async () => {
    const store = createInMemoryProductIngestionRepository();
    const run = await store.repository.createRun({
      provider: "aliexpress",
      sourceQuery: "fpv",
      requestedLimit: 1,
      startedAt: firstDate,
    });

    await store.repository.persistRecords({
      runId: run.id,
      records: [createRecord("1")],
      seenAt: firstDate,
    });
    await store.repository.persistRecords({
      runId: run.id,
      records: [createRecord("1")],
      seenAt: secondDate,
    });

    expect(store.snapshots.map((snapshot) => snapshot.id)).toEqual([
      "memory-snapshot-2",
      "memory-snapshot-4",
    ]);
  });
});
