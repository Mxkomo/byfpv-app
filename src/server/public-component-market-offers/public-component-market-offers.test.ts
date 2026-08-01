import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  PublicComponentMarketOffersError,
  arePublicComponentMarketOffersSorted,
  compareOrdinalStrings,
  comparePositiveDecimalAmounts,
  createInMemoryPublicComponentMarketOffersRepository,
  loadPublicComponentMarketOffers,
  sortPublicComponentMarketOffers,
  type InMemoryPublicComponentMarketOffersCurrentOffer,
  type InMemoryPublicComponentMarketOffersPublication,
} from ".";
import {
  parsePublicComponentMarketOffersJoinedRows,
  type PublicComponentMarketOffersJoinedRow,
} from "./public-component-market-offers-postgres-row";

const observedAt = new Date("2026-07-15T12:00:00.000Z");

function providerProduct(overrides: Partial<{
  providerProductId: string;
  provider: string;
  externalProductId: string;
}> = {}) {
  return {
    providerProductId: overrides.providerProductId ?? "provider-product-1",
    provider: overrides.provider ?? "aliexpress",
    externalProductId: overrides.externalProductId ?? "1005001",
  };
}

function publication(
  overrides: Partial<InMemoryPublicComponentMarketOffersPublication> = {},
): InMemoryPublicComponentMarketOffersPublication {
  return {
    publicComponentId: overrides.publicComponentId ?? "component-1",
    providerProduct: overrides.providerProduct ?? providerProduct(),
    publicationStatus: overrides.publicationStatus ?? "published",
  };
}

function offer(
  overrides: Partial<InMemoryPublicComponentMarketOffersCurrentOffer> = {},
): InMemoryPublicComponentMarketOffersCurrentOffer {
  return {
    providerProductId: overrides.providerProductId ?? "provider-product-1",
    scope: overrides.scope ?? "listing",
    providerVariantId:
      overrides.providerVariantId === undefined
        ? null
        : overrides.providerVariantId,
    countryCode: overrides.countryCode ?? "FR",
    availabilityStatus: overrides.availabilityStatus ?? "unknown",
    priceAmount:
      overrides.priceAmount === undefined ? "12.50" : overrides.priceAmount,
    priceCurrency:
      overrides.priceCurrency === undefined ? "EUR" : overrides.priceCurrency,
    productUrl: overrides.productUrl ?? "https://example.test/product",
    affiliateUrl: overrides.affiliateUrl ?? null,
    currentObservedAt: overrides.currentObservedAt ?? observedAt,
  };
}

function joinedRow(
  overrides: Partial<PublicComponentMarketOffersJoinedRow> = {},
): PublicComponentMarketOffersJoinedRow {
  return {
    component_id: overrides.component_id ?? "component-1",
    offer_scope:
      overrides.offer_scope === undefined ? "listing" : overrides.offer_scope,
    provider_variant_id:
      overrides.provider_variant_id === undefined
        ? null
        : overrides.provider_variant_id,
    provider_product_id:
      overrides.provider_product_id === undefined
        ? "provider-product-1"
        : overrides.provider_product_id,
    provider: overrides.provider === undefined ? "aliexpress" : overrides.provider,
    external_product_id:
      overrides.external_product_id === undefined
        ? "1005001"
        : overrides.external_product_id,
    country_code: overrides.country_code === undefined ? "FR" : overrides.country_code,
    availability_status:
      overrides.availability_status === undefined
        ? "unknown"
        : overrides.availability_status,
    price_amount: overrides.price_amount === undefined ? "12.50" : overrides.price_amount,
    price_currency:
      overrides.price_currency === undefined ? "EUR" : overrides.price_currency,
    product_url:
      overrides.product_url === undefined
        ? "https://example.test/product"
        : overrides.product_url,
    affiliate_url:
      overrides.affiliate_url === undefined ? null : overrides.affiliate_url,
    current_observed_at:
      overrides.current_observed_at === undefined
        ? observedAt
        : overrides.current_observed_at,
  };
}

