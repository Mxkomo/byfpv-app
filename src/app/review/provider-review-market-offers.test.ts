import { describe, expect, it } from "vitest";
import type { MarketCountryCode } from "../../lib/market/market-context";
import {
  getProviderProductReviewProduct,
  getProviderProductReviewQueue,
} from "../../server/provider-product-review/provider-product-review";
import { createInMemoryProviderProductReviewRepository } from "../../server/provider-product-review/in-memory-provider-product-review-repository";
import type {
  ProviderProductReviewQueueItem,
  ProviderReviewMarketOfferView,
  ReviewStatus,
} from "../../server/provider-product-review/provider-product-review-types";
import {
  createReviewProductViewModel,
  createReviewQueueItemViewModel,
  createReviewMarketOfferViewModel,
  getMarketOfferAvailabilityLabel,
} from "./provider-product-review-ui";

const date = new Date("2026-07-15T10:00:00.000Z");
const observedAt = new Date("2026-07-15T11:00:00.000Z");

function marketOffer({
  countryCode = "FR",
  amount = "51.69",
  currency = "EUR",
  availabilityStatus = "unknown",
  productUrl = "https://example.invalid/market-product",
  affiliateUrl = null,
}: {
  countryCode?: MarketCountryCode;
  amount?: string;
  currency?: string;
  availabilityStatus?: NonNullable<ProviderReviewMarketOfferView>["availabilityStatus"];
  productUrl?: string | null;
  affiliateUrl?: string | null;
} = {}): NonNullable<ProviderReviewMarketOfferView> {
  return {
    scope: "listing",
    countryCode,
    availabilityStatus,
    price: {
      amount,
      currency,
    },
    productUrl,
    affiliateUrl,
    observedAt,
  };
}

function product({
  id = "product-1",
  reviewStatus = "pending",
  marketOffers = [],
}: {
  id?: string;
  reviewStatus?: ReviewStatus;
  marketOffers?: NonNullable<ProviderReviewMarketOfferView>[];
} = {}): ProviderProductReviewQueueItem & {
  specExtractions: NonNullable<ProviderProductReviewQueueItem["specExtraction"]>[];
  marketOffers: NonNullable<ProviderReviewMarketOfferView>[];
} {
  return {
    id,
    provider: "aliexpress",
    externalProductId: `external-${id}`,
    title: `Product ${id}`,
    reviewStatus,
    reviewedCategory: reviewStatus === "approved" ? "motor" : null,
    price: { amount: "57.74", currency: "USD" },
    marketOffer: null,
    marketOffers,
    supplierUrl: "https://example.invalid/global-product",
    imageUrls: ["https://example.invalid/image.jpg"],
    classification: {
      category: "motor",
      confidence: "high",
      score: 90,
      version: "rules-v1",
    },
    specExtraction: null,
    specExtractions: [],
    createdAt: date,
    updatedAt: date,
  };
}

function store(products = [product()]) {
  return createInMemoryProviderProductReviewRepository({ products });
}

async function queueForMarket(
  marketCountryCode: MarketCountryCode,
  products = [product()],
  status: ReviewStatus | null = null,
) {
  return getProviderProductReviewQueue({
    repository: store(products).repository,
    marketCountryCode,
    status,
    limit: 50,
  });
}

