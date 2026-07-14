import "server-only";

export {
  createAliExpressClient,
  type GenerateAliExpressAffiliateLinksInput,
  type GetAliExpressProductDetailInput,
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
export type {
  AliExpressAffiliateLink,
  AliExpressMoney,
  AliExpressProductDetail,
  AliExpressProductRecord,
  AliExpressProductSummary,
} from "./aliexpress-schemas";
