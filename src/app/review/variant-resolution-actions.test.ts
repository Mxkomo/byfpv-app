import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  redirect: vi.fn((path: string) => {
    throw new Error(`redirect:${path}`);
  }),
  notFound: vi.fn(),
  revalidatePath: vi.fn(),
  getRuntime: vi.fn(),
  resolveVariant: vi.fn(),
  cancelResolution: vi.fn(),
  reviewProviderProduct: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  redirect: mocks.redirect,
  notFound: mocks.notFound,
}));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("@/server/provider-product-review/provider-product-review-errors", () => ({
  ProviderProductReviewError: class ProviderProductReviewError extends Error {},
}));
vi.mock("@/server/provider-product-review/provider-product-review-ui-access", () => ({
  ProviderProductReviewUiAccessError:
    class ProviderProductReviewUiAccessError extends Error {},
}));
vi.mock("@/server/provider-product-review/provider-product-review-runtime", () => ({
  getProviderProductReviewRuntime: mocks.getRuntime,
}));
vi.mock("@/server/provider-product-review/provider-product-review", () => ({
  reviewProviderProduct: mocks.reviewProviderProduct,
}));
vi.mock("@/server/provider-product-variants", () => {
  class ProviderProductVariantReviewResolutionError extends Error {}
  return {
    resolveProviderProductMotorVariant: mocks.resolveVariant,
    cancelProviderProductMotorVariantResolution: mocks.cancelResolution,
    ProviderProductVariantReviewResolutionError,
  };
});

import {
  cancelProviderProductVariantResolutionAction,
  resolveProviderProductVariantAction,
} from "./actions";

function form(values: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
}

describe("actions Review de résolution de variante", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getRuntime.mockReturnValue({
      variantReviewResolutionRepository: { name: "repository" },
    });
  });

  it("transmet uniquement la candidateKey validable côté serveur", async () => {
    mocks.resolveVariant.mockResolvedValue({ changed: true });
    const candidateKey = "motor-candidate-v1:1750:6:2207";

    await expect(
      resolveProviderProductVariantAction(
        form({ providerProductId: "product-1", candidateKey }),
      ),
    ).rejects.toThrow("redirect:/review/product-1?review=variant-resolved");

    expect(mocks.resolveVariant).toHaveBeenCalledWith({
      repository: { name: "repository" },
      providerProductId: "product-1",
      candidateKey,
    });
    expect(mocks.reviewProviderProduct).not.toHaveBeenCalled();
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/review/product-1");
  });

  it("expose le retour idempotent sans créer une autre décision", async () => {
    mocks.resolveVariant.mockResolvedValue({ changed: false });

    await expect(
      resolveProviderProductVariantAction(
        form({
          providerProductId: "product-1",
          candidateKey: "motor-candidate-v1:1750:6:2207",
        }),
      ),
    ).rejects.toThrow("redirect:/review/product-1?review=variant-unchanged");
  });

  it("annule la résolution sans modifier le statut Review", async () => {
    mocks.cancelResolution.mockResolvedValue({ changed: true });

    await expect(
      cancelProviderProductVariantResolutionAction(
        form({ providerProductId: "product-1" }),
      ),
    ).rejects.toThrow("redirect:/review/product-1?review=variant-cancelled");

    expect(mocks.cancelResolution).toHaveBeenCalledWith({
      repository: { name: "repository" },
      providerProductId: "product-1",
    });
    expect(mocks.reviewProviderProduct).not.toHaveBeenCalled();
  });
});
