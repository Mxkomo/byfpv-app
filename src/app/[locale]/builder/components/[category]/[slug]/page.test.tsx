import { beforeEach, describe, expect, it, vi } from "vitest";
import { createBuilderCatalogsFixture } from "../../../builder-test-fixtures";
import type { BuilderComponentDetail } from "../../../builder-component-detail";

vi.mock("next-intl/server", () => ({
  getLocale: vi.fn().mockResolvedValue("fr"),
  getTranslations: vi.fn().mockResolvedValue((key: string) => key),
}));

const {
  loadBuilderCatalogs,
  resolveBuilderComponentDetail,
  getActiveMarketCountryCode,
  loadBestMarketOffersSafely, loadAllTargetMarketOffersSafely,
} = vi.hoisted(() => ({
  loadBuilderCatalogs: vi.fn(),
  resolveBuilderComponentDetail: vi.fn(),
  getActiveMarketCountryCode: vi.fn(),
  loadBestMarketOffersSafely: vi.fn(),
    loadAllTargetMarketOffersSafely: vi.fn(),
}));

vi.mock("../../../load-builder-catalogs", () => ({ loadBuilderCatalogs }));
vi.mock("../../../builder-component-detail", () => ({ resolveBuilderComponentDetail }));
vi.mock("@/lib/market/market-server", () => ({ getActiveMarketCountryCode }));
// Partial: the page's own imports (builder-selection-adapters, ...) read the
// module's other exports now that Vitest resolves "@/" to the same file.
vi.mock("@/features/builder/builder-component-routes", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/features/builder/builder-component-routes")>()),
  isBuilderComponentRouteSlug: (value: string) =>
    ["frame", "propeller", "motor", "battery", "esc", "flight-controller",
      "radio-receiver", "video-transmitter", "gps-module", "buzzer",
      "fpv-camera", "video-antenna"].includes(value),
}));
vi.mock("@/features/builder/format-component-price", () => ({
  formatComponentPrice: (cents: number) => `${cents}`,
}));
vi.mock("@/features/builder/builder-public-market-offer", () => ({
  createBuilderPublicMarketOfferTargetKey: (type: string, id: string) => `${type}:${id}`,
}));
vi.mock("@/features/catalog/get-component-slug-alias", () => ({
  createActiveComponentSlugAliasRedirectPath: vi.fn(),
  resolveActiveComponentSlugAlias: vi.fn(),
}));
vi.mock("@/server/builder-public-market-offers", () => ({
  loadBestMarketOffersSafely,
  loadAllTargetMarketOffersSafely,
}));

const detail: BuilderComponentDetail = {
  categorySlug: "frame",
  displayCategorySlug: "frame",
  categoryLabel: "Frame",
  selectionRoute: "/builder/select/frame",
  componentId: "10000000-0000-4000-8000-000000000001",
  componentSlug: "byfpv-test-lab-frame",
  brand: "ByFPV Test Lab",
  model: "Frame",
  description: "Description",
  imageUrl: null,
  priceCents: 5990,
  weightGrams: 120,
  formattedWeight: "120 g",
  specificationRows: [],
};

describe("BuilderComponentDetailPage config failure", () => {
  beforeEach(() => {
    loadBuilderCatalogs.mockReset().mockResolvedValue(createBuilderCatalogsFixture());
    resolveBuilderComponentDetail.mockReset().mockReturnValue(detail);
    getActiveMarketCountryCode.mockReset().mockResolvedValue("FR");
    // The safe loaders log a failure and degrade to "no offers" themselves
    // (see load-market-offers-safely.test.ts); pages only pass it through.
    loadBestMarketOffersSafely.mockReset().mockResolvedValue({});
    loadAllTargetMarketOffersSafely.mockReset().mockResolvedValue([]);
  });

  it("rend la page sans planter quand les offres sont indisponibles", async () => {
    const { default: BuilderComponentDetailPage } = await import("./page");

    await expect(
      BuilderComponentDetailPage({
        params: Promise.resolve({ category: "frame", slug: detail.componentSlug }),
      }),
    ).resolves.toBeTruthy();
  });
});