function createRepository({
  components = [{ id: "component-1" }],
  publications = [publication()],
  currentOffers = [offer()],
}: Parameters<typeof createInMemoryPublicComponentMarketOffersRepository>[0] = {}) {
  return createInMemoryPublicComponentMarketOffersRepository({
    components,
    publications,
    currentOffers,
  });
}

async function loadWithMemory(
  options: Parameters<typeof createRepository>[0] = {},
  input: { publicComponentId?: string; market?: "FR" | "PL" | "US" } = {},
) {
  const memory = createRepository(options);

  const result = await loadPublicComponentMarketOffers({
    repository: memory.repository,
    input: {
      publicComponentId: input.publicComponentId ?? "component-1",
      market: (input.market ?? "FR") as "FR",
    },
  });

  return { result, memory };
}

async function expectErrorCode(
  promise: Promise<unknown>,
  code: PublicComponentMarketOffersError["code"],
) {
  await expect(promise).rejects.toMatchObject({
    name: "PublicComponentMarketOffersError",
    code,
  });
}

describe("public component market offers input and market", () => {
  it("accepts a valid component id", async () => {
    const { result } = await loadWithMemory();

    expect(result.publicComponentId).toBe("component-1");
  });

  it("rejects an empty component id", async () => {
    await expectErrorCode(
      loadWithMemory({}, { publicComponentId: "   " }),
      "invalid-input",
    );
  });

  it("accepts a canonical market", async () => {
    const { result } = await loadWithMemory();

    expect(result.market).toBe("FR");
  });

  it("rejects an unknown market", async () => {
    await expectErrorCode(loadWithMemory({}, { market: "US" }), "invalid-market");
  });

  it("resolves expected currency from the market", async () => {
    const { result } = await loadWithMemory(
      {
        currentOffers: [
          offer({
            countryCode: "PL",
            priceCurrency: "PLN",
          }),
        ],
      },
      { market: "PL" },
    );

    expect(result.currency).toBe("PLN");
  });
});

describe("public component existence", () => {
  it("rejects a missing component", async () => {
    await expectErrorCode(
      loadWithMemory({ components: [] }),
      "public-component-not-found",
    );
    expect(parsePublicComponentMarketOffersJoinedRows([])).toEqual({
      publicComponentExists: false,
      publishedProviderProducts: [],
      currentOffers: [],
    });
  });

  it("returns an empty result for a component without publication", async () => {
    const { result } = await loadWithMemory({ publications: [], currentOffers: [] });
    const source = parsePublicComponentMarketOffersJoinedRows([
      joinedRow({
        provider_product_id: null,
        provider: null,
        external_product_id: null,
        country_code: null,
        offer_scope: null,
        availability_status: null,
        price_amount: null,
        price_currency: null,
        product_url: null,
        affiliate_url: null,
        current_observed_at: null,
      }),
    ]);

    expect(result.offers).toEqual([]);
    expect(source).toEqual({
      publicComponentExists: true,
      publishedProviderProducts: [],
      currentOffers: [],
    });
  });

  it("ignores unpublished publications", async () => {
    const { result } = await loadWithMemory({
      publications: [publication({ publicationStatus: "unpublished" })],
    });

    expect(result.offers).toEqual([]);
  });

  it("ignores withdrawn publications", async () => {
    const { result } = await loadWithMemory({
      publications: [publication({ publicationStatus: "withdrawn" })],
    });

    expect(result.offers).toEqual([]);
  });
});

