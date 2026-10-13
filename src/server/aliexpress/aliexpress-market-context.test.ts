import { describe, expect, it } from "vitest";
import queryFixture from "./fixtures/affiliate-product-query.success.json";
import detailFixture from "./fixtures/affiliate-product-detail.success.json";
import { SUPPORTED_MARKETS } from "../../lib/market/market-context";
import {
  createAliExpressClient,
  type AliExpressTransport,
} from "./aliexpress-client";
import type { AliExpressConfig } from "./aliexpress-config";
import {
  ALIEXPRESS_MARKET_CONTEXT_SUPPORTED_COUNTRIES,
  createAliExpressMarketRequestParameters,
  createMarketScopedAliExpressResult,
  parseAliExpressMarketRequestContext,
} from "./aliexpress-market-context";
import {
  ALIEXPRESS_MARKET_CONTEXT_PROBE_USES_DATABASE,
  createAliExpressMarketContextProbeMarketSummary,
  isAliExpressMarketContextProbeEnabled,
} from "./aliexpress-market-context-probe";
import { ALIEXPRESS_OPERATIONS } from "./aliexpress-operations";
import { buildAliExpressSignedRequest } from "./aliexpress-request";

const config: AliExpressConfig = {
  baseUrl: "https://api-sg.aliexpress.com",
  appKey: "app-key-1234",
  appSecret: "test-secret",
  trackingId: "tracking-private",
};

const clock = {
  now: () => 1_700_000_000_000,
};

function createCapturingTransport(response: unknown) {
  const calls: Array<{
    operation: string;
    parameters: Record<string, string>;
  }> = [];
  const transport: AliExpressTransport = {
    async request(input) {
      calls.push({
        operation: input.operation,
        parameters: input.parameters,
      });

      return response;
    },
  };

  return { transport, calls };
}

describe("AliExpress market request context", () => {
  it("accepts FR", () => {
    expect(parseAliExpressMarketRequestContext({ countryCode: "FR" })).toEqual({
      countryCode: "FR",
    });
  });

  it("accepts BE", () => {
    expect(parseAliExpressMarketRequestContext({ countryCode: "BE" })).toEqual({
      countryCode: "BE",
    });
  });

  it("accepts PL", () => {
    expect(parseAliExpressMarketRequestContext({ countryCode: "PL" })).toEqual({
      countryCode: "PL",
    });
  });

  it("rejects unsupported markets", () => {
    expect(parseAliExpressMarketRequestContext({ countryCode: "US" })).toBeNull();
  });

  it("reuses the canonical market source", () => {
    expect(ALIEXPRESS_MARKET_CONTEXT_SUPPORTED_COUNTRIES).toEqual(
      SUPPORTED_MARKETS.map((market) => market.countryCode),
    );
  });

  it("does not add an implicit AliExpress default market", async () => {
    const { transport, calls } = createCapturingTransport(queryFixture);
    const client = createAliExpressClient({ config, transport, clock });

    await client.searchProducts({ keywords: "fpv", page: 1, pageSize: 1 });

    expect(calls[0]?.parameters).not.toHaveProperty("ship_to_country");
  });
});

describe("AliExpress market request parameter mapping", () => {
  it("maps FR to the confirmed search country parameter", () => {
    expect(
      createAliExpressMarketRequestParameters({
        operation: ALIEXPRESS_OPERATIONS.searchProducts,
        context: { countryCode: "FR" },
      }),
    ).toEqual({ ship_to_country: "FR", target_currency: "EUR" });
  });

  it("maps DE to the confirmed detail country parameter", () => {
    expect(
      createAliExpressMarketRequestParameters({
        operation: ALIEXPRESS_OPERATIONS.getProductDetail,
        context: { countryCode: "DE" },
      }),
    ).toEqual({ country: "DE", target_currency: "EUR" });
  });

  it("maps PL to the confirmed link country parameter", () => {
    expect(
      createAliExpressMarketRequestParameters({
        operation: ALIEXPRESS_OPERATIONS.generateAffiliateLinks,
        context: { countryCode: "PL" },
      }),
    ).toEqual({ ship_to_country: "PL" });
  });

  it("keeps canonical uppercase values", () => {
    const context = parseAliExpressMarketRequestContext({ countryCode: "fr" });

    expect(context?.countryCode).toBe("FR");
  });

  it("does not add target currency to link generation", () => {
    const parameters = createAliExpressMarketRequestParameters({
      operation: ALIEXPRESS_OPERATIONS.generateAffiliateLinks,
      context: { countryCode: "FR" },
    });

    expect(parameters).not.toHaveProperty("target_currency");
  });

  it("does not invent a language", () => {
    const parameters = createAliExpressMarketRequestParameters({
      operation: ALIEXPRESS_OPERATIONS.searchProducts,
      context: { countryCode: "FR" },
    });

    expect(parameters).not.toHaveProperty("target_language");
  });

  it("does not add unconfirmed parameters", () => {
    const parameters = createAliExpressMarketRequestParameters({
      operation: ALIEXPRESS_OPERATIONS.searchProducts,
      context: { countryCode: "FR" },
    });

    expect(Object.keys(parameters).sort()).toEqual([
      "ship_to_country",
      "target_currency",
    ]);
  });

  it("is deterministic", () => {
    const input = {
      operation: ALIEXPRESS_OPERATIONS.searchProducts,
      context: { countryCode: "FR" as const },
    };

    expect(createAliExpressMarketRequestParameters(input)).toEqual(
      createAliExpressMarketRequestParameters(input),
    );
  });
});

