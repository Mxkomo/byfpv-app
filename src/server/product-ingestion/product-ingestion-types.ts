export type ProviderName = "aliexpress";

export type ProviderRawProductSnapshot = {
  provider: ProviderName;
  externalProductId: string;
  rawPayload: Record<string, unknown>;
  payloadHash: string;
  fetchedAt: Date;
};

export type NormalizedProviderProduct = {
  provider: ProviderName;
  externalProductId: string;
  title: string | null;
  imageUrl: string | null;
  productUrl: string | null;
  affiliateUrl: string | null;
  priceAmount: string | null;
  priceCurrency: string | null;
};

export type ProviderIngestionRecord = {
  snapshot: ProviderRawProductSnapshot;
  normalized: NormalizedProviderProduct;
};

export type ProviderIngestionRunStatus =
  | "running"
  | "succeeded"
  | "partial"
  | "failed";

export type ProviderProductReviewStatus = "pending" | "approved" | "rejected";

export type ProductIngestionInput = {
  keywords: string;
  limit: number;
  targetCurrency?: string;
  targetLanguage?: string;
  shipToCountry?: string;
};

export type ProductIngestionSummary = {
  runId: string;
  provider: ProviderName;
  sourceQuery: string;
  fetchedCount: number;
  uniqueProductCount: number;
  storedCount: number;
  missingAffiliateLinkCount: number;
};

export type PersistedProviderProductReference = {
  providerProductId: string;
  externalProductId: string;
  sourceSnapshotId: string;
};

export type ProductIngestionExecutionResult = {
  summary: ProductIngestionSummary;
  persistedProducts: PersistedProviderProductReference[];
};

export type ProductIngestionRun = {
  id: string;
  provider: ProviderName;
  sourceQuery: string;
  requestedLimit: number;
  status: ProviderIngestionRunStatus;
  startedAt: Date;
};

export type ProductIngestionRepository = {
  createRun(input: {
    provider: ProviderName;
    sourceQuery: string;
    requestedLimit: number;
    startedAt: Date;
  }): Promise<ProductIngestionRun>;
  persistRecords(input: {
    runId: string;
    records: ProviderIngestionRecord[];
    seenAt: Date;
  }): Promise<{
    storedCount: number;
    persistedProducts: PersistedProviderProductReference[];
  }>;
  completeRun(input: {
    runId: string;
    status: Exclude<ProviderIngestionRunStatus, "running" | "failed">;
    finishedAt: Date;
    fetchedCount: number;
    storedCount: number;
    errorCount: number;
  }): Promise<void>;
  failRun(input: {
    runId: string;
    finishedAt: Date;
    fetchedCount: number;
    storedCount: number;
    errorCount: number;
    safeErrorCode: string | null;
    safeErrorMessage: string;
  }): Promise<void>;
};

export type ProductIngestionSource = {
  fetch(input: ProductIngestionInput): Promise<{
    fetchedCount: number;
    records: ProviderIngestionRecord[];
    missingAffiliateLinkCount: number;
  }>;
};
