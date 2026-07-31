import "server-only";

export {
  createAliExpressProductIngestionSource,
  deduplicateIngestionRecordsByExternalProductId,
} from "./aliexpress-product-ingestion-source";
export {
  getProductIngestionDatabaseDiagnostic,
  isLocalProductIngestionDatabase,
  loadProductIngestionDatabaseConfig,
  type ProductIngestionDatabaseConfig,
} from "./database-config";
export { loadProductIngestionDatabaseConfigFromProcessEnv } from "./database-config.server";
export { ProductIngestionError } from "./product-ingestion-errors";
export {
  assertProviderPayloadSize,
  hashProviderPayload,
  sanitizeProviderPayload,
  stringifyCanonicalJson,
} from "./provider-payload";
export {
  deduplicateProviderIngestionRecords,
  runProductIngestion,
  runProductIngestionWithResult,
} from "./product-ingestion";
export { createPostgresProductIngestionRepository } from "./postgres-product-ingestion-repository";
export type {
  NormalizedProviderProduct,
  ProductIngestionInput,
  ProductIngestionExecutionResult,
  ProductIngestionRepository,
  ProductIngestionRun,
  ProductIngestionSource,
  ProductIngestionSummary,
  PersistedProviderProductReference,
  ProviderIngestionRecord,
  ProviderName,
  ProviderProductReviewStatus,
  ProviderRawProductSnapshot,
} from "./product-ingestion-types";
