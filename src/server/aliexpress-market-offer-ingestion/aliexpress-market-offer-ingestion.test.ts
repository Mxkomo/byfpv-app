import { describe, expect, it } from "vitest";
import type { MarketCountryCode } from "../../lib/market/market-context";
import {
  createMarketScopedAliExpressResult,
  type MarketScopedAliExpressResult,
} from "../aliexpress/aliexpress-market-context";
import type {
  AliExpressAffiliateLink,
  AliExpressProductDetail,
} from "../aliexpress/aliexpress-schemas";
import {
  createInMemoryProviderMarketOfferRepository,
} from "../provider-market-offers/in-memory-provider-market-offer-repository";
import {
  getCurrentProviderMarketOffer,
  getProviderMarketOfferHistory,
  recordProviderMarketOfferObservation,
} from "../provider-market-offers/provider-market-offer";
import type {
  ProviderMarketOfferRepository,
} from "../provider-market-offers/provider-market-offer-types";
import { AliExpressMarketOfferIngestionError } from "./aliexpress-market-offer-ingestion-errors";
import {
  ALIEXPRESS_MARKET_OFFER_INGESTION_SMOKE_USES_REMOTE_DB,
  isAliExpressMarketOfferIngestionSmokeEnabled,
  normalizeAliExpressMarketOfferIngestionInput,
  runAliExpressMarketOfferIngestionBatch,
} from "./aliexpress-market-offer-ingestion";
import {
  createInMemoryAliExpressMarketOfferIngestionRepository,
} from "./in-memory-aliexpress-market-offer-ingestion-repository";
import type {
  AliExpressMarketOfferIngestionClient,
  ProviderMarketOfferRefreshCandidate,
} from "./aliexpress-market-offer-ingestion-types";

const FIXED_NOW = new Date("2026-07-15T12:00:00.000Z");
const EARLIER = new Date("2026-07-15T11:00:00.000Z");

function createMemoryMarketOfferRepository(
  options?: Parameters<typeof createInMemoryProviderMarketOfferRepository>[0],
) {
  return createInMemoryProviderMarketOfferRepository(options).repository;
}

function detail({
  externalId = "external-1",
  amount = "12.90",
  currency = "EUR",
  productUrl = "https://example.invalid/product-1",
}: {
  externalId?: string;
  amount?: string | null;
  currency?: string | null;
  productUrl?: string | null;
} = {}): AliExpressProductDetail {
  return {
    externalId,
    title: null,
    imageUrl: null,
    productUrl,
    price:
      amount === null && currency === null
        ? null
        : {
            amount,
            currency,
          },
    description: null,
  };
}

function scopedDetail(
  market: MarketCountryCode,
  product: AliExpressProductDetail,
): MarketScopedAliExpressResult<AliExpressProductDetail> {
  return createMarketScopedAliExpressResult({
    requestedMarket: market,
    requestedCurrency: market === "PL" ? "PLN" : "EUR",
    result: product,
  });
}

class FakeAliExpressMarketOfferClient
  implements AliExpressMarketOfferIngestionClient
{
  readonly detailCalls: Array<{ productId: string; market: MarketCountryCode }> = [];
  readonly linkCalls: Array<{ sourceUrls: string[]; market: MarketCountryCode }> = [];
  private readonly details = new Map<
    string,
    MarketScopedAliExpressResult<AliExpressProductDetail> | Error
  >();
  private readonly links = new Map<
    MarketCountryCode,
    MarketScopedAliExpressResult<AliExpressAffiliateLink[]> | Error
  >();

  setDetail(
    productId: string,
    market: MarketCountryCode,
    value: MarketScopedAliExpressResult<AliExpressProductDetail> | Error,
  ) {
    this.details.set(`${productId}:${market}`, value);
  }

  setLinks(
    market: MarketCountryCode,
    value: MarketScopedAliExpressResult<AliExpressAffiliateLink[]> | Error,
  ) {
    this.links.set(market, value);
  }

  async getProductDetailForMarket(input: {
    productId: string;
    marketContext: {
      countryCode: MarketCountryCode;
    };
  }): Promise<MarketScopedAliExpressResult<AliExpressProductDetail>> {
    this.detailCalls.push({
      productId: input.productId,
      market: input.marketContext.countryCode,
    });
    const value = this.details.get(
      `${input.productId}:${input.marketContext.countryCode}`,
    );

    if (value instanceof Error) {
      throw value;
    }

    if (!value) {
      throw new Error("missing fake detail");
    }

    return value;
  }

  async generateAffiliateLinksForMarket(input: {
    sourceUrls: string[];
    marketContext: {
      countryCode: MarketCountryCode;
    };
  }): Promise<MarketScopedAliExpressResult<AliExpressAffiliateLink[]>> {
    this.linkCalls.push({
      sourceUrls: [...input.sourceUrls],
      market: input.marketContext.countryCode,
    });
    const value = this.links.get(input.marketContext.countryCode);

    if (value instanceof Error) {
      throw value;
    }

    return (
      value ??
      createMarketScopedAliExpressResult({
        requestedMarket: input.marketContext.countryCode,
        requestedCurrency: null,
        result: [],
      })
    );
  }
}

