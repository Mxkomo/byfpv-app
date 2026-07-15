import "server-only";

export {
  createAliExpressClient,
  type GenerateAliExpressAffiliateLinksForMarketInput,
  type GenerateAliExpressAffiliateLinksInput,
  type GetAliExpressProductDetailForMarketInput,
  type GetAliExpressProductDetailInput,
  type SearchAliExpressProductsForMarketInput,
  type SearchAliExpressProductsInput,
} from "./aliexpress-client";
export {
  getAliExpressConfigDiagnostic,
  loadAliExpressConfig,
  type AliExpressConfig,
} from "./aliexpress-config";
export { loadAliExpressConfigFromProcessEnv } from "./aliexpress-config.server";
export { AliExpressError, type AliExpressSafeErrorDetails } from "./aliexpress-errors";
export { ALIEXPRESS_OPERATIONS } from "./aliexpress-operations";
export {
  ALIEXPRESS_MARKET_CONTEXT_SUPPORTED_COUNTRIES,
  createAliExpressMarketRequestParameters,
  createMarketScopedAliExpressResult,
  parseAliExpressMarketRequestContext,
  type AliExpressMarketRequestContext,
  type MarketScopedAliExpressResult,
} from "./aliexpress-market-context";
export type {
  AliExpressAffiliateLink,
  AliExpressMoney,
  AliExpressProductDetail,
  AliExpressProductRecord,
  AliExpressProductSummary,
} from "./aliexpress-schemas";
