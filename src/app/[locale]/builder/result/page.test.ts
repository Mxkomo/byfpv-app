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
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));
vi.mock("@/lib/supabase/client", () => ({ createClient: vi.fn() }));
vi.mock("@/server/builder-public-market-offers", () => ({
  loadBestMarketOffersSafely,
  loadAllTargetMarketOffersSafely,
}));

describe("BuilderResultRoute config failure", () => {
  beforeEach(() => {
    loadBuilderCatalogs.mockReset().mockResolvedValue(createBuilderCatalogsFixture());
    getActiveMarketCountryCode.mockReset().mockResolvedValue("FR");
    // The safe loaders log a failure and degrade to "no offers" themselves
    // (see load-market-offers-safely.test.ts); pages only pass it through.
    loadBestMarketOffersSafely.mockReset().mockResolvedValue({});
    loadAllTargetMarketOffersSafely.mockReset().mockResolvedValue([]);
  });

  it("rend la page sans offres quand les offres sont indisponibles", async () => {
    const { default: BuilderResultRoute } = await import("./page");

    const element = await BuilderResultRoute();

    expect(element.props.marketOffers).toEqual({});
  });
});
