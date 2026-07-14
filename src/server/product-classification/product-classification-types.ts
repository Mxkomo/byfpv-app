import type {
  ProductClassificationResult,
} from "./fpv-product-classifier";
import type {
  ProviderName,
  ProviderProductReviewStatus,
} from "../product-ingestion/product-ingestion-types";

export type ProviderProductForClassification = {
  id: string;
  provider: ProviderName;
  externalProductId: string;
  title: string | null;
  rawPayload: Record<string, unknown>;
  reviewStatus: ProviderProductReviewStatus;
  classificationVersion: string | null;
};

export type ProductClassificationRepository = {
  getUnclassifiedProducts(input: {
    limit: number;
    classifierVersion: string;
  }): Promise<ProviderProductForClassification[]>;
  saveClassification(input: {
    productId: string;
    result: ProductClassificationResult;
    classifiedAt: Date;
    classifierVersion: string;
  }): Promise<void>;
};

export type ProductClassificationBatchSummary = {
  processedCount: number;
  classifiedCount: number;
  unknownCount: number;
  highConfidenceCount: number;
  mediumConfidenceCount: number;
  lowConfidenceCount: number;
};