describe("AliExpress market request integration", () => {
  it("passes the confirmed context to product.query", async () => {
    const { transport, calls } = createCapturingTransport(queryFixture);
    const client = createAliExpressClient({ config, transport, clock });

    await client.searchProductsForMarket({
      keywords: "fpv",
      page: 1,
      pageSize: 1,
      marketContext: { countryCode: "FR" },
    });

    expect(calls[0]?.parameters.ship_to_country).toBe("FR");
  });

  it("changes business params for different markets", async () => {
    const { transport, calls } = createCapturingTransport(queryFixture);
    const client = createAliExpressClient({ config, transport, clock });

    await client.searchProductsForMarket({
      keywords: "fpv",
      page: 1,
      pageSize: 1,
      marketContext: { countryCode: "FR" },
    });
    await client.searchProductsForMarket({
      keywords: "fpv",
      page: 1,
      pageSize: 1,
      marketContext: { countryCode: "DE" },
    });

    expect(calls.map((call) => call.parameters.ship_to_country)).toEqual([
      "FR",
      "DE",
    ]);
  });

  it("changes the signed material for different markets", () => {
    const first = buildAliExpressSignedRequest({
      config,
      operation: ALIEXPRESS_OPERATIONS.searchProducts,
      parameters: createAliExpressMarketRequestParameters({
        operation: ALIEXPRESS_OPERATIONS.searchProducts,
        context: { countryCode: "FR" },
      }),
      clock,
    });
    const second = buildAliExpressSignedRequest({
      config,
      operation: ALIEXPRESS_OPERATIONS.searchProducts,
      parameters: createAliExpressMarketRequestParameters({
        operation: ALIEXPRESS_OPERATIONS.searchProducts,
        context: { countryCode: "DE" },
      }),
      clock,
    });

    expect(first.body.get("sign")).not.toBe(second.body.get("sign"));
  });

  it("does not expose secrets in the market-scoped result", async () => {
    const { transport } = createCapturingTransport(queryFixture);
    const client = createAliExpressClient({ config, transport, clock });
    const result = await client.searchProductsForMarket({
      keywords: "fpv",
      page: 1,
      pageSize: 1,
      marketContext: { countryCode: "FR" },
    });
    const serialized = JSON.stringify(result);

    expect(serialized).not.toContain(config.appSecret);
    expect(serialized).not.toContain(config.trackingId);
    expect(serialized).not.toContain(config.appKey);
  });

  it("keeps legacy calls non-market-aware", async () => {
    const { transport, calls } = createCapturingTransport(queryFixture);
    const client = createAliExpressClient({ config, transport, clock });

    await client.searchProducts({ keywords: "fpv", page: 1, pageSize: 1 });

    expect(calls[0]?.parameters.ship_to_country).toBeUndefined();
  });

  it("preserves existing common parameters", async () => {
    const { transport, calls } = createCapturingTransport(queryFixture);
    const client = createAliExpressClient({ config, transport, clock });

    await client.searchProductsForMarket({
      keywords: "  fpv motor  ",
      page: 2,
      pageSize: 3,
      marketContext: { countryCode: "FR" },
    });

    expect(calls[0]?.parameters).toMatchObject({
      keywords: "fpv motor",
      page_no: "2",
      page_size: "3",
      ship_to_country: "FR",
      target_currency: "EUR",
    });
  });

  it("preserves the API method", async () => {
    const { transport, calls } = createCapturingTransport(queryFixture);
    const client = createAliExpressClient({ config, transport, clock });

    await client.searchProductsForMarket({
      keywords: "fpv",
      page: 1,
      pageSize: 1,
      marketContext: { countryCode: "FR" },
    });

    expect(calls[0]?.operation).toBe(ALIEXPRESS_OPERATIONS.searchProducts);
  });

  it("runs the same market search on hot products and reads its envelope", async () => {
    // Live 2026-10-12: hotproduct.query answers with product.query's envelope under its own key.
    const { aliexpress_affiliate_product_query_response: envelope } = queryFixture as Record<string, unknown>;
    const { transport, calls } = createCapturingTransport({ aliexpress_affiliate_hotproduct_query_response: envelope });
    const client = createAliExpressClient({ config, transport, clock });

    const { result } = await client.searchProductRecordsForMarket(
      { keywords: "fpv", page: 1, pageSize: 50, marketContext: { countryCode: "FR" } },
      ALIEXPRESS_OPERATIONS.searchHotProducts,
    );

    expect(calls[0]?.operation).toBe("aliexpress.affiliate.hotproduct.query");
    expect(calls[0]?.parameters).toMatchObject({ ship_to_country: "FR", target_currency: "EUR", page_size: "50" });
    expect(result.length).toBeGreaterThan(0);
    expect(result[0]?.normalized.externalId).toBeTruthy();
  });

  it("does not pass sign as a business parameter", async () => {
    const { transport, calls } = createCapturingTransport(queryFixture);
    const client = createAliExpressClient({ config, transport, clock });

    await client.searchProductsForMarket({
      keywords: "fpv",
      page: 1,
      pageSize: 1,
      marketContext: { countryCode: "FR" },
    });

    expect(calls[0]?.parameters).not.toHaveProperty("sign");
  });
});

