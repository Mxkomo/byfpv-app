import { beforeEach, describe, expect, it, vi } from "vitest";
import { createBuilderCatalogsFixture } from "../builder-test-fixtures";

const { loadBuilderCatalogs, getActiveMarketCountryCode, getBuilderPublicMarketOffersRuntime } =
  vi.hoisted(() => ({
    loadBuilderCatalogs: vi.fn(),
    getActiveMarketCountryCode: vi.fn(),
    getBuilderPublicMarketOffersRuntime: vi.fn(),
  }));

vi.mock("../load-builder-catalogs", () => ({ loadBuilderCatalogs }));
vi.mock("@/lib/market/market-server", () => ({ getActiveMarketCountryCode }));
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));
vi.mock("@/lib/supabase/client", () => ({ createClient: vi.fn() }));
vi.mock("@/server/builder-public-market-offers", () => ({
  loadBestBuilderPublicMarketOffers: vi.fn().mockResolvedValue({}),
}));
vi.mock("@/server/builder-public-market-offers/builder-public-market-offers-runtime", () => ({
  getBuilderPublicMarketOffersRuntime,
}));

describe("BuilderResultRoute config failure", () => {
  beforeEach(() => {
    loadBuilderCatalogs.mockReset().mockResolvedValue(createBuilderCatalogsFixture());
    getActiveMarketCountryCode.mockReset().mockResolvedValue("FR");
    getBuilderPublicMarketOffersRuntime.mockReset();
  });

  it("rend la page sans offres quand DATABASE_URL est absent", async () => {
    getBuilderPublicMarketOffersRuntime.mockImplementation(() => {
      throw new Error("DATABASE_URL serveur manquant.");
    });
    const { default: BuilderResultRoute } = await import("./page");

    const element = await BuilderResultRoute();

    expect(element.props.marketOffers).toEqual({});
  });
});