describe("provider review market offer projection", () => {
  it("joins the FR offer for FR", async () => {
    const queue = await queueForMarket("FR", [
      product({ marketOffers: [marketOffer({ countryCode: "FR" })] }),
    ]);

    expect(queue[0]?.marketOffer?.countryCode).toBe("FR");
  });

  it("joins the PL offer for PL", async () => {
    const queue = await queueForMarket("PL", [
      product({
        marketOffers: [
          marketOffer({ countryCode: "PL", amount: "228.59", currency: "PLN" }),
        ],
      }),
    ]);

    expect(queue[0]?.marketOffer?.price?.currency).toBe("PLN");
  });

  it("does not use a DE offer for FR", async () => {
    const queue = await queueForMarket("FR", [
      product({ marketOffers: [marketOffer({ countryCode: "DE" })] }),
    ]);

    expect(queue[0]?.marketOffer).toBeNull();
  });

  it("returns null when no market offer exists", async () => {
    const queue = await queueForMarket("FR");

    expect(queue[0]?.marketOffer).toBeNull();
  });

  it("preserves the market-specific price amount", async () => {
    const queue = await queueForMarket("FR", [
      product({ marketOffers: [marketOffer({ amount: "51.69" })] }),
    ]);

    expect(queue[0]?.marketOffer?.price?.amount).toBe("51.69");
  });

  it("preserves the market-specific currency", async () => {
    const queue = await queueForMarket("PL", [
      product({
        marketOffers: [
          marketOffer({ countryCode: "PL", amount: "228.59", currency: "PLN" }),
        ],
      }),
    ]);

    expect(queue[0]?.marketOffer?.price?.currency).toBe("PLN");
  });

  it("preserves unknown availability", async () => {
    const queue = await queueForMarket("FR", [
      product({ marketOffers: [marketOffer({ availabilityStatus: "unknown" })] }),
    ]);

    expect(queue[0]?.marketOffer?.availabilityStatus).toBe("unknown");
  });

  it("preserves currentObservedAt as observedAt", async () => {
    const queue = await queueForMarket("FR", [
      product({ marketOffers: [marketOffer()] }),
    ]);

    expect(queue[0]?.marketOffer?.observedAt).toEqual(observedAt);
  });
});

describe("provider review market offer queue view", () => {
  it("passes activeMarket to the queue view model", async () => {
    const queue = await queueForMarket("PL", [
      product({
        marketOffers: [
          marketOffer({ countryCode: "PL", amount: "228.59", currency: "PLN" }),
        ],
      }),
    ]);
    const viewModel = createReviewQueueItemViewModel(queue[0]!, "PL");

    expect(viewModel.marketOffer.marketLabel).toBe("Pologne (PL)");
  });

  it("shows market price when present", () => {
    const viewModel = createReviewQueueItemViewModel(
      {
        ...product(),
        marketOffer: marketOffer({ amount: "51.69", currency: "EUR" }),
      },
      "FR",
    );

    expect(viewModel.marketOffer.priceLabel).toContain("51,69");
  });

  it("shows explicit absence when no market offer exists", () => {
    const viewModel = createReviewQueueItemViewModel(product(), "FR");

    expect(viewModel.marketOffer.priceLabel).toBe("Aucune offre observée");
    expect(viewModel.marketOffer.availabilityLabel).toBe(
      "Aucune donnée observée",
    );
  });

  it("does not silently replace a missing market offer with the global price", () => {
    const viewModel = createReviewQueueItemViewModel(product(), "FR");

    expect(viewModel.marketOffer.priceLabel).not.toBe(viewModel.historicalPriceLabel);
  });

  it("keeps the global historical price identifiable separately", () => {
    const viewModel = createReviewQueueItemViewModel(product(), "FR");

    expect(viewModel.historicalPriceLabel).toContain("57,74");
  });

  it("keeps the pending filter working", async () => {
    const queue = await queueForMarket(
      "FR",
      [product({ id: "pending", reviewStatus: "pending" }), product({ id: "approved", reviewStatus: "approved" })],
      "pending",
    );

    expect(queue.map((item) => item.id)).toEqual(["pending"]);
  });

  it("keeps the approved filter working", async () => {
    const queue = await queueForMarket(
      "FR",
      [product({ id: "pending", reviewStatus: "pending" }), product({ id: "approved", reviewStatus: "approved" })],
      "approved",
    );

    expect(queue.map((item) => item.id)).toEqual(["approved"]);
  });

  it("uses a single queue projection that already contains the market offer", async () => {
    const queue = await queueForMarket("FR", [
      product({ marketOffers: [marketOffer()] }),
    ]);

    expect(queue[0]).toHaveProperty("marketOffer");
  });
});

