import { describe, expect, it } from "vitest";
import {
  assertEverySupportedMarketHasCurrency,
  getMarketCurrencyCode,
  MARKET_TARGET_CURRENCIES,
} from "../../lib/market/market-currency";
import { SUPPORTED_MARKETS } from "../../lib/market/market-context";
import {
  createAliExpressClient,
  type AliExpressTransport,
} from "./aliexpress-client";
import type { AliExpressConfig } from "./aliexpress-config";
import {
  createAliExpressMarketRequestParameters,
  isReturnedCurrencyMatchingRequestedCurrency,
} from "./aliexpress-market-context";
import {
  ALIEXPRESS_MARKET_CONTEXT_PROBE_USES_DATABASE,
  assertAliExpressMarketContextProbeHasCriticalSuccess,
  createAliExpressMarketContextProbeMarketSummary,
  createAliExpressMarketContextSameProductMarketSummary,
} from "./aliexpress-market-context-probe";
import { ALIEXPRESS_OPERATIONS } from "./aliexpress-operations";
import { buildAliExpressSignedRequest } from "./aliexpress-request";
import queryFixture from "./fixtures/affiliate-product-query.success.json";
import detailFixture from "./fixtures/affiliate-product-detail.success.json";
import linkFixture from "./fixtures/affiliate-link-generate.success.json";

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

describe("AliExpress market target currency mapping", () => {
  it("maps FR to EUR", () => {
    expect(getMarketCurrencyCode("FR")).toBe("EUR");
  });

  it("maps BE to EUR", () => {
    expect(getMarketCurrencyCode("BE")).toBe("EUR");
  });

  it("maps DE to EUR", () => {
    expect(getMarketCurrencyCode("DE")).toBe("EUR");
  });

  it("maps ES to EUR", () => {
    expect(getMarketCurrencyCode("ES")).toBe("EUR");
  });

  it("maps IT to EUR", () => {
    expect(getMarketCurrencyCode("IT")).toBe("EUR");
  });

  it("maps NL and PT to EUR", () => {
    expect([getMarketCurrencyCode("NL"), getMarketCurrencyCode("PT")]).toEqual([
      "EUR",
      "EUR",
    ]);
  });

  it("maps PL to PLN", () => {
    expect(getMarketCurrencyCode("PL")).toBe("PLN");
  });

  it("defines exactly one target currency for every supported market", () => {
    expect(assertEverySupportedMarketHasCurrency()).toBe(true);
    expect(Object.keys(MARKET_TARGET_CURRENCIES).sort()).toEqual(
      SUPPORTED_MARKETS.map((market) => market.countryCode).sort(),
    );
  });
});

describe("AliExpress market currency API parameters", () => {
  it("adds FR country and EUR target currency to search", async () => {
    const { transport, calls } = createCapturingTransport(queryFixture);
    const client = createAliExpressClient({ config, transport, clock });

    await client.searchProductsForMarket({
      keywords: "fpv",
      page: 1,
      pageSize: 1,
      marketContext: { countryCode: "FR" },
    });

    expect(calls[0]?.parameters).toMatchObject({
      ship_to_country: "FR",
      target_currency: "EUR",
    });
  });

  it("adds PL country and PLN target currency to search", async () => {
    const { transport, calls } = createCapturingTransport(queryFixture);
    const client = createAliExpressClient({ config, transport, clock });

    await client.searchProductsForMarket({
      keywords: "fpv",
      page: 1,
      pageSize: 1,
      marketContext: { countryCode: "PL" },
    });

    expect(calls[0]?.parameters).toMatchObject({
      ship_to_country: "PL",
      target_currency: "PLN",
    });

    const frRequest = buildAliExpressSignedRequest({
      config,
      operation: ALIEXPRESS_OPERATIONS.searchProducts,
      parameters: createAliExpressMarketRequestParameters({
        operation: ALIEXPRESS_OPERATIONS.searchProducts,
        context: { countryCode: "FR" },
      }),
      clock,
    });
    const plRequest = buildAliExpressSignedRequest({
      config,
      operation: ALIEXPRESS_OPERATIONS.searchProducts,
      parameters: createAliExpressMarketRequestParameters({
        operation: ALIEXPRESS_OPERATIONS.searchProducts,
        context: { countryCode: "PL" },
      }),
      clock,
    });

    expect(frRequest.body.get("target_currency")).toBe("EUR");
    expect(plRequest.body.get("target_currency")).toBe("PLN");
    expect(frRequest.body.get("sign")).not.toBe(plRequest.body.get("sign"));
  });

  it("adds DE country and EUR target currency to detail", async () => {
    const { transport, calls } = createCapturingTransport(detailFixture);
    const client = createAliExpressClient({ config, transport, clock });

    await client.getProductDetailForMarket({
      productId: "1005000000000001",
      marketContext: { countryCode: "DE" },
    });

    expect(calls[0]?.parameters).toMatchObject({
      country: "DE",
      target_currency: "EUR",
    });
  });

  it("adds PL country and PLN target currency to detail", async () => {
    const { transport, calls } = createCapturingTransport(detailFixture);
    const client = createAliExpressClient({ config, transport, clock });

    await client.getProductDetailForMarket({
      productId: "1005000000000001",
      marketContext: { countryCode: "PL" },
    });

    expect(calls[0]?.parameters).toMatchObject({
      country: "PL",
      target_currency: "PLN",
    });
  });

  it("does not add unconfirmed target currency to link generation", async () => {
    const { transport, calls } = createCapturingTransport(linkFixture);
    const client = createAliExpressClient({ config, transport, clock });

    await client.generateAffiliateLinksForMarket({
      sourceUrls: ["https://www.aliexpress.com/item/1005000000000001.html"],
      marketContext: { countryCode: "PL" },
    });

    expect(calls[0]?.parameters.ship_to_country).toBe("PL");
    expect(calls[0]?.parameters).not.toHaveProperty("target_currency");
  });
});

