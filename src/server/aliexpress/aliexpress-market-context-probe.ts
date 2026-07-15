import type { MarketCountryCode } from "../../lib/market/market-context";
import type { MarketCurrencyCode } from "../../lib/market/market-currency";
import type {
  AliExpressProductDetail,
  AliExpressProductSummary,
} from "./aliexpress-schemas";
import { isReturnedCurrencyMatchingRequestedCurrency } from "./aliexpress-market-context";
import { AliExpressError } from "./aliexpress-errors";

export const ALIEXPRESS_MARKET_CONTEXT_PROBE_USES_DATABASE = false;
export const ALIEXPRESS_MARKET_CONTEXT_PROBE_DEFAULT_MARKETS = [
  "FR",
  "DE",
  "PL",
] as const satisfies readonly MarketCountryCode[];

export type AliExpressMarketContextProbeErrorCategory =
  | "aliexpress-error"
  | "unknown-error";

export type AliExpressMarketContextProbeMarketSummary = {
  market: MarketCountryCode;
  requestedCurrency: MarketCurrencyCode;
  requestSucceeded: boolean;
  productCount: number;
  firstProductExternalId: string | null;
  firstProductPriceAmount: string | null;
  firstProductPriceCurrency: string | null;
  currencyMatchesRequest: boolean | null;
  firstProductUrlPresent: boolean;
  errorCategory: AliExpressMarketContextProbeErrorCategory | null;
};

export type AliExpressMarketContextSameProductMarketSummary = {
  market: MarketCountryCode;
  requestedCurrency: MarketCurrencyCode;
  requestSucceeded: boolean;
  returnedExternalId: string | null;
  productIdMatchesRequest: boolean | null;
  priceAmount: string | null;
  priceCurrency: string | null;
  currencyMatchesRequest: boolean | null;
  errorCategory: AliExpressMarketContextProbeErrorCategory | null;
};

export type AliExpressMarketContextSameProductSummary = {
  productId: string;
  markets: AliExpressMarketContextSameProductMarketSummary[];
};

export function isAliExpressMarketContextProbeEnabled(
  environment: Record<string, string | undefined>,
) {
  return environment.ALIEXPRESS_MARKET_CONTEXT_PROBE === "1";
}

export function createAliExpressMarketContextProbeMarketSummary({
  market,
  requestedCurrency,
  products,
}: {
  market: MarketCountryCode;
  requestedCurrency: MarketCurrencyCode;
  products: AliExpressProductSummary[];
}): AliExpressMarketContextProbeMarketSummary {
  const firstProduct = products[0] ?? null;

  return {
    market,
    requestedCurrency,
    requestSucceeded: true,
    productCount: products.length,
    firstProductExternalId: firstProduct?.externalId ?? null,
    firstProductPriceAmount: firstProduct?.price?.amount ?? null,
    firstProductPriceCurrency: firstProduct?.price?.currency ?? null,
    currencyMatchesRequest: isReturnedCurrencyMatchingRequestedCurrency({
      requestedCurrency,
      returnedCurrency: firstProduct?.price?.currency ?? null,
    }),
    firstProductUrlPresent: Boolean(firstProduct?.productUrl),
    errorCategory: null,
  };
}

export function createFailedAliExpressMarketContextProbeMarketSummary({
  market,
  requestedCurrency,
  error,
}: {
  market: MarketCountryCode;
  requestedCurrency: MarketCurrencyCode;
  error: unknown;
}): AliExpressMarketContextProbeMarketSummary {
  return {
    market,
    requestedCurrency,
    requestSucceeded: false,
    productCount: 0,
    firstProductExternalId: null,
    firstProductPriceAmount: null,
    firstProductPriceCurrency: null,
    currencyMatchesRequest: null,
    firstProductUrlPresent: false,
    errorCategory: error instanceof AliExpressError
      ? "aliexpress-error"
      : "unknown-error",
  };
}

export function createAliExpressMarketContextSameProductMarketSummary({
  market,
  requestedCurrency,
  requestedProductId,
  detail,
}: {
  market: MarketCountryCode;
  requestedCurrency: MarketCurrencyCode;
  requestedProductId: string;
  detail: AliExpressProductDetail;
}): AliExpressMarketContextSameProductMarketSummary {
  return {
    market,
    requestedCurrency,
    requestSucceeded: true,
    returnedExternalId: detail.externalId,
    productIdMatchesRequest: detail.externalId === requestedProductId,
    priceAmount: detail.price?.amount ?? null,
    priceCurrency: detail.price?.currency ?? null,
    currencyMatchesRequest: isReturnedCurrencyMatchingRequestedCurrency({
      requestedCurrency,
      returnedCurrency: detail.price?.currency ?? null,
    }),
    errorCategory: null,
  };
}

export function createFailedAliExpressMarketContextSameProductMarketSummary({
  market,
  requestedCurrency,
  error,
}: {
  market: MarketCountryCode;
  requestedCurrency: MarketCurrencyCode;
  error: unknown;
}): AliExpressMarketContextSameProductMarketSummary {
  return {
    market,
    requestedCurrency,
    requestSucceeded: false,
    returnedExternalId: null,
    productIdMatchesRequest: null,
    priceAmount: null,
    priceCurrency: null,
    currencyMatchesRequest: null,
    errorCategory: error instanceof AliExpressError
      ? "aliexpress-error"
      : "unknown-error",
  };
}

export function assertAliExpressMarketContextProbeHasCriticalSuccess({
  search,
  sameProductComparison,
}: {
  search: AliExpressMarketContextProbeMarketSummary[];
  sameProductComparison: AliExpressMarketContextSameProductSummary | null;
}) {
  const frSearch = search.find((summary) => summary.market === "FR");

  if (!frSearch?.requestSucceeded) {
    throw new Error("AliExpress market context probe failed: FR search failed.");
  }

  if (!frSearch.firstProductExternalId) {
    throw new Error(
      "AliExpress market context probe failed: FR search returned no product id.",
    );
  }

  if (!sameProductComparison) {
    throw new Error(
      "AliExpress market context probe failed: same-product comparison did not run.",
    );
  }

  if (sameProductComparison.productId !== frSearch.firstProductExternalId) {
    throw new Error(
      "AliExpress market context probe failed: same-product id differs from FR search id.",
    );
  }

  const frDetail = sameProductComparison.markets.find(
    (summary) => summary.market === "FR",
  );

  if (!frDetail?.requestSucceeded) {
    throw new Error(
      "AliExpress market context probe failed: FR same-product detail failed.",
    );
  }

  if (frDetail.productIdMatchesRequest !== true) {
    throw new Error(
      "AliExpress market context probe failed: FR same-product detail returned another product.",
    );
  }

  if (
    sameProductComparison.markets.some(
      (summary) =>
        summary.requestSucceeded && summary.productIdMatchesRequest !== true,
    )
  ) {
    throw new Error(
      "AliExpress market context probe failed: same-product detail returned another product.",
    );
  }
}
