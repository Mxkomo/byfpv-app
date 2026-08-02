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
  getReviewProduct: vi.fn(),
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
  getProviderProductReviewProduct: mocks.getReviewProduct,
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
  changeProviderProductReviewStatusAction,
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

function frameReviewProduct(sourceSnapshotId = "snapshot-2") {
  return {
    id: "provider-frame-1",
    title: "Mark4 frame 5 inch wheelbase 225 mm",
    reviewStatus: "pending",
    reviewedCategory: null,
    sourceSnapshotId,
    classification: {
      category: "frame",
      confidence: "high",
      score: 90,
      version: "rules-v3",
    },
    specExtraction: {
      id: "canonical-frame-1",
      category: "frame",
      extractorVersion: "spec-rules-v3",
      extractionOrigin: "structured-source",
      specs: {},
      extractedAt: new Date("2026-08-01T00:00:00Z"),
    },
    publication: null,
  };
}

describe("action Review d’approbation Frame", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getReviewProduct.mockResolvedValue(frameReviewProduct());
    mocks.getRuntime.mockReturnValue({
      repository: { name: "review-repository" },
      structuredSpecSourceRepository: {
        getSource: vi.fn().mockResolvedValue({
          category: "frame",
          sourceSnapshotId: "snapshot-2",
          currentExtractionId: "canonical-frame-1",
        }),
      },
      frameCommercialConfigurationResolutionRepository: {
        getCurrentResolution: vi.fn().mockResolvedValue(null),
      },
    });
    mocks.reviewProviderProduct.mockResolvedValue({ changed: true });
  });

  it("allows a fresh canonical Frame source", async () => {
    await expect(
      changeProviderProductReviewStatusAction(
        form({
          providerProductId: "provider-frame-1",
          nextStatus: "approved",
          reviewedCategory: "frame",
          note: "",
        }),
      ),
    ).rejects.toThrow("redirect:/review/provider-frame-1?review=updated");

    expect(mocks.reviewProviderProduct).toHaveBeenCalledOnce();
  });

  it("refuses a direct approval call when the provider snapshot changed", async () => {
    const runtime = mocks.getRuntime();
    runtime.structuredSpecSourceRepository.getSource.mockResolvedValue({
      category: "frame",
      sourceSnapshotId: "snapshot-1",
      currentExtractionId: "canonical-frame-1",
    });

    await expect(
      changeProviderProductReviewStatusAction(
        form({
          providerProductId: "provider-frame-1",
          nextStatus: "approved",
          reviewedCategory: "frame",
        }),
      ),
    ).rejects.toThrow(
      "redirect:/review/provider-frame-1?review=frame-source-stale",
    );

    expect(mocks.reviewProviderProduct).not.toHaveBeenCalled();
  });

  it.each([
    ["missing", null],
    [
      "wrong category",
      {
        ...frameReviewProduct().specExtraction,
        category: "motor",
      },
    ],
    [
      "automatic origin",
      {
        ...frameReviewProduct().specExtraction,
        extractionOrigin: "automatic",
      },
    ],
  ])("refuses direct approval with a %s canonical extraction", async (_label, extraction) => {
    mocks.getReviewProduct.mockResolvedValue({
      ...frameReviewProduct(),
      specExtraction: extraction,
    });

    await expect(
      changeProviderProductReviewStatusAction(
        form({
          providerProductId: "provider-frame-1",
          nextStatus: "approved",
          reviewedCategory: "frame",
        }),
      ),
    ).rejects.toThrow("redirect:/review/provider-frame-1?review=error");

    expect(mocks.reviewProviderProduct).not.toHaveBeenCalled();
  });

  it("refuses direct approval when the Frame listing is ambiguous", async () => {
    mocks.getReviewProduct.mockResolvedValue({
      ...frameReviewProduct(),
      title: "Frame 3 inch / 5 inch true-X deadcat",
    });

    await expect(
      changeProviderProductReviewStatusAction(
        form({
          providerProductId: "provider-frame-1",
          nextStatus: "approved",
          reviewedCategory: "frame",
        }),
      ),
    ).rejects.toThrow("redirect:/review/provider-frame-1?review=error");

    expect(mocks.reviewProviderProduct).not.toHaveBeenCalled();
  });

  it("refuses direct Frame approval for DC plus Wide X", async () => {
    mocks.getReviewProduct.mockResolvedValue({
      ...frameReviewProduct(),
      title:
        "Kit de cadre GEPRC Mark5 O4 Air Unit Pro DC Wide X Arm 5 pouces",
    });

    await expect(
      changeProviderProductReviewStatusAction(
        form({
          providerProductId: "provider-frame-1",
          nextStatus: "approved",
          reviewedCategory: "frame",
        }),
      ),
    ).rejects.toThrow("redirect:/review/provider-frame-1?review=error");

    expect(mocks.reviewProviderProduct).not.toHaveBeenCalled();
  });

  it("allows commercial ambiguity only when source links the fresh resolution event", async () => {
    const runtime = mocks.getRuntime();
    mocks.getReviewProduct.mockResolvedValue({
      ...frameReviewProduct(),
      title: "GEPRC Mark5 DC Wide X 5 inch frame",
    });
    const resolution = {
      providerProductId: "provider-frame-1",
      selectedConfiguration: "wide-x",
      detectedConfigurations: ["dc", "wide-x"],
      sourceSnapshotId: "snapshot-2",
      analyzerVersion: "frame-commercial-config-v1",
      revision: 1,
      createdBy: "review-manual-frame-configuration",
      createdAt: new Date("2026-08-02T00:00:00Z"),
      updatedAt: new Date("2026-08-02T00:00:00Z"),
      currentEvent: {
        id: "frame-resolution-event-1",
        providerProductId: "provider-frame-1",
        selectedConfiguration: "wide-x",
        detectedConfigurations: ["dc", "wide-x"],
        sourceSnapshotId: "snapshot-2",
        analyzerVersion: "frame-commercial-config-v1",
        revision: 1,
        createdBy: "review-manual-frame-configuration",
        createdAt: new Date("2026-08-02T00:00:00Z"),
      },
    };
    runtime.frameCommercialConfigurationResolutionRepository.getCurrentResolution
      .mockResolvedValue(resolution);
    runtime.structuredSpecSourceRepository.getSource.mockResolvedValue({
      category: "frame",
      sourceSnapshotId: "snapshot-2",
      currentExtractionId: "canonical-frame-1",
      frameConfigurationResolutionEventId: "frame-resolution-event-1",
    });

    await expect(
      changeProviderProductReviewStatusAction(
        form({
          providerProductId: "provider-frame-1",
          nextStatus: "approved",
          reviewedCategory: "frame",
        }),
      ),
    ).rejects.toThrow("redirect:/review/provider-frame-1?review=updated");
    expect(mocks.reviewProviderProduct).toHaveBeenCalledOnce();
  });

  it("refuses a source linked to an older commercial resolution event", async () => {
    const runtime = mocks.getRuntime();
    mocks.getReviewProduct.mockResolvedValue({
      ...frameReviewProduct(),
      title: "GEPRC Mark5 DC Wide X 5 inch frame",
    });
    const currentEvent = {
      id: "frame-resolution-event-2",
      providerProductId: "provider-frame-1",
      selectedConfiguration: "dc",
      detectedConfigurations: ["dc", "wide-x"],
      sourceSnapshotId: "snapshot-2",
      analyzerVersion: "frame-commercial-config-v1",
      revision: 2,
      createdBy: "review-manual-frame-configuration",
      createdAt: new Date("2026-08-02T01:00:00Z"),
    };
    runtime.frameCommercialConfigurationResolutionRepository.getCurrentResolution
      .mockResolvedValue({
        ...currentEvent,
        updatedAt: currentEvent.createdAt,
        currentEvent,
      });
    runtime.structuredSpecSourceRepository.getSource.mockResolvedValue({
      category: "frame",
      sourceSnapshotId: "snapshot-2",
      currentExtractionId: "canonical-frame-1",
      frameConfigurationResolutionEventId: "frame-resolution-event-1",
    });

    await expect(
      changeProviderProductReviewStatusAction(
        form({
          providerProductId: "provider-frame-1",
          nextStatus: "approved",
          reviewedCategory: "frame",
        }),
      ),
    ).rejects.toThrow("redirect:/review/provider-frame-1?review=error");
    expect(mocks.reviewProviderProduct).not.toHaveBeenCalled();
  });

  it("preserves the existing Motor approval path", async () => {
    await expect(
      changeProviderProductReviewStatusAction(
        form({
          providerProductId: "provider-motor-1",
          nextStatus: "approved",
          reviewedCategory: "motor",
        }),
      ),
    ).rejects.toThrow("redirect:/review/provider-motor-1?review=updated");

    expect(mocks.getReviewProduct).not.toHaveBeenCalled();
    expect(mocks.reviewProviderProduct).toHaveBeenCalledOnce();
  });
});
