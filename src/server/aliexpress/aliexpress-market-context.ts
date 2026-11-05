import {
  getMarketCurrencyCode,
  type MarketCurrencyCode,
} from "../../lib/market/market-currency";
import {
  parseMarketCountryCode,
  SUPPORTED_MARKETS,
  type MarketCountryCode,
} from "../../lib/market/market-context";
import {
  ALIEXPRESS_OPERATIONS,
  type AliExpressOperation,
} from "./aliexpress-operations";
import type { AliExpressBusinessParameters } from "./aliexpress-request";

export type AliExpressMarketRequestContext = {
  countryCode: MarketCountryCode;
};

export type MarketScopedAliExpressResult<T> = {
  requestedMarket: MarketCountryCode;
  requestedCurrency: MarketCurrencyCode | null;
  result: T;
};

export const ALIEXPRESS_MARKET_CONTEXT_SUPPORTED_COUNTRIES =
  SUPPORTED_MARKETS.map((market) => market.countryCode);

export function parseAliExpressMarketRequestContext(
  value: unknown,
): AliExpressMarketRequestContext | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }

  const countryCode = parseMarketCountryCode(
    (value as { countryCode?: unknown }).countryCode,
  );

  return countryCode ? { countryCode } : null;
}

export function getAliExpressMarketRequestedCurrency(
  context: AliExpressMarketRequestContext,
): MarketCurrencyCode {
  return getMarketCurrencyCode(context.countryCode);
}

export function createAliExpressMarketRequestParameters({
  operation,
  context,
}: {
  operation: AliExpressOperation;
  context: AliExpressMarketRequestContext;
}): AliExpressBusinessParameters {
  switch (operation) {
    case ALIEXPRESS_OPERATIONS.searchProducts:
    case ALIEXPRESS_OPERATIONS.searchHotProducts:
    // Both mandatory for the SKU API ("country" is refused there).
    case ALIEXPRESS_OPERATIONS.getProductSkus:
      return {
        ship_to_country: context.countryCode,
        target_currency: getAliExpressMarketRequestedCurrency(context),
      };
    case ALIEXPRESS_OPERATIONS.generateAffiliateLinks:
      return {
        ship_to_country: context.countryCode,
      };
    case ALIEXPRESS_OPERATIONS.getProductDetail:
      return {
        country: context.countryCode,
        target_currency: getAliExpressMarketRequestedCurrency(context),
      };
  }
}

export function createMarketScopedAliExpressResult<T>({
  requestedMarket,
  requestedCurrency,
  result,
}: {
  requestedMarket: MarketCountryCode;
  requestedCurrency: MarketCurrencyCode | null;
  result: T;
}): MarketScopedAliExpressResult<T> {
  return {
    requestedMarket,
    requestedCurrency,
    result,
  };
}

export function isReturnedCurrencyMatchingRequestedCurrency({
  requestedCurrency,
  returnedCurrency,
}: {
  requestedCurrency: MarketCurrencyCode | null;
  returnedCurrency: string | null;
}): boolean | null {
  if (!requestedCurrency || !returnedCurrency) {
    return null;
  }

  return returnedCurrency.toUpperCase() === requestedCurrency;
}
