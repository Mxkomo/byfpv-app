import { describe, expect, it } from "vitest";
import { createInMemoryProviderProductReviewRepository } from "../../server/provider-product-review/in-memory-provider-product-review-repository";
import {
  normalizeProviderProductImageUrls,
  normalizeProviderProductHttpUrl,
  selectProviderProductSupplierUrl,
} from "../../server/provider-product-review/provider-product-review-media";
import {
  reviewProviderProduct,
} from "../../server/provider-product-review/provider-product-review";
import type {
  ProviderProductReviewProduct,
  ProviderProductReviewQueueItem,
  ReviewStatus,
} from "../../server/provider-product-review/provider-product-review-types";
import {
  createReviewProductViewModel,
  createReviewQueueItemViewModel,
  getReviewFeedbackMessage,
  parseReviewActionFields,
} from "./provider-product-review-ui";

const firstDate = new Date("2026-07-15T08:00:00.000Z");
const secondDate = new Date("2026-07-15T08:10:00.000Z");

function createQueueItem(
  overrides: Partial<ProviderProductReviewQueueItem> = {},
): ProviderProductReviewQueueItem {
  return {
    id: "product-1",
    provider: "aliexpress",
    externalProductId: "1005000000000001",
    title: "2207 motor",
    reviewStatus: "pending",
    reviewedCategory: null,
    price: { amount: "12.34", currency: "EUR" },
    marketOffer: null,
    supplierUrl: "https://s.click.aliexpress.com/e/_ANONYMIZED",
    imageUrls: ["https://example.invalid/main.jpg"],
    classification: {
      category: "motor",
      confidence: "high",
      score: 90,
      version: "rules-v1",
    },
    specExtraction: null,
    createdAt: firstDate,
    updatedAt: firstDate,
    ...overrides,
  };
}

function createProduct(
  reviewStatus: ReviewStatus = "pending",
  reviewedCategory: ProviderProductReviewQueueItem["reviewedCategory"] = null,
) {
  return createQueueItem({
    reviewStatus,
    reviewedCategory,
    specExtraction: {
      id: "spec-1",
      category: "motor",
      extractorVersion: "spec-rules-v2",
      specs: { kv: { value: 1750, confidence: "high", evidence: "1750kv" } },
      extractedAt: firstDate,
    },
  });
}

function createStore(
  product: ProviderProductReviewQueueItem = createProduct(),
) {
  return createInMemoryProviderProductReviewRepository({
    products: [
      {
        ...product,
        specExtractions: product.specExtraction ? [product.specExtraction] : [],
      },
    ],
  });
}

describe("provider product review validated category domain", () => {
  it("exige une catégorie pour approuver", async () => {
    await expect(
      reviewProviderProduct({
        repository: createStore().repository,
        providerProductId: "product-1",
        nextStatus: "approved",
      }),
    ).rejects.toMatchObject({ code: "invalid-input" });
  });

  it("applique pending vers approved avec catégorie", async () => {
    const result = await reviewProviderProduct({
      repository: createStore().repository,
      providerProductId: "product-1",
      nextStatus: "approved",
      reviewedCategory: "frame",
      clock: { now: () => secondDate },
    });

    expect(result).toMatchObject({ currentStatus: "approved", changed: true });
  });

  it("ne modifie pas la classification automatique", async () => {
    const store = createStore();

    await reviewProviderProduct({
      repository: store.repository,
      providerProductId: "product-1",
      nextStatus: "approved",
      reviewedCategory: "frame",
    });

    expect(store.products[0]?.classification.category).toBe("motor");
  });

  it("stocke la catégorie validée", async () => {
    const store = createStore();

    await reviewProviderProduct({
      repository: store.repository,
      providerProductId: "product-1",
      nextStatus: "approved",
      reviewedCategory: "frame",
    });

    expect(store.products[0]?.reviewedCategory).toBe("frame");
  });

  it("rend approved avec même catégorie idempotent", async () => {
    const result = await reviewProviderProduct({
      repository: createStore(createProduct("approved", "motor")).repository,
      providerProductId: "product-1",
      nextStatus: "approved",
      reviewedCategory: "motor",
    });

    expect(result).toMatchObject({ changed: false, eventId: null });
  });

  it("traite approved avec catégorie différente comme changement", async () => {
    const store = createStore(createProduct("approved", "motor"));
    const result = await reviewProviderProduct({
      repository: store.repository,
      providerProductId: "product-1",
      nextStatus: "approved",
      reviewedCategory: "frame",
      clock: { now: () => secondDate },
    });

    expect(result.changed).toBe(true);
    expect(store.products[0]?.reviewedCategory).toBe("frame");
  });

  it("audite la catégorie validée précédente", async () => {
    const store = createStore(createProduct("approved", "motor"));

    await reviewProviderProduct({
      repository: store.repository,
      providerProductId: "product-1",
      nextStatus: "approved",
      reviewedCategory: "frame",
    });

    expect(store.events[0]?.previousReviewedCategory).toBe("motor");
  });

  it("audite la catégorie validée suivante", async () => {
    const store = createStore();

    await reviewProviderProduct({
      repository: store.repository,
      providerProductId: "product-1",
      nextStatus: "approved",
      reviewedCategory: "frame",
    });

    expect(store.events[0]?.nextReviewedCategory).toBe("frame");
  });

  it("préserve null pour pending vers rejected même si une catégorie est reçue", async () => {
    const store = createStore(createProduct("pending", null));

    await reviewProviderProduct({
      repository: store.repository,
      providerProductId: "product-1",
      nextStatus: "rejected",
      reviewedCategory: "motor",
    });

    expect(store.products[0]?.reviewStatus).toBe("rejected");
    expect(store.products[0]?.reviewedCategory).toBeNull();
  });

  it("préserve la catégorie validée pour approved vers pending malgré une autre catégorie reçue", async () => {
    const store = createStore(createProduct("approved", "frame"));

    await reviewProviderProduct({
      repository: store.repository,
      providerProductId: "product-1",
      nextStatus: "pending",
      reviewedCategory: "motor",
    });

    expect(store.products[0]?.reviewStatus).toBe("pending");
    expect(store.products[0]?.reviewedCategory).toBe("frame");
  });
});

