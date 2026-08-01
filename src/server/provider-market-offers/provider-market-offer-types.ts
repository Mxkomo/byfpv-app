import type { MarketCountryCode } from "../../lib/market/market-context";

export const PROVIDER_MARKET_OFFER_AVAILABILITY_STATUSES = [
  "unknown",
  "available",
  "unavailable",
] as const;

export type ProviderMarketOfferAvailabilityStatus =
  (typeof PROVIDER_MARKET_OFFER_AVAILABILITY_STATUSES)[number];

export const PROVIDER_MARKET_OFFER_SCOPES = ["listing", "variant"] as const;

export type ProviderMarketOfferScope =
  (typeof PROVIDER_MARKET_OFFER_SCOPES)[number];

export type ProviderMarketOfferTarget = Readonly<{
  scope: ProviderMarketOfferScope;
  providerVariantId: string | null;
}>;

export type ProviderMarketOfferPrice = {
  amount: string;
  currency: string;
};

export type ProviderMarketOffer = ProviderMarketOfferTarget & {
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

export type ProviderMarketOfferObservation = ProviderMarketOfferTarget & {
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

type ProviderMarketOfferObservationData = {
  providerProductId: string;
  countryCode: MarketCountryCode;
  availabilityStatus: ProviderMarketOfferAvailabilityStatus;
  price: ProviderMarketOfferPrice | null;
  productUrl: string | null;
  affiliateUrl: string | null;
  sourceSnapshotId: string | null;
  observedAt: Date;
};

export type RecordProviderMarketOfferObservationInput =
  ProviderMarketOfferObservationData &
    Partial<ProviderMarketOfferTarget>;

export type NormalizedProviderMarketOfferObservationInput =
  ProviderMarketOfferObservationData &
  ProviderMarketOfferTarget & {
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
  } & ProviderMarketOfferTarget): Promise<ProviderMarketOffer | null>;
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
