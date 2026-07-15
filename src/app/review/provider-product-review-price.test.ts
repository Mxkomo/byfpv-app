import { describe, expect, it } from "vitest";
import {
  formatProviderProductReviewPrice,
  normalizeProviderProductReviewPriceAmount,
  normalizeProviderProductReviewPriceCurrency,
} from "../../server/provider-product-review/provider-product-review-price";
import type {
  ProviderProductReviewProduct,
  ProviderProductReviewQueueItem,
} from "../../server/provider-product-review/provider-product-review-types";
import {
  createReviewProductViewModel,
  createReviewQueueItemViewModel,
} from "./provider-product-review-ui";

const date = new Date("2026-07-15T09:00:00.000Z");

function createQueueItem(
  overrides: Partial<ProviderProductReviewQueueItem> = {},
): ProviderProductReviewQueueItem {
  return {
    id: "product-1",
    provider: "aliexpress",
    externalProductId: "1005000000000001",
    title: "FPV motor",
    reviewStatus: "pending",
    reviewedCategory: null,
    price: { amount: "24.90", currency: "EUR" },
    marketOffer: null,
    supplierUrl: "https://example.invalid/item",
    imageUrls: ["https://example.invalid/image.jpg"],
    classification: {
      category: "motor",
      confidence: "high",
      score: 90,
      version: "rules-v1",
    },
    specExtraction: null,
    createdAt: date,
    updatedAt: date,
    ...overrides,
  };
}

describe("provider product review price normalization", () => {
  it("accepte un montant décimal valide", () => {
    expect(normalizeProviderProductReviewPriceAmount("24.90")).toBe("24.90");
  });

  it("accepte un montant entier valide", () => {
    expect(normalizeProviderProductReviewPriceAmount("24")).toBe("24");
  });

  it("refuse un montant négatif", () => {
    expect(normalizeProviderProductReviewPriceAmount("-1.00")).toBeNull();
  });

  it("refuse une chaîne numérique partiellement invalide", () => {
    expect(normalizeProviderProductReviewPriceAmount("12.99abc")).toBeNull();
  });
});

describe("provider product review price currency", () => {
  it("normalise une devise valide en uppercase", () => {
    expect(normalizeProviderProductReviewPriceCurrency("eur")).toBe("EUR");
  });

  it("refuse une devise invalide", () => {
    expect(normalizeProviderProductReviewPriceCurrency("EURO")).toBeNull();
  });
});

describe("provider product review price formatting", () => {
  it("affiche un prix EUR lisible", () => {
    expect(
      formatProviderProductReviewPrice({ amount: "24.90", currency: "EUR" }),
    ).toContain("24,90");
  });

  it("affiche Prix non disponible sans prix", () => {
    expect(formatProviderProductReviewPrice(null)).toBe("Prix non disponible");
  });
});

describe("provider product review price view models", () => {
  it("expose le prix lisible dans la queue", () => {
    expect(createReviewQueueItemViewModel(createQueueItem()).priceLabel).toContain(
      "24,90",
    );
  });

  it("expose le prix en détail sans raw payload ni snapshot", () => {
    const viewModel = createReviewProductViewModel({
      ...createQueueItem(),
      history: [],
    } satisfies ProviderProductReviewProduct);

    expect(viewModel.priceLabel).toContain("24,90");
    expect(JSON.stringify(viewModel)).not.toContain("rawPayload");
    expect(JSON.stringify(viewModel)).not.toContain("snapshot");
  });
});