describe("provider product review supplier URLs and images", () => {
  it("accepte une URL fournisseur https", () => {
    expect(normalizeProviderProductHttpUrl("https://example.invalid/item")).toBe(
      "https://example.invalid/item",
    );
  });

  it("accepte une URL fournisseur http", () => {
    expect(normalizeProviderProductHttpUrl("http://example.invalid/item")).toBe(
      "http://example.invalid/item",
    );
  });

  it("refuse javascript comme URL fournisseur", () => {
    expect(selectProviderProductSupplierUrl({
      affiliateUrl: "javascript:alert(1)",
      productUrl: null,
    })).toBeNull();
  });

  it("refuse data URL comme URL fournisseur", () => {
    expect(normalizeProviderProductHttpUrl("data:text/plain,unsafe")).toBeNull();
  });

  it("place l'image principale en premier", () => {
    expect(
      normalizeProviderProductImageUrls({
        mainImageUrl: "https://example.invalid/main.jpg",
        snapshotSmallImageUrls: ["https://example.invalid/secondary.jpg"],
      })[0],
    ).toBe("https://example.invalid/main.jpg");
  });

  it("conserve les images secondaires valides", () => {
    expect(
      normalizeProviderProductImageUrls({
        mainImageUrl: null,
        snapshotSmallImageUrls: ["https://example.invalid/secondary.jpg"],
      }),
    ).toEqual(["https://example.invalid/secondary.jpg"]);
  });

  it("déduplique les images", () => {
    expect(
      normalizeProviderProductImageUrls({
        mainImageUrl: "https://example.invalid/main.jpg",
        snapshotMainImageUrl: "https://example.invalid/main.jpg",
        snapshotSmallImageUrls: ["https://example.invalid/main.jpg"],
      }),
    ).toEqual(["https://example.invalid/main.jpg"]);
  });

  it("limite les images de manière déterministe", () => {
    const urls = normalizeProviderProductImageUrls({
      mainImageUrl: "https://example.invalid/0.jpg",
      snapshotSmallImageUrls: Array.from(
        { length: 12 },
        (_, index) => `https://example.invalid/${index + 1}.jpg`,
      ),
    });

    expect(urls).toHaveLength(8);
    expect(urls.at(-1)).toBe("https://example.invalid/7.jpg");
  });
});

describe("provider product review UI view models with media", () => {
  it("affiche la catégorie validée", () => {
    expect(
      createReviewQueueItemViewModel(createQueueItem({ reviewedCategory: "frame" }))
        .reviewedCategoryLabel,
    ).toBe("Frame");
  });

  it("affiche une catégorie validée absente", () => {
    expect(createReviewQueueItemViewModel(createQueueItem()).reviewedCategoryLabel).toBe(
      "Non définie",
    );
  });

  it("expose l'URL fournisseur sans raw payload", () => {
    const viewModel = createReviewQueueItemViewModel(createQueueItem());

    expect(viewModel.supplierUrl).toBe("https://s.click.aliexpress.com/e/_ANONYMIZED");
    expect(JSON.stringify(viewModel)).not.toContain("rawPayload");
  });

  it("expose les images sans snapshot brut", () => {
    const viewModel = createReviewProductViewModel({
      ...createQueueItem(),
      history: [],
    } satisfies ProviderProductReviewProduct);

    expect(viewModel.imageUrls).toEqual(["https://example.invalid/main.jpg"]);
    expect(JSON.stringify(viewModel)).not.toContain("snapshot");
  });
});

describe("provider product review action parsing and feedback", () => {
  it("parse approved avec catégorie valide", () => {
    expect(
      parseReviewActionFields({
        providerProductId: "product-1",
        nextStatus: "approved",
        reviewedCategory: "frame",
        note: "",
      }),
    ).toMatchObject({ nextStatus: "approved", reviewedCategory: "frame" });
  });

  it("parse approved sans catégorie pour feedback dédié", () => {
    expect(
      parseReviewActionFields({
        providerProductId: "product-1",
        nextStatus: "approved",
        reviewedCategory: "",
        note: "",
      })?.reviewedCategory,
    ).toBeNull();
  });

  it("refuse une catégorie invalide", () => {
    expect(
      parseReviewActionFields({
        providerProductId: "product-1",
        nextStatus: "approved",
        reviewedCategory: "unknown",
        note: "",
      }),
    ).toBeNull();
  });

  it("expose le feedback category-required", () => {
    expect(getReviewFeedbackMessage("category-required")).toBe(
      "Sélectionnez une catégorie avant d'approuver le produit.",
    );
  });
});
