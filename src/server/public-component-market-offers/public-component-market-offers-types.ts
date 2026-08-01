import type {
  MarketCountryCode,
} from "../../lib/market/market-context";
import type {
  MarketCurrencyCode,
} from "../../lib/market/market-currency";
import type {
  ProviderMarketOfferAvailabilityStatus,
  ProviderMarketOfferScope,
} from "../provider-market-offers/provider-market-offer-types";

export type LoadPublicComponentMarketOffersInput = {
  publicComponentId: string;
  market: MarketCountryCode;
};

export type PublicComponentMarketOfferPrice = {
  amount: string;
  currency: MarketCurrencyCode;
};

export type PublicComponentMarketOffer = {
  scope: ProviderMarketOfferScope;
  providerProductId: string;
  provider: string;
  externalProductId: string;
  market: MarketCountryCode;
  currency: MarketCurrencyCode;
  price: PublicComponentMarketOfferPrice | null;
  availabilityStatus: ProviderMarketOfferAvailabilityStatus;
  productUrl: string | null;
  affiliateUrl: string | null;
  offerUrl: string | null;
  currentObservedAt: Date;
};

export type PublicComponentMarketOffersResult = {
  publicComponentId: string;
  market: MarketCountryCode;
  currency: MarketCurrencyCode;
  linkedPublishedProviderProductCount: number;
  offers: PublicComponentMarketOffer[];
};

export type PublicComponentMarketOfferPublishedProviderProductSource = {
  providerProductId: string;
  provider: string;
  externalProductId: string;
};

export type PublicComponentMarketOfferCurrentOfferSource = {
  scope: ProviderMarketOfferScope;
  providerVariantId: string | null;
  providerProductId: string;
  countryCode: string;
  availabilityStatus: string;
  priceAmount: string | null;
  priceCurrency: string | null;
  productUrl: string | null;
  affiliateUrl: string | null;
  currentObservedAt: Date;
};

export type PublicComponentMarketOffersSource = {
  publicComponentExists: boolean;
  publishedProviderProducts: readonly PublicComponentMarketOfferPublishedProviderProductSource[];
  currentOffers: readonly PublicComponentMarketOfferCurrentOfferSource[];
};

export type PublicComponentMarketOffersRepository = {
  loadPublicComponentMarketOffersSource(input: {
    publicComponentId: string;
    market: MarketCountryCode;
  }): Promise<PublicComponentMarketOffersSource>;
};
