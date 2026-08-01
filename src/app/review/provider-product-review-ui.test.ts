import { describe, expect, it } from "vitest";
import {
  isProviderProductReviewUiEnabled,
  loadProviderProductReviewUiDatabaseConfig,
  ProviderProductReviewUiAccessError,
} from "../../server/provider-product-review/provider-product-review-ui-access";
import type {
  ProviderProductReviewProduct,
  ProviderProductReviewQueueItem,
} from "../../server/provider-product-review/provider-product-review-types";
import {
  createReviewProductViewModel,
  createReviewQueueItemViewModel,
  createReviewSpecDisplayRows,
  getRepositoryReviewStatusFilter,
  getReviewFeedbackMessage,
  parseReviewActionFields,
  parseReviewStatusFilter,
} from "./provider-product-review-ui";

const date = new Date("2026-07-15T08:00:00.000Z");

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
    imageUrls: ["https://example.invalid/product.jpg"],
    classification: {
      category: "motor",
      confidence: "high",
      score: 90,
      version: "rules-v1",
    },
    specExtraction: {
      id: "spec-1",
      category: "motor",
      extractorVersion: "spec-rules-v2",
      specs: { kv: { value: 1750, confidence: "high", evidence: "1750kv" } },
      extractedAt: date,
    },
    createdAt: date,
    updatedAt: date,
    ...overrides,
  };
}

function createProduct(
  overrides: Partial<ProviderProductReviewProduct> = {},
): ProviderProductReviewProduct {
  return {
    ...createQueueItem(),
    history: [],
    ...overrides,
  };
}

describe("provider product review UI feature gate and local access", () => {
  it("désactive l'UI sans feature gate", () => {
    expect(isProviderProductReviewUiEnabled({})).toBe(false);
  });

  it("active l'UI avec la feature gate exacte", () => {
    expect(
      isProviderProductReviewUiEnabled({
        PROVIDER_PRODUCT_REVIEW_UI_ENABLED: "1",
      }),
    ).toBe(true);
  });

  it("accepte une DB locale", () => {
    const config = loadProviderProductReviewUiDatabaseConfig({
      PROVIDER_PRODUCT_REVIEW_UI_ENABLED: "1",
      DATABASE_URL: "postgres://user:password@localhost:5432/byfpv",
    });

    expect(config.databaseUrl).toContain("localhost");
  });

  it("refuse une DB distante", () => {
    expect(() =>
      loadProviderProductReviewUiDatabaseConfig({
        PROVIDER_PRODUCT_REVIEW_UI_ENABLED: "1",
        DATABASE_URL: "postgres://user:password@example.com:5432/byfpv",
      }),
    ).toThrow(ProviderProductReviewUiAccessError);
  });
});

describe("provider product review UI filter parsing", () => {
  it("parse all", () => {
    expect(parseReviewStatusFilter(undefined)).toBe("all");
    expect(getRepositoryReviewStatusFilter("all")).toBeNull();
  });

  it("parse pending", () => {
    expect(parseReviewStatusFilter("pending")).toBe("pending");
  });

  it("parse approved", () => {
    expect(parseReviewStatusFilter("approved")).toBe("approved");
  });

  it("parse rejected", () => {
    expect(parseReviewStatusFilter("rejected")).toBe("rejected");
  });

  it("normalise un filtre invalide", () => {
    expect(parseReviewStatusFilter("deleted")).toBe("all");
  });
});

describe("provider product review UI spec display", () => {
  it("présente une spec numérique", () => {
    expect(
      createReviewSpecDisplayRows({ kv: { value: 1750 } })[0]?.value,
    ).toBe("1750");
  });

  it("présente une spec string", () => {
    expect(
      createReviewSpecDisplayRows({ protocol: { value: "elrs" } })[0]?.value,
    ).toBe("elrs");
  });

  it("présente une spec boolean", () => {
    expect(
      createReviewSpecDisplayRows({ selfPowered: { value: true } })[0]?.value,
    ).toBe("Oui");
  });

  it("présente un tableau", () => {
    expect(
      createReviewSpecDisplayRows({
        communicationInterfaces: { value: ["uart", "i2c"] },
      })[0]?.value,
    ).toBe("uart, i2c");
  });

  it("conserve confidence et evidence", () => {
    expect(
      createReviewSpecDisplayRows({
        kv: { value: 1750, confidence: "high", evidence: "1750kv" },
      })[0],
    ).toMatchObject({ confidence: "high", evidence: "1750kv" });
  });

  it("traite une structure inconnue sans crash", () => {
    expect(createReviewSpecDisplayRows({ nested: { unknown: {} } })[0]).toEqual({
      key: "nested",
      value: "Non disponible",
      confidence: null,
      evidence: null,
    });
  });
});