function candidate(
  id: string,
  reviewStatus: "pending" | "approved" | "rejected" = "approved",
): ProviderMarketOfferRefreshCandidate & {
  reviewStatus: "pending" | "approved" | "rejected";
} {
  return {
    providerProductId: `provider-${id}`,
    externalProductId: `external-${id}`,
    reviewStatus,
  };
}

function createRepositories({
  candidates = [candidate("1")],
  marketOfferRepository = createMemoryMarketOfferRepository(),
}: {
  candidates?: Array<
    ProviderMarketOfferRefreshCandidate & {
      reviewStatus?: "pending" | "approved" | "rejected";
    }
  >;
  marketOfferRepository?: ProviderMarketOfferRepository;
} = {}) {
  return {
    ingestionRepository: createInMemoryAliExpressMarketOfferIngestionRepository({
      candidates,
    }),
    marketOfferRepository,
  };
}

async function runOne({
  client,
  candidates = [candidate("1")],
  markets = ["FR"],
  marketOfferRepository = createMemoryMarketOfferRepository(),
}: {
  client: FakeAliExpressMarketOfferClient;
  candidates?: Array<
    ProviderMarketOfferRefreshCandidate & {
      reviewStatus?: "pending" | "approved" | "rejected";
    }
  >;
  markets?: readonly unknown[];
  marketOfferRepository?: ProviderMarketOfferRepository;
}) {
  const repositories = createRepositories({
    candidates,
    marketOfferRepository,
  });
  const summary = await runAliExpressMarketOfferIngestionBatch({
    ...repositories,
    client,
    input: {
      markets,
      providerProductLimit: 50,
    },
    clock: {
      now: () => FIXED_NOW,
    },
  });

  return {
    ...repositories,
    summary,
  };
}

describe("AliExpress market offer ingestion input validation", () => {
  it("accepts FR", () => {
    expect(
      normalizeAliExpressMarketOfferIngestionInput({
        markets: ["FR"],
        providerProductLimit: 1,
      }).markets,
    ).toEqual(["FR"]);
  });

  it("accepts FR and PL", () => {
    expect(
      normalizeAliExpressMarketOfferIngestionInput({
        markets: ["FR", "PL"],
        providerProductLimit: 1,
      }).markets,
    ).toEqual(["FR", "PL"]);
  });

  it("deduplicates duplicated markets", () => {
    expect(
      normalizeAliExpressMarketOfferIngestionInput({
        markets: ["FR", "FR"],
        providerProductLimit: 1,
      }).markets,
    ).toEqual(["FR"]);
  });

  it("orders markets by the canonical market order", () => {
    expect(
      normalizeAliExpressMarketOfferIngestionInput({
        markets: ["PL", "FR", "DE"],
        providerProductLimit: 1,
      }).markets,
    ).toEqual(["FR", "DE", "PL"]);
  });

  it("rejects an empty market list", () => {
    expect(() =>
      normalizeAliExpressMarketOfferIngestionInput({
        markets: [],
        providerProductLimit: 1,
      }),
    ).toThrow(AliExpressMarketOfferIngestionError);
  });

  it("rejects unsupported markets", () => {
    expect(() =>
      normalizeAliExpressMarketOfferIngestionInput({
        markets: ["US"],
        providerProductLimit: 1,
      }),
    ).toThrow(AliExpressMarketOfferIngestionError);
  });

  it("rejects a limit below the minimum", () => {
    expect(() =>
      normalizeAliExpressMarketOfferIngestionInput({
        markets: ["FR"],
        providerProductLimit: 0,
      }),
    ).toThrow(AliExpressMarketOfferIngestionError);
  });

  it("accepts the maximum limit", () => {
    expect(
      normalizeAliExpressMarketOfferIngestionInput({
        markets: ["FR"],
        providerProductLimit: 50,
      }).providerProductLimit,
    ).toBe(50);
  });
});

