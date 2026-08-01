import type { MarketCurrencyCode } from "../../lib/market/market-currency";
import type { MarketCountryCode } from "../../lib/market/market-context";
import type { ProviderMarketOfferAvailabilityStatus } from "../provider-market-offers/provider-market-offer-types";

export type PublicComponentBundleMarketOffer = Readonly<{
  scope: "listing" | "variant" | "catalog-item";
  provider: string;
  externalProductId: string;
  market: MarketCountryCode;
  currency: MarketCurrencyCode;
  price: {
    amount: string;
    currency: MarketCurrencyCode;
  } | null;
  availabilityStatus: ProviderMarketOfferAvailabilityStatus;
  productUrl: string | null;
  affiliateUrl: string | null;
  offerUrl: string | null;
  currentObservedAt: Date;
}>;

export type PublicComponentBundleMarketOffersResult = Readonly<{
  publicBundleId: string;
  catalogStatus: "active" | "withdrawn";
  market: MarketCountryCode;
  currency: MarketCurrencyCode;
  offers: readonly PublicComponentBundleMarketOffer[];
}>;

export type PublicComponentBundleMarketOfferRow = Readonly<{
  bundle_id: unknown;
  catalog_status: unknown;
  provider: unknown;
  external_product_id: unknown;
  offer_scope: unknown;
  provider_variant_id: unknown;
  country_code: unknown;
  availability_status: unknown;
  price_amount: unknown;
  price_currency: unknown;
  product_url: unknown;
  affiliate_url: unknown;
  current_observed_at: unknown;
}>;

export type PublicComponentBundleMarketOffersRepository = Readonly<{
  load(input: {
    publicBundleId: string;
    market: MarketCountryCode;
  }): Promise<readonly PublicComponentBundleMarketOfferRow[]>;
}>;