describe("provider product review UI queue view models", () => {
  it("rend la classification affichable", () => {
    expect(createReviewQueueItemViewModel(createQueueItem()).classificationCategory).toBe(
      "motor",
    );
  });

  it("indique une spec présente", () => {
    expect(createReviewQueueItemViewModel(createQueueItem()).hasSpecExtraction).toBe(
      true,
    );
  });

  it("indique une spec absente", () => {
    expect(
      createReviewQueueItemViewModel(
        createQueueItem({ specExtraction: null }),
      ).hasSpecExtraction,
    ).toBe(false);
  });

  it("affiche l'ambiguïté et les variantes Motor détectées", () => {
    const viewModel = createReviewProductViewModel(
      createProduct({
        variantResolution: {
          status: "ambiguous",
          candidates: [
            { kv: 2750, batteryCells: 4, motorSize: "2207" },
            { kv: 1750, batteryCells: 6, motorSize: "2207" },
          ],
          resolvedVariantId: null,
          resolvedCandidate: null,
        },
      }),
    );

    expect(viewModel.variantResolutionLabel).toBe("Ambiguë");
    expect(viewModel.variantCandidateLabels).toEqual([
      "2750KV — 4S — 2207",
      "1750KV — 6S — 2207",
    ]);
    expect(viewModel.variantCandidateSelectionEnabled).toBe(true);
    expect(viewModel.isMotorExtractionHistoricalOnly).toBe(true);
  });

  it("affiche le candidat résolu sans confondre cette voie avec un vrai SKU", () => {
    const selected = { kv: 1750, batteryCells: 6, motorSize: "2207" };
    const detectedCandidates = [
      { kv: 2750, batteryCells: 4, motorSize: "2207" },
      selected,
    ];
    const candidateViewModel = createReviewProductViewModel(
      createProduct({
        variantResolution: {
          status: "resolved",
          candidates: detectedCandidates,
          resolvedVariantId: null,
          resolvedCandidate: selected,
        },
      }),
    );
    const skuViewModel = createReviewProductViewModel(
      createProduct({
        variantResolution: {
          status: "resolved",
          candidates: detectedCandidates,
          resolvedVariantId: "provider-variant-1",
          resolvedCandidate: null,
        },
      }),
    );

    expect(candidateViewModel.variantResolutionLabel).toBe("Résolue");
    expect(candidateViewModel.resolvedVariantCandidateLabel).toBe(
      "1750KV — 6S — 2207",
    );
    expect(candidateViewModel.variantCandidates[1]?.isSelected).toBe(true);
    expect(candidateViewModel.variantCandidateSelectionEnabled).toBe(true);
    expect(skuViewModel.variantCandidateSelectionEnabled).toBe(false);
  });

  it("n'expose aucun raw payload dans le view model", () => {
    expect(JSON.stringify(createReviewProductViewModel(createProduct()))).not.toContain(
      "rawPayload",
    );
  });
});

describe("provider product review UI action parsing", () => {
  it("parse approved", () => {
    expect(
      parseReviewActionFields({
        providerProductId: "product-1",
        nextStatus: "approved",
        reviewedCategory: "motor",
        note: "",
      })?.nextStatus,
    ).toBe("approved");
  });

  it("parse rejected", () => {
    expect(
      parseReviewActionFields({
        providerProductId: "product-1",
        nextStatus: "rejected",
        reviewedCategory: "",
        note: "",
      })?.nextStatus,
    ).toBe("rejected");
  });

  it("parse pending", () => {
    expect(
      parseReviewActionFields({
        providerProductId: "product-1",
        nextStatus: "pending",
        reviewedCategory: "",
        note: "",
      })?.nextStatus,
    ).toBe("pending");
  });

  it("expose le feedback idempotent", () => {
    expect(getReviewFeedbackMessage("unchanged")).toBe(
      "Aucun changement nécessaire.",
    );
  });

  it("explique une source Frame devenue obsolète", () => {
    expect(getReviewFeedbackMessage("frame-source-stale")).toContain(
      "ne correspond plus aux données fournisseur courantes",
    );
  });

  it("refuse une entrée invalide", () => {
    expect(
      parseReviewActionFields({
        providerProductId: "product-1",
        nextStatus: "published",
        reviewedCategory: "",
        note: "",
      }),
    ).toBeNull();
  });
});
