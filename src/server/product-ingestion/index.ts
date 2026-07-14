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
} from "./product-ingestion";
export { createPostgresProductIngestionRepository } from "./postgres-product-ingestion-repository";
export type {
  NormalizedProviderProduct,
  ProductIngestionInput,
  ProductIngestionRepository,
  ProductIngestionRun,
  ProductIngestionSource,
  ProductIngestionSummary,
  ProviderIngestionRecord,
  ProviderName,
  ProviderProductReviewStatus,
  ProviderRawProductSnapshot,
} from "./product-ingestion-types";
