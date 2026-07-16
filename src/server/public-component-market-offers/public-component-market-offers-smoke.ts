export const PUBLIC_COMPONENT_MARKET_OFFERS_SMOKE_USES_REMOTE_DB = false;

export function isPublicComponentMarketOffersSmokeEnabled(environment: Record<
  string,
  string | undefined
> & {
  PUBLIC_COMPONENT_MARKET_OFFERS_SMOKE_ALLOW_DB_READ?: string;
}) {
  return environment.PUBLIC_COMPONENT_MARKET_OFFERS_SMOKE_ALLOW_DB_READ === "1";
}