describe("published publications", () => {
  it("loads one published publication", async () => {
    const { result } = await loadWithMemory();

    expect(result.linkedPublishedProviderProductCount).toBe(1);
    expect(result.offers).toHaveLength(1);
  });

  it("loads multiple published publications for one component", async () => {
    const { result } = await loadWithMemory({
      publications: [
        publication({ providerProduct: providerProduct({ providerProductId: "a" }) }),
        publication({ providerProduct: providerProduct({ providerProductId: "b" }) }),
      ],
      currentOffers: [
        offer({ providerProductId: "a", priceAmount: "10" }),
        offer({ providerProductId: "b", priceAmount: "11" }),
      ],
    });

    expect(result.offers.map((item) => item.providerProductId)).toEqual(["a", "b"]);
    expect(
      parsePublicComponentMarketOffersJoinedRows([
        joinedRow({ provider_product_id: "a", provider: "aliexpress" }),
        joinedRow({
          provider_product_id: "b",
          provider: "other-provider",
          external_product_id: "external-b",
          price_amount: null,
          price_currency: null,
        }),
      ]).publishedProviderProducts.map((item) => item.providerProductId),
    ).toEqual(["a", "b"]);
  });

  it("preserves the provider product relation", async () => {
    const { result } = await loadWithMemory({
      publications: [
        publication({
          providerProduct: providerProduct({
            providerProductId: "provider-42",
            externalProductId: "external-42",
          }),
        }),
      ],
      currentOffers: [offer({ providerProductId: "provider-42" })],
    });

    expect(result.offers[0]).toMatchObject({
      providerProductId: "provider-42",
      externalProductId: "external-42",
    });
    expect(() =>
      parsePublicComponentMarketOffersJoinedRows([
        joinedRow({ provider_product_id: "provider-42", provider: "a" }),
        joinedRow({ provider_product_id: "provider-42", provider: "b" }),
      ]),
    ).toThrow(PublicComponentMarketOffersError);
  });

  it("ignores publications for another component", async () => {
    const { result } = await loadWithMemory({
      publications: [
        publication({ publicComponentId: "another-component" }),
      ],
    });

    expect(result.offers).toEqual([]);
  });

  it("does not infer relations from slugs or titles", async () => {
    const { result } = await loadWithMemory({
      components: [{ id: "component-1", slug: "same-title" }],
      publications: [],
      currentOffers: [offer()],
    });

    expect(result.linkedPublishedProviderProductCount).toBe(0);
    expect(result.offers).toEqual([]);
  });
});