describe("AliExpress market requested and returned currency provenance", () => {
  it("exposes requestedCurrency EUR for FR", async () => {
    const { transport } = createCapturingTransport(queryFixture);
    const client = createAliExpressClient({ config, transport, clock });
    const scoped = await client.searchProductsForMarket({
      keywords: "fpv",
      page: 1,
      pageSize: 1,
      marketContext: { countryCode: "FR" },
    });

    expect(scoped.requestedCurrency).toBe("EUR");
  });

  it("exposes requestedCurrency PLN for PL", async () => {
    const { transport } = createCapturingTransport(queryFixture);
    const client = createAliExpressClient({ config, transport, clock });
    const scoped = await client.searchProductsForMarket({
      keywords: "fpv",
      page: 1,
      pageSize: 1,
      marketContext: { countryCode: "PL" },
    });

    expect(scoped.requestedCurrency).toBe("PLN");
  });

  it("does not replace returned currency with requestedCurrency", async () => {
    const { transport } = createCapturingTransport(queryFixture);
    const client = createAliExpressClient({ config, transport, clock });
    const scoped = await client.searchProductsForMarket({
      keywords: "fpv",
      page: 1,
      pageSize: 1,
      marketContext: { countryCode: "PL" },
    });

    expect(scoped.requestedCurrency).toBe("PLN");
    expect(scoped.result[0]?.price?.currency).toBe("EUR");
  });

  it("detects requested and returned currency mismatch without conversion", () => {
    expect(
      isReturnedCurrencyMatchingRequestedCurrency({
        requestedCurrency: "EUR",
        returnedCurrency: "USD",
      }),
    ).toBe(false);
  });
});

