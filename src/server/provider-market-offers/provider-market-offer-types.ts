import type { MarketCountryCode } from "../../lib/market/market-context";

export const PROVIDER_MARKET_OFFER_AVAILABILITY_STATUSES = [
  "unknown",
  "available",
  "unavailable",
] as const;

export type ProviderMarketOfferAvailabilityStatus =
  (typeof PROVIDER_MARKET_OFFER_AVAILABILITY_STATUSES)[number];

export type ProviderMarketOfferPrice = {
  amount: string;
  currency: string;
};

export type ProviderMarketOffer = {
  id: string;
  providerProductId: string;
  countryCode: MarketCountryCode;
  availabilityStatus: ProviderMarketOfferAvailabilityStatus;
  price: ProviderMarketOfferPrice | null;
  productUrl: string | null;
  affiliateUrl: string | null;
  sourceSnapshotId: string | null;
  contentHash: string;
  currentObservedAt: Date;
  firstSeenAt: Date;
  lastSeenAt: Date;
  createdAt: Date;
  updatedAt: Date;
};

export type ProviderMarketOfferObservation = {
  id: string;
  marketOfferId: string;
  availabilityStatus: ProviderMarketOfferAvailabilityStatus;
  price: ProviderMarketOfferPrice | null;
  productUrl: string | null;
  affiliateUrl: string | null;
  sourceSnapshotId: string | null;
  contentHash: string;
  observedAt: Date;
  createdAt: Date;
};

export type RecordProviderMarketOfferObservationInput = {
  providerProductId: string;
  countryCode: MarketCountryCode;
  availabilityStatus: ProviderMarketOfferAvailabilityStatus;
  price: ProviderMarketOfferPrice | null;
  productUrl: string | null;
  affiliateUrl: string | null;
  sourceSnapshotId: string | null;
  observedAt: Date;
};

export type NormalizedProviderMarketOfferObservationInput =
  RecordProviderMarketOfferObservationInput & {
    contentHash: string;
  };

export type ProviderMarketOfferObservationResult = {
  offer: ProviderMarketOffer;
  created: boolean;
  changed: boolean;
  observationId: string | null;
};

export type ProviderMarketOfferRepository = {
  getCurrentProviderMarketOffer(input: {
    providerProductId: string;
    countryCode: MarketCountryCode;
  }): Promise<ProviderMarketOffer | null>;
  listCurrentProviderMarketOffersForProduct(input: {
    providerProductId: string;
  }): Promise<ProviderMarketOffer[]>;
  getProviderMarketOfferHistory(input: {
    marketOfferId: string;
  }): Promise<ProviderMarketOfferObservation[]>;
  recordProviderMarketOfferObservation(
    input: NormalizedProviderMarketOfferObservationInput,
  ): Promise<ProviderMarketOfferObservationResult>;
};
