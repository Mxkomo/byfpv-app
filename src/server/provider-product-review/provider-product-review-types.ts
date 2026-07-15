import type {
  ProviderName,
  ProviderProductReviewStatus,
} from "../product-ingestion/product-ingestion-types";
import type { BuilderComponentRouteSlug } from "../../features/builder/builder-component-routes";
import type { ProviderProductReviewPrice } from "./provider-product-review-price";

export const PROVIDER_PRODUCT_REVIEW_STATUSES = [
  "pending",
  "approved",
  "rejected",
] as const satisfies readonly ProviderProductReviewStatus[];

export type ReviewStatus = ProviderProductReviewStatus;

export type ProviderProductReviewClassification = {
  category: string | null;
  confidence: string | null;
  score: number | null;
  version: string | null;
};

export type ProviderProductReviewSpecExtraction = {
  id: string;
  category: string;
  extractorVersion: string;
  specs: unknown;
  extractedAt: Date;
} | null;

export type ProviderProductReviewQueueItem = {
  id: string;
  provider: ProviderName;
  externalProductId: string;
  title: string | null;
  reviewStatus: ReviewStatus;
  reviewedCategory: BuilderComponentRouteSlug | null;
  price: ProviderProductReviewPrice | null;
  supplierUrl: string | null;
  imageUrls: string[];
  classification: ProviderProductReviewClassification;
  specExtraction: ProviderProductReviewSpecExtraction;
  createdAt: Date;
  updatedAt: Date;
};

export type ProviderProductReviewEvent = {
  id: string;
  providerProductId: string;
  previousStatus: ReviewStatus;
  nextStatus: ReviewStatus;
  previousReviewedCategory: BuilderComponentRouteSlug | null;
  nextReviewedCategory: BuilderComponentRouteSlug | null;
  note: string | null;
  classificationCategory: string | null;
  classificationVersion: string | null;
  specExtractionId: string | null;
  specExtractorVersion: string | null;
  createdAt: Date;
};

export type ProviderProductReviewProduct = ProviderProductReviewQueueItem & {
  history: ProviderProductReviewEvent[];
};

export type ProviderProductReviewResult = {
  providerProductId: string;
  previousStatus: ReviewStatus;
  currentStatus: ReviewStatus;
  changed: boolean;
  eventId: string | null;
};

export type ProviderProductReviewedCategoryChange =
  | {
      mode: "replace";
      value: BuilderComponentRouteSlug;
    }
  | {
      mode: "preserve";
    };

export type ProviderProductReviewRepository = {
  getReviewQueue(input: {
    status: ReviewStatus | null;
    limit: number;
    specExtractorVersion: string;
  }): Promise<ProviderProductReviewQueueItem[]>;
  getReviewProduct(input: {
    providerProductId: string;
    specExtractorVersion: string;
  }): Promise<ProviderProductReviewProduct | null>;
  changeReviewStatus(input: {
    providerProductId: string;
    nextStatus: ReviewStatus;
    reviewedCategoryChange: ProviderProductReviewedCategoryChange;
    note: string | null;
    changedAt: Date;
    specExtractorVersion: string;
  }): Promise<ProviderProductReviewResult>;
  getReviewHistory(input: {
    providerProductId: string;
  }): Promise<ProviderProductReviewEvent[]>;
};