describe("AliExpress market currency probe summaries", () => {
  it("includes requestedCurrency in search summaries", () => {
    const summary = createAliExpressMarketContextProbeMarketSummary({
      market: "FR",
      requestedCurrency: "EUR",
      products: [],
    });

    expect(summary).toMatchObject({ market: "FR", requestedCurrency: "EUR" });
  });

  it("keeps the same product id across same-product market summaries", () => {
    const productId = "1005000000000001";
    const summary = {
      productId,
      markets: [
        createAliExpressMarketContextSameProductMarketSummary({
          market: "FR",
          requestedCurrency: "EUR",
          requestedProductId: productId,
          detail: {
            externalId: productId,
            title: null,
            imageUrl: null,
            productUrl: null,
            price: { amount: "12.34", currency: "EUR" },
            description: null,
          },
        }),
        createAliExpressMarketContextSameProductMarketSummary({
          market: "PL",
          requestedCurrency: "PLN",
          requestedProductId: productId,
          detail: {
            externalId: productId,
            title: null,
            imageUrl: null,
            productUrl: null,
            price: { amount: "12.34", currency: "PLN" },
            description: null,
          },
        }),
      ],
    };

    expect(summary.productId).toBe(productId);
    expect(summary.markets).toHaveLength(2);
  });

  it("still has no database capability", () => {
    expect(ALIEXPRESS_MARKET_CONTEXT_PROBE_USES_DATABASE).toBe(false);
  });

  it("same-product summary exposes returnedExternalId", () => {
    const summary = createAliExpressMarketContextSameProductMarketSummary({
      market: "FR",
      requestedCurrency: "EUR",
      requestedProductId: "requested-product",
      detail: {
        externalId: "returned-product",
        title: null,
        imageUrl: null,
        productUrl: null,
        price: null,
        description: null,
      },
    });

    expect(summary.returnedExternalId).toBe("returned-product");
  });

  it("sets productIdMatchesRequest to true when returned id matches", () => {
    const summary = createAliExpressMarketContextSameProductMarketSummary({
      market: "FR",
      requestedCurrency: "EUR",
      requestedProductId: "same-product",
      detail: {
        externalId: "same-product",
        title: null,
        imageUrl: null,
        productUrl: null,
        price: null,
        description: null,
      },
    });

    expect(summary.productIdMatchesRequest).toBe(true);
  });

  it("sets productIdMatchesRequest to false when returned id differs", () => {
    const summary = createAliExpressMarketContextSameProductMarketSummary({
      market: "FR",
      requestedCurrency: "EUR",
      requestedProductId: "requested-product",
      detail: {
        externalId: "different-product",
        title: null,
        imageUrl: null,
        productUrl: null,
        price: null,
        description: null,
      },
    });

    expect(summary.productIdMatchesRequest).toBe(false);
  });

  it("rejects a same-product id different from the FR search product id", () => {
    expect(() =>
      assertAliExpressMarketContextProbeHasCriticalSuccess({
        search: [
          {
            market: "FR",
            requestedCurrency: "EUR",
            requestSucceeded: true,
            productCount: 1,
            firstProductExternalId: "product-A",
            firstProductPriceAmount: null,
            firstProductPriceCurrency: null,
            currencyMatchesRequest: null,
            firstProductUrlPresent: false,
            errorCategory: null,
          },
        ],
        sameProductComparison: {
          productId: "product-B",
          markets: [
            {
              market: "FR",
              requestedCurrency: "EUR",
              requestSucceeded: true,
              returnedExternalId: "product-B",
              productIdMatchesRequest: true,
              priceAmount: null,
              priceCurrency: null,
              currencyMatchesRequest: null,
              errorCategory: null,
            },
          ],
        },
      }),
    ).toThrow("same-product id differs");
  });

  it("rejects a successful FR detail that returns another product id", () => {
    expect(() =>
      assertAliExpressMarketContextProbeHasCriticalSuccess({
        search: [
          {
            market: "FR",
            requestedCurrency: "EUR",
            requestSucceeded: true,
            productCount: 1,
            firstProductExternalId: "product-A",
            firstProductPriceAmount: null,
            firstProductPriceCurrency: null,
            currencyMatchesRequest: null,
            firstProductUrlPresent: false,
            errorCategory: null,
          },
        ],
        sameProductComparison: {
          productId: "product-A",
          markets: [
            {
              market: "FR",
              requestedCurrency: "EUR",
              requestSucceeded: true,
              returnedExternalId: "product-B",
              productIdMatchesRequest: false,
              priceAmount: null,
              priceCurrency: null,
              currencyMatchesRequest: null,
              errorCategory: null,
            },
          ],
        },
      }),
    ).toThrow("FR same-product detail returned another product");
  });

  it("allows failed DE detail but rejects successful DE detail with another product id", () => {
    const validSearch = [
      {
        market: "FR" as const,
        requestedCurrency: "EUR" as const,
        requestSucceeded: true,
        productCount: 1,
        firstProductExternalId: "product-A",
        firstProductPriceAmount: null,
        firstProductPriceCurrency: null,
        currencyMatchesRequest: null,
        firstProductUrlPresent: false,
        errorCategory: null,
      },
    ];
    const frDetail = {
      market: "FR" as const,
      requestedCurrency: "EUR" as const,
      requestSucceeded: true,
      returnedExternalId: "product-A",
      productIdMatchesRequest: true,
      priceAmount: null,
      priceCurrency: null,
      currencyMatchesRequest: null,
      errorCategory: null,
    };

    expect(() =>
      assertAliExpressMarketContextProbeHasCriticalSuccess({
        search: validSearch,
        sameProductComparison: {
          productId: "product-A",
          markets: [
            frDetail,
            {
              market: "DE",
              requestedCurrency: "EUR",
              requestSucceeded: false,
              returnedExternalId: null,
              productIdMatchesRequest: null,
              priceAmount: null,
              priceCurrency: null,
              currencyMatchesRequest: null,
              errorCategory: "aliexpress-error",
            },
          ],
        },
      }),
    ).not.toThrow();

    expect(() =>
      assertAliExpressMarketContextProbeHasCriticalSuccess({
        search: validSearch,
        sameProductComparison: {
          productId: "product-A",
          markets: [
            frDetail,
            {
              market: "DE",
              requestedCurrency: "EUR",
              requestSucceeded: true,
              returnedExternalId: "product-B",
              productIdMatchesRequest: false,
              priceAmount: null,
              priceCurrency: null,
              currencyMatchesRequest: null,
              errorCategory: null,
            },
          ],
        },
      }),
    ).toThrow("same-product detail returned another product");
  });
});
