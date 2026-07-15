import type { MarketCountryCode } from "../../lib/market/market-context";
import type {
  AliExpressAffiliateLink,
  AliExpressProductDetail,
} from "../aliexpress/aliexpress-schemas";
import type {
  MarketScopedAliExpressResult,
} from "../aliexpress/aliexpress-market-context";

export type ProviderMarketOfferRefreshCandidate = {
  providerProductId: string;
  externalProductId: string;
};

export type ListProviderMarketOfferRefreshCandidatesInput = {
  limit: number;
  approvedOnly: boolean;
};

export type AliExpressMarketOfferIngestionRepository = {
  listProviderMarketOfferRefreshCandidates(
    input: ListProviderMarketOfferRefreshCandidatesInput,
  ): Promise<ProviderMarketOfferRefreshCandidate[]>;
};

export type AliExpressMarketOfferIngestionClient = {
  getProductDetailForMarket(input: {
    productId: string;
    marketContext: {
      countryCode: MarketCountryCode;
    };
  }): Promise<MarketScopedAliExpressResult<AliExpressProductDetail>>;
  generateAffiliateLinksForMarket(input: {
    sourceUrls: string[];
    marketContext: {
      countryCode: MarketCountryCode;
    };
  }): Promise<MarketScopedAliExpressResult<AliExpressAffiliateLink[]>>;
};

export type RunAliExpressMarketOfferIngestionInput = {
  markets: readonly unknown[];
  providerProductLimit: number;
  approvedOnly?: boolean;
};

export type NormalizedRunAliExpressMarketOfferIngestionInput = {
  markets: readonly MarketCountryCode[];
  providerProductLimit: number;
  approvedOnly: boolean;
};

export type AliExpressMarketOfferIngestionSummary = {
  candidateCount: number;
  marketCount: number;
  attemptedDetailCount: number;
  detailSuccessCount: number;
  detailFailureCount: number;
  productIdMismatchCount: number;
  missingPriceCount: number;
  currencyMismatchCount: number;
  eligibleOfferCount: number;
  affiliateLinkRequestedCount: number;
  affiliateLinkResolvedCount: number;
  affiliateLinkFailureCount: number;
  recordedObservationCount: number;
  createdOfferCount: number;
  changedOfferCount: number;
  unchangedOfferCount: number;
  persistenceFailureCount: number;
};
