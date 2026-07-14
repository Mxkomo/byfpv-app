import "server-only";

export {
  classifyFpvProduct,
  collectProductClassificationTextFields,
  FPV_PRODUCT_CLASSIFIER_VERSION,
  getFpvProductCategories,
  isFpvProductCategory,
  normalizeProductClassificationText,
  type FpvProductCategory,
  type ProductClassificationConfidence,
  type ProductClassificationInput,
  type ProductClassificationReason,
  type ProductClassificationResult,
} from "./fpv-product-classifier";
export { createInMemoryProductClassificationRepository } from "./in-memory-product-classification-repository";
export {
  ProductClassificationError,
  toSafeClassificationRepositoryError,
} from "./product-classification-errors";
export { runProductClassificationBatch } from "./product-classification";
export { createPostgresProductClassificationRepository } from "./postgres-product-classification-repository";
export type {
  ProductClassificationBatchSummary,
  ProductClassificationRepository,
  ProviderProductForClassification,
} from "./product-classification-types";
