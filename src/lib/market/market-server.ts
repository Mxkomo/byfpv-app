import "server-only";

import {
  DEFAULT_MARKET_COUNTRY_CODE,
  type MarketCountryCode,
} from "./market-context";

// Market selection is hidden from the UI — France is the only market for
// now. The cookie, the changeMarketAction flow, and SUPPORTED_MARKETS stay
// in place (still used by the internal /review tooling) but no longer feed
// into this function.
export async function getActiveMarketCountryCode(): Promise<MarketCountryCode> {
  return DEFAULT_MARKET_COUNTRY_CODE;
}