describe("AliExpress market request provenance", () => {
  it("exposes requestedMarket explicitly", () => {
    const result = createMarketScopedAliExpressResult({
      requestedMarket: "FR",
      requestedCurrency: "EUR",
      result: [{ externalId: "1" }],
    });

    expect(result).toHaveProperty("requestedMarket", "FR");
  });

  it("keeps requestedMarket FR", async () => {
    const { transport } = createCapturingTransport(queryFixture);
    const client = createAliExpressClient({ config, transport, clock });
    const scoped = await client.searchProductsForMarket({
      keywords: "fpv",
      page: 1,
      pageSize: 1,
      marketContext: { countryCode: "FR" },
    });

    expect(scoped.requestedMarket).toBe("FR");
  });

  it("keeps requestedMarket DE", async () => {
    const { transport } = createCapturingTransport(detailFixture);
    const client = createAliExpressClient({ config, transport, clock });
    const scoped = await client.getProductDetailForMarket({
      productId: "1005000000000001",
      marketContext: { countryCode: "DE" },
    });

    expect(scoped.requestedMarket).toBe("DE");
  });

  it("does not expose raw payload in the probe view", () => {
    const summary = createAliExpressMarketContextProbeMarketSummary({
      market: "FR",
      requestedCurrency: "EUR",
      products: [
        {
          externalId: "1005000000000001",
          title: "FPV motor",
          imageUrl: null,
          productUrl: "https://example.com/item",
          price: { amount: "12.34", currency: "EUR" },
        },
      ],
    });

    expect(summary).not.toHaveProperty("rawPayload");
  });
});

describe("AliExpress market context probe diagnostics", () => {
  it("is disabled without the explicit flag", () => {
    expect(isAliExpressMarketContextProbeEnabled({})).toBe(false);
  });

  it("does not include app_secret in the summary", () => {
    const summary = createAliExpressMarketContextProbeMarketSummary({
      market: "FR",
      requestedCurrency: "EUR",
      products: [],
    });

    expect(JSON.stringify(summary)).not.toContain("app_secret");
  });

  it("does not include sign in the summary", () => {
    const summary = createAliExpressMarketContextProbeMarketSummary({
      market: "FR",
      requestedCurrency: "EUR",
      products: [],
    });

    expect(JSON.stringify(summary)).not.toContain("sign");
  });

  it("does not include tracking_id in the summary", () => {
    const summary = createAliExpressMarketContextProbeMarketSummary({
      market: "FR",
      requestedCurrency: "EUR",
      products: [],
    });

    expect(JSON.stringify(summary)).not.toContain("tracking_id");
  });

  it("contains market and product count", () => {
    const summary = createAliExpressMarketContextProbeMarketSummary({
      market: "FR",
      requestedCurrency: "EUR",
      products: [],
    });

    expect(summary).toMatchObject({ market: "FR", productCount: 0 });
  });

  it("cannot write to the database", () => {
    expect(ALIEXPRESS_MARKET_CONTEXT_PROBE_USES_DATABASE).toBe(false);
  });
});