describe("market filtering", () => {
  it("includes the requested market offer", async () => {
    const { result } = await loadWithMemory();

    expect(result.offers[0]?.market).toBe("FR");
    expect(result.offers[0]).toMatchObject({
      scope: "listing",
    });
  });

  it("excludes offers from another market", async () => {
    const { result } = await loadWithMemory({
      currentOffers: [offer({ countryCode: "PL", priceCurrency: "PLN" })],
    });

    expect(result.offers).toEqual([]);
  });

  it("excludes market offer history", () => {
    const postgresRepository = readFileSync(
      "src/server/public-component-market-offers/postgres-public-component-market-offers-repository.ts",
      "utf8",
    );

    expect(postgresRepository).not.toContain(
      "provider_product_market_offer_observations",
    );
  });

  it("loads current offers only", () => {
    const postgresRepository = readFileSync(
      "src/server/public-component-market-offers/postgres-public-component-market-offers-repository.ts",
      "utf8",
    );
    const sqlStatementCount = postgresRepository.match(/await sql`/g)?.length ?? 0;

    expect(postgresRepository).toContain("private.provider_product_market_offers");
    expect(postgresRepository).not.toContain("observations");
    expect(sqlStatementCount).toBe(1);
    expect(postgresRepository).toContain("left join private.provider_product_publications");
    expect(postgresRepository).toContain("left join private.provider_product_market_offers");
    expect(postgresRepository).not.toContain("limit 1");
  });

  it("allows an empty offer result", async () => {
    const { result } = await loadWithMemory({ currentOffers: [] });
    const source = parsePublicComponentMarketOffersJoinedRows([
      joinedRow({
        country_code: null,
        offer_scope: null,
        availability_status: null,
        price_amount: null,
        price_currency: null,
        product_url: null,
        affiliate_url: null,
        current_observed_at: null,
      }),
    ]);

    expect(result.offers).toEqual([]);
    expect(source.publishedProviderProducts).toHaveLength(1);
    expect(source.currentOffers).toEqual([]);
    expect(() =>
      parsePublicComponentMarketOffersJoinedRows([
        joinedRow({
          country_code: null,
          availability_status: "unknown",
          current_observed_at: observedAt,
        }),
      ]),
    ).toThrow(PublicComponentMarketOffersError);
  });
});

describe("price and currency", () => {
  it("accepts a valid price", async () => {
    const { result } = await loadWithMemory({
      currentOffers: [
        offer({ priceAmount: "9999999999999999.999999" }),
      ],
    });

    expect(result.offers[0]?.price).toEqual({
      amount: "9999999999999999.999999",
      currency: "EUR",
    });
  });

  it("rejects an invalid price", async () => {
    await expectErrorCode(
      loadWithMemory({ currentOffers: [offer({ priceAmount: "-1" })] }),
      "invalid-database-data",
    );
    await expectErrorCode(
      loadWithMemory({ currentOffers: [offer({ priceAmount: "0.0" })] }),
      "invalid-database-data",
    );
    await expectErrorCode(
      loadWithMemory({ currentOffers: [offer({ priceAmount: "1e2" })] }),
      "invalid-database-data",
    );
    await expectErrorCode(
      loadWithMemory({ currentOffers: [offer({ priceAmount: " 1" })] }),
      "invalid-database-data",
    );
  });

  it("validates canonical currency", async () => {
    const { result } = await loadWithMemory(
      {
        currentOffers: [
          offer({
            countryCode: "PL",
            priceCurrency: "PLN",
          }),
        ],
      },
      { market: "PL" },
    );

    expect(result.offers[0]?.currency).toBe("PLN");
  });

  it("rejects a currency mismatch", async () => {
    await expectErrorCode(
      loadWithMemory({ currentOffers: [offer({ priceCurrency: "USD" })] }),
      "invalid-database-data",
    );
    await expectErrorCode(
      loadWithMemory({ currentOffers: [offer({ priceCurrency: "eur" })] }),
      "invalid-database-data",
    );
  });

  it("does not fall back to provider global price or component price_cents", async () => {
    const { result } = await loadWithMemory({
      components: [{ id: "component-1", priceCents: 999 }],
      currentOffers: [offer({ priceAmount: null, priceCurrency: null })],
    });

    expect(result.offers[0]?.price).toBeNull();
  });
});

describe("sorting and deduplication", () => {
  it("prioritizes an exact variant offer over a cheaper listing offer", () => {
    const sorted = sortPublicComponentMarketOffers([
      {
        providerProductId: "listing",
        scope: "listing",
        provider: "aliexpress",
        externalProductId: "listing-product",
        market: "FR",
        currency: "EUR",
        price: { amount: "1", currency: "EUR" },
        availabilityStatus: "available",
        productUrl: null,
        affiliateUrl: null,
        offerUrl: null,
        currentObservedAt: observedAt,
      },
      {
        providerProductId: "variant",
        scope: "variant",
        provider: "aliexpress",
        externalProductId: "variant-product",
        market: "FR",
        currency: "EUR",
        price: { amount: "20", currency: "EUR" },
        availabilityStatus: "available",
        productUrl: null,
        affiliateUrl: null,
        offerUrl: null,
        currentObservedAt: observedAt,
      },
    ]);

    expect(sorted.map((offer) => offer.scope)).toEqual(["variant", "listing"]);
  });

  it("sorts available offers first", () => {
    const sorted = sortPublicComponentMarketOffers([
      {
        providerProductId: "unavailable",
        scope: "listing",
        provider: "aliexpress",
        externalProductId: "2",
        market: "FR",
        currency: "EUR",
        price: { amount: "1", currency: "EUR" },
        availabilityStatus: "unavailable",
        productUrl: null,
        affiliateUrl: null,
        offerUrl: null,
        currentObservedAt: observedAt,
      },
      {
        providerProductId: "available",
        scope: "listing",
        provider: "aliexpress",
        externalProductId: "1",
        market: "FR",
        currency: "EUR",
        price: { amount: "2", currency: "EUR" },
        availabilityStatus: "available",
        productUrl: null,
        affiliateUrl: null,
        offerUrl: null,
        currentObservedAt: observedAt,
      },
    ]);

    expect(sorted[0]?.providerProductId).toBe("available");
  });

  it("sorts by ascending valid price", async () => {
    const { result } = await loadWithMemory({
      publications: [
        publication({ providerProduct: providerProduct({ providerProductId: "close-high" }) }),
        publication({ providerProduct: providerProduct({ providerProductId: "close-low" }) }),
        publication({ providerProduct: providerProduct({ providerProductId: "ten" }) }),
        publication({ providerProduct: providerProduct({ providerProductId: "nine" }) }),
      ],
      currentOffers: [
        offer({
          providerProductId: "close-high",
          priceAmount: "9999999999999999.999999",
        }),
        offer({
          providerProductId: "close-low",
          priceAmount: "9999999999999999.999998",
        }),
        offer({ providerProductId: "ten", priceAmount: "10" }),
        offer({ providerProductId: "nine", priceAmount: "9.9" }),
      ],
    });

    expect(result.offers.map((item) => item.providerProductId)).toEqual([
      "nine",
      "ten",
      "close-low",
      "close-high",
    ]);
    expect(
      comparePositiveDecimalAmounts(
        "9999999999999999.999998",
        "9999999999999999.999999",
      ),
    ).toBeLessThan(0);
  });

  it("uses a stable order for ties", async () => {
    const { result } = await loadWithMemory({
      publications: [
        publication({
          providerProduct: providerProduct({
            providerProductId: "b",
            provider: "vendor-b",
          }),
        }),
        publication({
          providerProduct: providerProduct({
            providerProductId: "a",
            provider: "vendor-a",
          }),
        }),
      ],
      currentOffers: [
        offer({ providerProductId: "b", priceAmount: "10.0" }),
        offer({ providerProductId: "a", priceAmount: "10" }),
      ],
    });

    expect(result.offers.map((item) => item.providerProductId)).toEqual(["a", "b"]);
    expect(comparePositiveDecimalAmounts("10", "10.0")).toBe(0);
    expect(compareOrdinalStrings("A", "a")).toBeLessThan(0);
    expect(compareOrdinalStrings("vendor-a", "vendor-a")).toBe(0);
    expect(
      arePublicComponentMarketOffersSorted([...result.offers].reverse()),
    ).toBe(false);
    expect(
      readFileSync(
        "src/server/public-component-market-offers/public-component-market-offers.ts",
        "utf8",
      ),
    ).not.toContain("localeCompare");
  });

  it("rejects impossible duplicate current offers for the canonical key", async () => {
    await expectErrorCode(
      loadWithMemory({
        currentOffers: [
          offer({ providerProductId: "provider-product-1" }),
          offer({ providerProductId: "provider-product-1" }),
        ],
      }),
      "invalid-database-data",
    );
  });
});

describe("security boundaries", () => {
  it("keeps listing offers qualified and only joins a proven provider variant", () => {
    const postgresRepository = readFileSync(
      "src/server/public-component-market-offers/postgres-public-component-market-offers-repository.ts",
      "utf8",
    );

    expect(postgresRepository).toContain("offer.offer_scope = 'listing'");
    expect(postgresRepository).toContain(
      "offer.provider_variant_id = variant_resolution.resolved_variant_id",
    );
    expect(postgresRepository).not.toMatch(
      /offer_scope\s*=\s*'variant'[^]*resolved_candidate/,
    );
  });

  it("does not expose raw payload", async () => {
    const { result } = await loadWithMemory();

    expect(JSON.stringify(result)).not.toContain("raw");
  });

  it("does not query market history", () => {
    const postgresRepository = readFileSync(
      "src/server/public-component-market-offers/postgres-public-component-market-offers-repository.ts",
      "utf8",
    );

    expect(postgresRepository).not.toMatch(/market_offer_observations/);
  });

  it("does not contain mutation SQL", () => {
    const postgresRepository = readFileSync(
      "src/server/public-component-market-offers/postgres-public-component-market-offers-repository.ts",
      "utf8",
    );

    expect(postgresRepository).not.toMatch(/\b(insert|update|delete|upsert)\b/i);
  });

  it("does not expose secrets or DATABASE_URL", async () => {
    const { result } = await loadWithMemory();

    expect(JSON.stringify(result)).not.toMatch(
      /DATABASE_URL|App Secret|App Key|tracking ID|token|Authorization/i,
    );
  });
});
