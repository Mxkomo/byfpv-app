import type {
  ProviderName,
  ProviderProductReviewStatus,
} from "../product-ingestion/product-ingestion-types";
import type { SupportedProductSpecCategory } from "../product-spec-extraction/product-spec-types";
import type { MarketCountryCode } from "../../lib/market/market-context";
import type {
  ProviderMarketOfferAvailabilityStatus,
  ProviderMarketOfferScope,
} from "../provider-market-offers/provider-market-offer-types";
import type { ProviderProductReviewPrice } from "./provider-product-review-price";
import type {
  MotorVariantCandidate,
  ProviderProductVariantResolutionStatus,
} from "../provider-product-variants/provider-product-variant-types";

export const PROVIDER_PRODUCT_REVIEW_STATUSES = [
  "pending",
  "approved",
  "rejected",
] as const satisfies readonly ProviderProductReviewStatus[];

export type ReviewStatus = ProviderProductReviewStatus;
export type ProviderProductReviewCategory = SupportedProductSpecCategory;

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
  extractionOrigin?: "automatic" | "structured-source";
  specs: unknown;
  extractedAt: Date;
} | null;

export type ProviderReviewMarketOfferView = {
  scope: ProviderMarketOfferScope;
  countryCode: MarketCountryCode;
  availabilityStatus: ProviderMarketOfferAvailabilityStatus;
  price: ProviderProductReviewPrice | null;
  productUrl: string | null;
  affiliateUrl: string | null;
  observedAt: Date;
} | null;

export type ProviderProductReviewQueueItem = {
  id: string;
  provider: ProviderName;
  externalProductId: string;
  title: string | null;
  reviewStatus: ReviewStatus;
  reviewedCategory: ProviderProductReviewCategory | null;
  price: ProviderProductReviewPrice | null;
  marketOffer: ProviderReviewMarketOfferView;
  supplierUrl: string | null;
  imageUrls: string[];
  classification: ProviderProductReviewClassification;
  specExtraction: ProviderProductReviewSpecExtraction;
  automaticSpecExtraction?: ProviderProductReviewSpecExtraction;
  sourceSnapshotId?: string | null;
  structuredSpecSource?: {
    category: ProviderProductReviewCategory;
    revision: number;
    currentExtractionId?: string;
    sourceSnapshotId?: string | null;
    frameConfigurationResolutionEventId?: string | null;
    updatedAt: Date;
  } | null;
  variantResolution?: {
    status: ProviderProductVariantResolutionStatus;
    candidates: readonly MotorVariantCandidate[];
    resolvedVariantId: string | null;
    resolvedCandidate: MotorVariantCandidate | null;
  } | null;
  publication?: {
    status: "unpublished" | "published" | "withdrawn";
    targetType: "component" | "bundle" | null;
    targetId: string | null;
  } | null;
  createdAt: Date;
  updatedAt: Date;
};

export type ProviderProductReviewEvent = {
  id: string;
  providerProductId: string;
  previousStatus: ReviewStatus;
  nextStatus: ReviewStatus;
  previousReviewedCategory: ProviderProductReviewCategory | null;
  nextReviewedCategory: ProviderProductReviewCategory | null;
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
      value: ProviderProductReviewCategory;
    }
  | {
      mode: "preserve";
    };

export type ProviderProductReviewRepository = {
  getReviewQueue(input: {
    status: ReviewStatus | null;
    limit: number;
    specExtractorVersion: string;
    marketCountryCode: MarketCountryCode;
  }): Promise<ProviderProductReviewQueueItem[]>;
  getReviewProduct(input: {
    providerProductId: string;
    specExtractorVersion: string;
    marketCountryCode: MarketCountryCode;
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