describe("AliExpress market offer ingestion candidate selection", () => {
  it("selects candidates in a stable order", async () => {
    const repository = createInMemoryAliExpressMarketOfferIngestionRepository({
      candidates: [candidate("2"), candidate("1")],
    });

    await expect(
      repository.listProviderMarketOfferRefreshCandidates({
        limit: 10,
        approvedOnly: true,
      }),
    ).resolves.toMatchObject([
      { providerProductId: "provider-1" },
      { providerProductId: "provider-2" },
    ]);
  });

  it("filters pending candidates when approvedOnly is true", async () => {
    const repository = createInMemoryAliExpressMarketOfferIngestionRepository({
      candidates: [candidate("1", "pending"), candidate("2", "approved")],
    });

    await expect(
      repository.listProviderMarketOfferRefreshCandidates({
        limit: 10,
        approvedOnly: true,
      }),
    ).resolves.toHaveLength(1);
  });

  it("filters rejected candidates when approvedOnly is true", async () => {
    const repository = createInMemoryAliExpressMarketOfferIngestionRepository({
      candidates: [candidate("1", "rejected"), candidate("2", "approved")],
    });

    await expect(
      repository.listProviderMarketOfferRefreshCandidates({
        limit: 10,
        approvedOnly: true,
      }),
    ).resolves.toEqual([
      {
        providerProductId: "provider-2",
        externalProductId: "external-2",
      },
    ]);
  });

  it("accepts pending candidates when approvedOnly is false", async () => {
    const repository = createInMemoryAliExpressMarketOfferIngestionRepository({
      candidates: [candidate("1", "pending")],
    });

    await expect(
      repository.listProviderMarketOfferRefreshCandidates({
        limit: 10,
        approvedOnly: false,
      }),
    ).resolves.toHaveLength(1);
  });

  it("requires an external product id", async () => {
    const repository = createInMemoryAliExpressMarketOfferIngestionRepository({
      candidates: [
        {
          providerProductId: "provider-1",
          externalProductId: " ",
          reviewStatus: "approved",
        },
      ],
    });

    await expect(
      repository.listProviderMarketOfferRefreshCandidates({
        limit: 10,
        approvedOnly: true,
      }),
    ).resolves.toEqual([]);
  });

  it("respects the candidate limit", async () => {
    const repository = createInMemoryAliExpressMarketOfferIngestionRepository({
      candidates: [candidate("1"), candidate("2")],
    });

    await expect(
      repository.listProviderMarketOfferRefreshCandidates({
        limit: 1,
        approvedOnly: true,
      }),
    ).resolves.toHaveLength(1);
  });

  it("does not expose raw payloads", async () => {
    const unsafeCandidate = {
      ...candidate("1"),
      rawPayload: { token: "secret" },
    };
    const repository = createInMemoryAliExpressMarketOfferIngestionRepository({
      candidates: [unsafeCandidate],
    });
    const selected = await repository.listProviderMarketOfferRefreshCandidates({
      limit: 1,
      approvedOnly: true,
    });

    expect(JSON.stringify(selected)).not.toContain("rawPayload");
    expect(JSON.stringify(selected)).not.toContain("secret");
  });

  it("returns a safe empty batch when no candidate exists", async () => {
    const client = new FakeAliExpressMarketOfferClient();
    const { summary } = await runOne({
      client,
      candidates: [],
    });

    expect(summary.candidateCount).toBe(0);
    expect(summary.attemptedDetailCount).toBe(0);
  });
});

