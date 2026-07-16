import "server-only";

import {
  isPublicComponentMarketOffersUiFeatureEnabled,
} from "./public-component-market-offers-ui-feature";

export function isPublicComponentMarketOffersUiEnabled(
  environment: Record<string, string | undefined> = process.env,
) {
  return isPublicComponentMarketOffersUiFeatureEnabled(environment);
}
