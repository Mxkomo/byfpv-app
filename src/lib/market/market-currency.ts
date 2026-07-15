import {
  SUPPORTED_MARKETS,
  type MarketCountryCode,
} from "./market-context";

export const MARKET_TARGET_CURRENCIES = {
  FR: "EUR",
  BE: "EUR",
  DE: "EUR",
  ES: "EUR",
  IT: "EUR",
  NL: "EUR",
  PT: "EUR",
  PL: "PLN",
} as const satisfies Record<MarketCountryCode, string>;

export type MarketCurrencyCode =
  (typeof MARKET_TARGET_CURRENCIES)[MarketCountryCode];

export function getMarketCurrencyCode(
  countryCode: MarketCountryCode,
): MarketCurrencyCode {
  return MARKET_TARGET_CURRENCIES[countryCode];
}

export function assertEverySupportedMarketHasCurrency() {
  return SUPPORTED_MARKETS.every(
    (market) => MARKET_TARGET_CURRENCIES[market.countryCode],
  );
}