describe("AliExpress market offer ingestion detail validation", () => {
  it("turns a valid detail into an eligible offer", async () => {
    const client = new FakeAliExpressMarketOfferClient();
    client.setDetail("external-1", "FR", scopedDetail("FR", detail()));

    const { summary } = await runOne({ client });

    expect(summary.eligibleOfferCount).toBe(1);
  });

  it("does not persist anything when detail fails", async () => {
    const client = new FakeAliExpressMarketOfferClient();
    client.setDetail("external-1", "FR", new Error("remote"));

    const { summary } = await runOne({ client });

    expect(summary.detailFailureCount).toBe(1);
    expect(summary.recordedObservationCount).toBe(0);
  });

  it("does not produce unavailable when detail fails", async () => {
    const client = new FakeAliExpressMarketOfferClient();
    client.setDetail("external-1", "FR", new Error("remote"));
    const { marketOfferRepository } = await runOne({ client });

    await expect(
      getCurrentProviderMarketOffer({
        repository: marketOfferRepository,
        providerProductId: "provider-1",
        countryCode: "FR",
      }),
    ).resolves.toBeNull();
  });

  it("ignores product id mismatches", async () => {
    const client = new FakeAliExpressMarketOfferClient();
    client.setDetail(
      "external-1",
      "FR",
      scopedDetail("FR", detail({ externalId: "other" })),
    );

    const { summary } = await runOne({ client });

    expect(summary.productIdMismatchCount).toBe(1);
    expect(summary.recordedObservationCount).toBe(0);
  });

  it("ignores missing prices", async () => {
    const client = new FakeAliExpressMarketOfferClient();
    client.setDetail(
      "external-1",
      "FR",
      scopedDetail("FR", detail({ amount: null, currency: null })),
    );

    const { summary } = await runOne({ client });

    expect(summary.missingPriceCount).toBe(1);
  });

  it("accepts EUR for FR", async () => {
    const client = new FakeAliExpressMarketOfferClient();
    client.setDetail("external-1", "FR", scopedDetail("FR", detail()));

    const { summary } = await runOne({ client });

    expect(summary.currencyMismatchCount).toBe(0);
  });

  it("accepts PLN for PL", async () => {
    const client = new FakeAliExpressMarketOfferClient();
    client.setDetail(
      "external-1",
      "PL",
      scopedDetail("PL", detail({ currency: "PLN" })),
    );

    const { summary } = await runOne({ client, markets: ["PL"] });

    expect(summary.eligibleOfferCount).toBe(1);
  });

  it("ignores EUR/USD mismatches", async () => {
    const client = new FakeAliExpressMarketOfferClient();
    client.setDetail(
      "external-1",
      "FR",
      scopedDetail("FR", detail({ currency: "USD" })),
    );

    const { summary } = await runOne({ client });

    expect(summary.currencyMismatchCount).toBe(1);
    expect(summary.recordedObservationCount).toBe(0);
  });

  it("does not convert mismatched currencies", async () => {
    const client = new FakeAliExpressMarketOfferClient();
    client.setDetail(
      "external-1",
      "FR",
      scopedDetail("FR", detail({ amount: "10.00", currency: "USD" })),
    );

    const { marketOfferRepository } = await runOne({ client });

    await expect(
      getCurrentProviderMarketOffer({
        repository: marketOfferRepository,
        providerProductId: "provider-1",
        countryCode: "FR",
      }),
    ).resolves.toBeNull();
  });

  it("records null sourceSnapshotId", async () => {
    const client = new FakeAliExpressMarketOfferClient();
    client.setDetail("external-1", "FR", scopedDetail("FR", detail()));

    const { marketOfferRepository } = await runOne({ client });
    const offer = await getCurrentProviderMarketOffer({
      repository: marketOfferRepository,
      providerProductId: "provider-1",
      countryCode: "FR",
    });

    expect(offer?.sourceSnapshotId).toBeNull();
  });

  it("keeps availability unknown", async () => {
    const client = new FakeAliExpressMarketOfferClient();
    client.setDetail("external-1", "FR", scopedDetail("FR", detail()));

    const { marketOfferRepository } = await runOne({ client });
    const offer = await getCurrentProviderMarketOffer({
      repository: marketOfferRepository,
      providerProductId: "provider-1",
      countryCode: "FR",
    });

    expect(offer?.availabilityStatus).toBe("unknown");
  });

  it("does not modify an old offer when detail is invalid", async () => {
    const marketOfferRepository = createMemoryMarketOfferRepository();
    await recordProviderMarketOfferObservation({
      repository: marketOfferRepository,
      input: {
        providerProductId: "provider-1",
        countryCode: "FR",
        availabilityStatus: "unknown",
        price: { amount: "9.90", currency: "EUR" },
        productUrl: null,
        affiliateUrl: null,
        sourceSnapshotId: null,
        observedAt: EARLIER,
      },
    });
    const client = new FakeAliExpressMarketOfferClient();
    client.setDetail(
      "external-1",
      "FR",
      scopedDetail("FR", detail({ currency: "USD" })),
    );

    await runOne({ client, marketOfferRepository });
    const offer = await getCurrentProviderMarketOffer({
      repository: marketOfferRepository,
      providerProductId: "provider-1",
      countryCode: "FR",
    });

    expect(offer?.price?.amount).toBe("9.90");
  });
});

