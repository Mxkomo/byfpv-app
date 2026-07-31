import type {
  NormalizedProviderProduct,
  PersistedProviderProductReference,
  ProductIngestionRepository,
  ProductIngestionRun,
  ProviderIngestionRecord,
  ProviderProductReviewStatus,
} from "./product-ingestion-types";

export type InMemoryProviderProduct = NormalizedProviderProduct & {
  id: string;
  reviewStatus: ProviderProductReviewStatus;
  firstSeenAt: Date;
  lastSeenAt: Date;
  lastIngestionRunId: string;
  lastSnapshotId: string;
  createdAt: Date;
  updatedAt: Date;
};

export type InMemoryProductSnapshot = {
  id: string;
  ingestionRunId: string;
  record: ProviderIngestionRecord;
};

type InMemoryRun = ProductIngestionRun & {
  finishedAt: Date | null;
  fetchedCount: number;
  storedCount: number;
  errorCount: number;
  safeErrorCode: string | null;
  safeErrorMessage: string | null;
};

function productKey(provider: string, externalProductId: string) {
  return `${provider}:${externalProductId}`;
}

export function createInMemoryProductIngestionRepository({
  idPrefix = "memory",
}: {
  idPrefix?: string;
} = {}) {
  let nextId = 1;
  const runs = new Map<string, InMemoryRun>();
  const snapshots: InMemoryProductSnapshot[] = [];
  const products = new Map<string, InMemoryProviderProduct>();

  function createId(kind: string) {
    const id = `${idPrefix}-${kind}-${nextId}`;
    nextId += 1;
    return id;
  }

  const repository: ProductIngestionRepository = {
    async createRun(input) {
      const run: InMemoryRun = {
        id: createId("run"),
        provider: input.provider,
        sourceQuery: input.sourceQuery,
        requestedLimit: input.requestedLimit,
        status: "running",
        startedAt: input.startedAt,
        finishedAt: null,
        fetchedCount: 0,
        storedCount: 0,
        errorCount: 0,
        safeErrorCode: null,
        safeErrorMessage: null,
      };

      runs.set(run.id, run);

      return run;
    },

    async persistRecords({ runId, records, seenAt }) {
      const persistedProducts: PersistedProviderProductReference[] = [];

      for (const record of records) {
        const snapshotId = createId("snapshot");

        snapshots.push({
          id: snapshotId,
          ingestionRunId: runId,
          record,
        });

        const key = productKey(
          record.normalized.provider,
          record.normalized.externalProductId,
        );
        const current = products.get(key);

        if (current) {
          products.set(key, {
            ...current,
            title: record.normalized.title,
            imageUrl: record.normalized.imageUrl,
            productUrl: record.normalized.productUrl,
            affiliateUrl: record.normalized.affiliateUrl,
            priceAmount: record.normalized.priceAmount,
            priceCurrency: record.normalized.priceCurrency,
            lastSeenAt: seenAt,
            lastIngestionRunId: runId,
            lastSnapshotId: snapshotId,
            updatedAt: seenAt,
          });
          persistedProducts.push({
            providerProductId: current.id,
            externalProductId: record.normalized.externalProductId,
            sourceSnapshotId: snapshotId,
          });
        } else {
          const providerProductId = createId("product");

          products.set(key, {
            id: providerProductId,
            ...record.normalized,
            reviewStatus: "pending",
            firstSeenAt: seenAt,
            lastSeenAt: seenAt,
            lastIngestionRunId: runId,
            lastSnapshotId: snapshotId,
            createdAt: seenAt,
            updatedAt: seenAt,
          });
          persistedProducts.push({
            providerProductId,
            externalProductId: record.normalized.externalProductId,
            sourceSnapshotId: snapshotId,
          });
        }
      }

      return { storedCount: records.length, persistedProducts };
    },

    async completeRun(input) {
      const run = runs.get(input.runId);

      if (!run) {
        return;
      }

      runs.set(input.runId, {
        ...run,
        status: input.status,
        finishedAt: input.finishedAt,
        fetchedCount: input.fetchedCount,
        storedCount: input.storedCount,
        errorCount: input.errorCount,
      });
    },

    async failRun(input) {
      const run = runs.get(input.runId);

      if (!run) {
        return;
      }

      runs.set(input.runId, {
        ...run,
        status: "failed",
        finishedAt: input.finishedAt,
        fetchedCount: input.fetchedCount,
        storedCount: input.storedCount,
        errorCount: input.errorCount,
        safeErrorCode: input.safeErrorCode,
        safeErrorMessage: input.safeErrorMessage,
      });
    },
  };

  return {
    repository,
    get runs() {
      return Array.from(runs.values());
    },
    get snapshots() {
      return snapshots.slice();
    },
    get products() {
      return Array.from(products.values());
    },
    setReviewStatus(provider: string, externalProductId: string, status: ProviderProductReviewStatus) {
      const key = productKey(provider, externalProductId);
      const product = products.get(key);

      if (product) {
        products.set(key, {
          ...product,
          reviewStatus: status,
        });
      }
    },
  };
}
