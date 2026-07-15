import { describe, it } from "vitest";
import { getMarketCurrencyCode } from "../src/lib/market/market-currency";
import { createAliExpressClient } from "../src/server/aliexpress/aliexpress-client";
import { loadAliExpressConfig } from "../src/server/aliexpress/aliexpress-config";
import {
  ALIEXPRESS_MARKET_CONTEXT_PROBE_DEFAULT_MARKETS,
  assertAliExpressMarketContextProbeHasCriticalSuccess,
  createAliExpressMarketContextSameProductMarketSummary,
  createAliExpressMarketContextProbeMarketSummary,
  createFailedAliExpressMarketContextSameProductMarketSummary,
  createFailedAliExpressMarketContextProbeMarketSummary,
  isAliExpressMarketContextProbeEnabled,
} from "../src/server/aliexpress/aliexpress-market-context-probe";

describe("AliExpress market context probe", () => {
  it("runs only when explicitly enabled", async () => {
    if (!isAliExpressMarketContextProbeEnabled(process.env)) {
      console.info(
        "AliExpress market context probe skipped: set ALIEXPRESS_MARKET_CONTEXT_PROBE=1.",
      );
      return;
    }

    const config = loadAliExpressConfig(process.env);
    const client = createAliExpressClient({ config });
    const searchSummaries = [];
    let sameProductId: string | null = null;

    for (const market of ALIEXPRESS_MARKET_CONTEXT_PROBE_DEFAULT_MARKETS) {
      try {
        const scoped = await client.searchProductsForMarket({
          keywords: "fpv motor",
          page: 1,
          pageSize: 3,
          marketContext: {
            countryCode: market,
          },
        });

        if (market === "FR") {
          sameProductId = scoped.result[0]?.externalId ?? null;
        }

        searchSummaries.push(
          createAliExpressMarketContextProbeMarketSummary({
            market: scoped.requestedMarket,
            requestedCurrency:
              scoped.requestedCurrency ?? getMarketCurrencyCode(market),
            products: scoped.result,
          }),
        );
      } catch (error) {
        searchSummaries.push(
          createFailedAliExpressMarketContextProbeMarketSummary({
            market,
            requestedCurrency: getMarketCurrencyCode(market),
            error,
          }),
        );
      }
    }

    const sameProductMarkets = [];

    if (sameProductId) {
      for (const market of ALIEXPRESS_MARKET_CONTEXT_PROBE_DEFAULT_MARKETS) {
        try {
          const scoped = await client.getProductDetailForMarket({
            productId: sameProductId,
            marketContext: {
              countryCode: market,
            },
          });

          sameProductMarkets.push(
            createAliExpressMarketContextSameProductMarketSummary({
              market: scoped.requestedMarket,
              requestedCurrency:
                scoped.requestedCurrency ?? getMarketCurrencyCode(market),
              requestedProductId: sameProductId,
              detail: scoped.result,
            }),
          );
        } catch (error) {
          sameProductMarkets.push(
            createFailedAliExpressMarketContextSameProductMarketSummary({
              market,
              requestedCurrency: getMarketCurrencyCode(market),
              error,
            }),
          );
        }
      }
    }

    const sameProductComparison = sameProductId
      ? {
          productId: sameProductId,
          markets: sameProductMarkets,
        }
      : null;

    console.info(
      JSON.stringify(
        {
          search: searchSummaries,
          sameProductComparison,
        },
        null,
        2,
      ),
    );

    assertAliExpressMarketContextProbeHasCriticalSuccess({
      search: searchSummaries,
      sameProductComparison,
    });
  });
});