describe("AliExpress market offer ingestion affiliate links and URL merging", () => {
  it("uses market-aware affiliate links", async () => {
    const client = new FakeAliExpressMarketOfferClient();
    const productUrl = "https://example.invalid/product-1";
    client.setDetail("external-1", "FR", scopedDetail("FR", detail({ productUrl })));
    client.setLinks(
      "FR",
      createMarketScopedAliExpressResult({
        requestedMarket: "FR",
        requestedCurrency: null,
        result: [
          {
            sourceUrl: productUrl,
            affiliateUrl: "https://aff.example.invalid/product-1",
          },
        ],
      }),
    );

    const { marketOfferRepository } = await runOne({ client });
    const offer = await getCurrentProviderMarketOffer({
      repository: marketOfferRepository,
      providerProductId: "provider-1",
      countryCode: "FR",
    });

    expect(offer?.affiliateUrl).toBe("https://aff.example.invalid/product-1");
  });

  it("batches affiliate links by market when possible", async () => {
    const client = new FakeAliExpressMarketOfferClient();
    client.setDetail("external-1", "FR", scopedDetail("FR", detail()));
    client.setDetail(
      "external-2",
      "FR",
      scopedDetail(
        "FR",
        detail({
          externalId: "external-2",
          productUrl: "https://example.invalid/product-2",
        }),
      ),
    );

    await runOne({ client, candidates: [candidate("1"), candidate("2")] });

    expect(client.linkCalls).toHaveLength(1);
    expect(client.linkCalls[0]?.sourceUrls).toHaveLength(2);
  });

  it("does not block fresh price when link generation fails", async () => {
    const client = new FakeAliExpressMarketOfferClient();
    client.setDetail("external-1", "FR", scopedDetail("FR", detail()));
    client.setLinks("FR", new Error("link failure"));

    const { summary } = await runOne({ client });

    expect(summary.affiliateLinkFailureCount).toBe(1);
    expect(summary.recordedObservationCount).toBe(1);
  });

  it("preserves an old affiliate URL when generation fails", async () => {
    const marketOfferRepository = createMemoryMarketOfferRepository();
    await recordProviderMarketOfferObservation({
      repository: marketOfferRepository,
      input: {
        providerProductId: "provider-1",
        countryCode: "FR",
        availabilityStatus: "unknown",
        price: { amount: "9.90", currency: "EUR" },
        productUrl: "https://example.invalid/old",
        affiliateUrl: "https://aff.example.invalid/old",
        sourceSnapshotId: null,
        observedAt: EARLIER,
      },
    });
    const client = new FakeAliExpressMarketOfferClient();
    client.setDetail("external-1", "FR", scopedDetail("FR", detail()));
    client.setLinks("FR", new Error("link failure"));

    await runOne({ client, marketOfferRepository });
    const offer = await getCurrentProviderMarketOffer({
      repository: marketOfferRepository,
      providerProductId: "provider-1",
      countryCode: "FR",
    });

    expect(offer?.affiliateUrl).toBe("https://aff.example.invalid/old");
  });

  it("replaces an old affiliate URL with a valid new one", async () => {
    const marketOfferRepository = createMemoryMarketOfferRepository();
    await recordProviderMarketOfferObservation({
      repository: marketOfferRepository,
      input: {
        providerProductId: "provider-1",
        countryCode: "FR",
        availabilityStatus: "unknown",
        price: { amount: "9.90", currency: "EUR" },
        productUrl: "https://example.invalid/old",
        affiliateUrl: "https://aff.example.invalid/old",
        sourceSnapshotId: null,
        observedAt: EARLIER,
      },
    });
    const productUrl = "https://example.invalid/product-1";
    const client = new FakeAliExpressMarketOfferClient();
    client.setDetail("external-1", "FR", scopedDetail("FR", detail({ productUrl })));
    client.setLinks(
      "FR",
      createMarketScopedAliExpressResult({
        requestedMarket: "FR",
        requestedCurrency: null,
        result: [
          {
            sourceUrl: productUrl,
            affiliateUrl: "https://aff.example.invalid/new",
          },
        ],
      }),
    );

    await runOne({ client, marketOfferRepository });
    const offer = await getCurrentProviderMarketOffer({
      repository: marketOfferRepository,
      providerProductId: "provider-1",
      countryCode: "FR",
    });

    expect(offer?.affiliateUrl).toBe("https://aff.example.invalid/new");
  });

  it("uses a valid new product URL", async () => {
    const productUrl = "https://example.invalid/new-product";
    const client = new FakeAliExpressMarketOfferClient();
    client.setDetail("external-1", "FR", scopedDetail("FR", detail({ productUrl })));

    const { marketOfferRepository } = await runOne({ client });
    const offer = await getCurrentProviderMarketOffer({
      repository: marketOfferRepository,
      providerProductId: "provider-1",
      countryCode: "FR",
    });

    expect(offer?.productUrl).toBe(productUrl);
  });

  it("preserves an old product URL when the fresh detail has none", async () => {
    const marketOfferRepository = createMemoryMarketOfferRepository();
    await recordProviderMarketOfferObservation({
      repository: marketOfferRepository,
      input: {
        providerProductId: "provider-1",
        countryCode: "FR",
        availabilityStatus: "unknown",
        price: { amount: "9.90", currency: "EUR" },
        productUrl: "https://example.invalid/old",
        affiliateUrl: null,
        sourceSnapshotId: null,
        observedAt: EARLIER,
      },
    });
    const client = new FakeAliExpressMarketOfferClient();
    client.setDetail(
      "external-1",
      "FR",
      scopedDetail("FR", detail({ productUrl: null })),
    );

    await runOne({ client, marketOfferRepository });
    const offer = await getCurrentProviderMarketOffer({
      repository: marketOfferRepository,
      providerProductId: "provider-1",
      countryCode: "FR",
    });

    expect(offer?.productUrl).toBe("https://example.invalid/old");
  });

  it("never persists invalid URLs", async () => {
    const client = new FakeAliExpressMarketOfferClient();
    client.setDetail(
      "external-1",
      "FR",
      scopedDetail("FR", detail({ productUrl: "javascript:alert(1)" })),
    );

    const { marketOfferRepository } = await runOne({ client });
    const offer = await getCurrentProviderMarketOffer({
      repository: marketOfferRepository,
      providerProductId: "provider-1",
      countryCode: "FR",
    });

    expect(offer?.productUrl).toBeNull();
  });
});

