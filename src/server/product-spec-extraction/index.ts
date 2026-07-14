import "server-only";

export {
  collectProductSpecTextFields,
  countExtractedSpecs,
  extractProductSpecs,
  FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
  isSupportedProductSpecCategory,
  normalizeProductSpecText,
} from "./product-spec-extractor";
export { createInMemoryProductSpecExtractionRepository } from "./in-memory-product-spec-repository";
export {
  ProductSpecExtractionError,
  toSafeSpecExtractionRepositoryError,
} from "./product-spec-extraction-errors";
export { runProductSpecExtractionBatch } from "./product-spec-extraction";
export { createPostgresProductSpecExtractionRepository } from "./postgres-product-spec-repository";
export type {
  BatterySpecs,
  EscSpecs,
  ExtractedSpecConfidence,
  ExtractedSpecValue,
  FlightControllerSpecs,
  FrameSpecs,
  MotorSpecs,
  MountingPatternMm,
  ProductSpecExtractionBatchSummary,
  ProductSpecExtractionInput,
  ProductSpecExtractionRepository,
  ProductSpecExtractionResult,
  PropellerSpecs,
  ProviderProductForSpecExtraction,
  SupportedProductSpecCategory,
} from "./product-spec-types";