describe("provider review market offer detail view", () => {
  it("shows the active market in detail", () => {
    const viewModel = createReviewProductViewModel(
      { ...product(), history: [] },
      "FR",
    );

    expect(viewModel.marketOffer.marketLabel).toBe("France (FR)");
  });

  it("shows the market price in detail", () => {
    const viewModel = createReviewProductViewModel(
      {
        ...product(),
        marketOffer: marketOffer({ amount: "51.69", currency: "EUR" }),
        history: [],
      },
      "FR",
    );

    expect(viewModel.marketOffer.priceLabel).toContain("51,69");
  });

  it("renders unknown availability honestly", () => {
    expect(getMarketOfferAvailabilityLabel("unknown")).toBe("Non déterminée");
  });

  it("supports available availability", () => {
    expect(getMarketOfferAvailabilityLabel("available")).toBe("Disponible");
  });

  it("supports unavailable availability", () => {
    expect(getMarketOfferAvailabilityLabel("unavailable")).toBe("Indisponible");
  });

  it("shows absence of a market offer in detail", () => {
    const viewModel = createReviewProductViewModel(
      { ...product(), history: [] },
      "FR",
    );

    expect(viewModel.marketOffer.absentLabel).toBe(
      "Aucune offre observée pour France.",
    );
  });

  it("chooses affiliateUrl before productUrl", () => {
    const viewModel = createReviewMarketOfferViewModel({
      activeMarket: "FR",
      marketOffer: marketOffer({
        productUrl: "https://example.invalid/product",
        affiliateUrl: "https://example.invalid/affiliate",
      }),
    });

    expect(viewModel.purchaseUrl).toBe("https://example.invalid/affiliate");
  });

  it("shows the observation date", () => {
    const viewModel = createReviewMarketOfferViewModel({
      activeMarket: "FR",
      marketOffer: marketOffer(),
    });

    expect(viewModel.observedAtLabel).toContain("2026");
  });
});

describe("provider review market offer switching and safety", () => {
  it("produces different projections for FR and PL", async () => {
    const products = [
      product({
        marketOffers: [
          marketOffer({ countryCode: "FR", amount: "51.69", currency: "EUR" }),
          marketOffer({ countryCode: "PL", amount: "228.59", currency: "PLN" }),
        ],
      }),
    ];
    const fr = await queueForMarket("FR", products);
    const pl = await queueForMarket("PL", products);

    expect(fr[0]?.marketOffer?.price?.currency).toBe("EUR");
    expect(pl[0]?.marketOffer?.price?.currency).toBe("PLN");
  });

  it("reuses the canonical MarketCountryCode", async () => {
    const queue = await queueForMarket("FR");

    expect(queue[0]?.marketOffer).toBeNull();
  });

  it("does not convert FX", () => {
    const viewModel = createReviewMarketOfferViewModel({
      activeMarket: "FR",
      marketOffer: marketOffer({ amount: "51.69", currency: "EUR" }),
    });

    expect(viewModel.priceLabel).toContain("51,69");
  });

  it("never replaces the returned currency", () => {
    const viewModel = createReviewMarketOfferViewModel({
      activeMarket: "FR",
      marketOffer: marketOffer({ amount: "228.59", currency: "PLN" }),
    });

    expect(viewModel.priceLabel).toMatch(/PLN|zł/);
  });

  it("does not expose browser access to the private schema in the view model", () => {
    expect(JSON.stringify(createReviewQueueItemViewModel(product(), "FR"))).not.toContain(
      "supabase",
    );
  });

  it("does not expose raw payloads", () => {
    expect(JSON.stringify(createReviewQueueItemViewModel(product(), "FR"))).not.toContain(
      "rawPayload",
    );
  });

  it("does not expose contentHash", () => {
    expect(
      JSON.stringify(
        createReviewQueueItemViewModel(
          {
            ...product(),
            marketOffer: marketOffer(),
          },
          "FR",
        ),
      ),
    ).not.toContain("contentHash");
  });

  it("does not change review_status during reads", async () => {
    const repository = store([product({ reviewStatus: "pending" })]).repository;
    await getProviderProductReviewQueue({
      repository,
      marketCountryCode: "FR",
      limit: 10,
    });
    const detail = await getProviderProductReviewProduct({
      repository,
      providerProductId: "product-1",
      marketCountryCode: "FR",
    });

    expect(detail.reviewStatus).toBe("pending");
  });
});