describe("AliExpress market offer ingestion orchestration and idempotence", () => {
  it("requests one detail per product and market", async () => {
    const client = new FakeAliExpressMarketOfferClient();
    client.setDetail("external-1", "FR", scopedDetail("FR", detail()));

    await runOne({ client });

    expect(client.detailCalls).toEqual([{ productId: "external-1", market: "FR" }]);
  });

  it("uses distinct contexts for two markets", async () => {
    const client = new FakeAliExpressMarketOfferClient();
    client.setDetail("external-1", "FR", scopedDetail("FR", detail()));
    client.setDetail(
      "external-1",
      "PL",
      scopedDetail("PL", detail({ currency: "PLN" })),
    );

    await runOne({ client, markets: ["FR", "PL"] });

    expect(client.detailCalls.map((call) => call.market)).toEqual(["FR", "PL"]);
  });

  it("records observations through the existing offer service", async () => {
    const client = new FakeAliExpressMarketOfferClient();
    client.setDetail("external-1", "FR", scopedDetail("FR", detail()));

    const { marketOfferRepository } = await runOne({ client });
    const offer = await getCurrentProviderMarketOffer({
      repository: marketOfferRepository,
      providerProductId: "provider-1",
      countryCode: "FR",
    });

    expect(offer).toMatchObject({
      scope: "listing",
      providerVariantId: null,
    });
    expect(offer?.contentHash).toMatch(/^[a-f0-9]{64}$/);
  });

  it("counts a first observation as created", async () => {
    const client = new FakeAliExpressMarketOfferClient();
    client.setDetail("external-1", "FR", scopedDetail("FR", detail()));

    const { summary } = await runOne({ client });

    expect(summary.createdOfferCount).toBe(1);
  });

  it("counts changed offers", async () => {
    const marketOfferRepository = createMemoryMarketOfferRepository();
    await recordProviderMarketOfferObservation({
      repository: marketOfferRepository,
      input: {
        providerProductId: "provider-1",
        countryCode: "FR",
        availabilityStatus: "unknown",
        price: { amount: "9.90", currency: "EUR" },
        productUrl: null,
        affiliateUrl: null,
        sourceSnapshotId: null,
        observedAt: EARLIER,
      },
    });
    const client = new FakeAliExpressMarketOfferClient();
    client.setDetail("external-1", "FR", scopedDetail("FR", detail()));

    const { summary } = await runOne({ client, marketOfferRepository });

    expect(summary.changedOfferCount).toBe(1);
    expect(summary.createdOfferCount).toBe(0);
  });

  it("counts unchanged offers", async () => {
    const marketOfferRepository = createMemoryMarketOfferRepository();
    await recordProviderMarketOfferObservation({
      repository: marketOfferRepository,
      input: {
        providerProductId: "provider-1",
        countryCode: "FR",
        availabilityStatus: "unknown",
        price: { amount: "12.90", currency: "EUR" },
        productUrl: "https://example.invalid/product-1",
        affiliateUrl: null,
        sourceSnapshotId: null,
        observedAt: FIXED_NOW,
      },
    });
    const client = new FakeAliExpressMarketOfferClient();
    client.setDetail("external-1", "FR", scopedDetail("FR", detail()));

    const { summary } = await runOne({ client, marketOfferRepository });

    expect(summary.unchangedOfferCount).toBe(1);
    expect(summary.recordedObservationCount).toBe(0);
  });

  it("does not create new history on an identical second run", async () => {
    const client = new FakeAliExpressMarketOfferClient();
    client.setDetail("external-1", "FR", scopedDetail("FR", detail()));
    const first = await runOne({ client });
    const second = await runOne({
      client,
      marketOfferRepository: first.marketOfferRepository,
    });
    const offer = await getCurrentProviderMarketOffer({
      repository: first.marketOfferRepository,
      providerProductId: "provider-1",
      countryCode: "FR",
    });
    const history = await getProviderMarketOfferHistory({
      repository: first.marketOfferRepository,
      marketOfferId: offer?.id ?? "",
    });

    expect(second.summary.unchangedOfferCount).toBe(1);
    expect(history).toHaveLength(1);
  });

  it("continues after one observation persistence failure", async () => {
    const marketOfferRepository = createMemoryMarketOfferRepository({
      failBeforeMutation: true,
    });
    const client = new FakeAliExpressMarketOfferClient();
    client.setDetail("external-1", "FR", scopedDetail("FR", detail()));
    client.setDetail(
      "external-2",
      "FR",
      scopedDetail(
        "FR",
        detail({
          externalId: "external-2",
          productUrl: "https://example.invalid/product-2",
        }),
      ),
    );

    const { summary } = await runOne({
      client,
      candidates: [candidate("1"), candidate("2")],
      marketOfferRepository,
    });

    expect(summary.persistenceFailureCount).toBe(1);
    expect(summary.recordedObservationCount).toBe(1);
  });
});

