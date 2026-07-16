export function isPublicComponentMarketOffersUiFeatureEnabled(
  environment: Record<string, string | undefined>,
) {
  return environment.PUBLIC_COMPONENT_MARKET_OFFERS_UI_ENABLED === "1";
}
