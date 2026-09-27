import { beforeEach, describe, expect, it, vi } from "vitest";
import { createBuilderCatalogsFixture } from "../builder-test-fixtures";

const { loadBuilderCatalogs, getActiveMarketCountryCode, loadBestMarketOffersSafely, loadAllTargetMarketOffersSafely } =
  vi.hoisted(() => ({
    loadBuilderCatalogs: vi.fn(),
    getActiveMarketCountryCode: vi.fn(),
    loadBestMarketOffersSafely: vi.fn(),
    loadAllTargetMarketOffersSafely: vi.fn(),
  }));

vi.mock("../load-builder-catalogs", () => ({ loadBuilderCatalogs }));
vi.mock("@/lib/market/market-server", () => ({ getActiveMarketCountryCode }));
vi.mock("@/server/builder-public-market-offers", () => ({
  loadBestMarketOffersSafely,
  loadAllTargetMarketOffersSafely,
}));

describe("BuilderCompareRoutePage config failure", () => {
  beforeEach(() => {
    loadBuilderCatalogs.mockReset().mockResolvedValue(createBuilderCatalogsFixture());
    getActiveMarketCountryCode.mockReset().mockResolvedValue("FR");
    // The safe loaders log a failure and degrade to "no offers" themselves
    // (see load-market-offers-safely.test.ts); pages only pass it through.
    loadBestMarketOffersSafely.mockReset().mockResolvedValue({});
    loadAllTargetMarketOffersSafely.mockReset().mockResolvedValue([]);
  });

  it("rend la page sans offres quand les offres sont indisponibles", async () => {
    const { default: BuilderCompareRoutePage } = await import("./page");

    const element = await BuilderCompareRoutePage();

    expect(element.props.marketOffers).toEqual({});
  });
});