describe("AliExpress market offer ingestion smoke and security helpers", () => {
  it("keeps smoke disabled without the live flag", () => {
    expect(
      isAliExpressMarketOfferIngestionSmokeEnabled({
        ALIEXPRESS_MARKET_OFFER_INGEST_ALLOW_DB_WRITE: "1",
      }),
    ).toBe(false);
  });

  it("keeps smoke disabled without the DB write flag", () => {
    expect(
      isAliExpressMarketOfferIngestionSmokeEnabled({
        ALIEXPRESS_MARKET_OFFER_INGEST_SMOKE: "1",
      }),
    ).toBe(false);
  });

  it("declares no remote database capability", () => {
    expect(ALIEXPRESS_MARKET_OFFER_INGESTION_SMOKE_USES_REMOTE_DB).toBe(false);
  });

  it("keeps summaries free from secrets and raw payloads", async () => {
    const client = new FakeAliExpressMarketOfferClient();
    client.setDetail("external-1", "FR", scopedDetail("FR", detail()));
    const { summary } = await runOne({ client });
    const serialized = JSON.stringify(summary);

    expect(serialized).not.toContain("rawPayload");
    expect(serialized).not.toContain("app_secret");
    expect(serialized).not.toContain("tracking_id");
    expect(serialized).not.toContain("DATABASE_URL");
  });
});
