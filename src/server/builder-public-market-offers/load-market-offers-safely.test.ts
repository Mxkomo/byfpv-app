import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("./builder-public-market-offers-runtime", () => ({
  getBuilderPublicMarketOffersRuntime: vi.fn(),
}));

import { getBuilderPublicMarketOffersRuntime } from "./builder-public-market-offers-runtime";
import {
  loadAllTargetMarketOffersSafely,
  loadBestMarketOffersSafely,
  MARKET_OFFERS_FAILURE_LOG_PREFIX,
} from "./load-market-offers-safely";
import type { BuilderPublicMarketOffersRepository } from "./builder-public-market-offers";

function repositoryReturning(
  rows: Awaited<ReturnType<BuilderPublicMarketOffersRepository["loadForMarket"]>>,
): BuilderPublicMarketOffersRepository {
  return {
    loadForMarket: vi.fn().mockResolvedValue(rows),
    loadRedirectSource: vi.fn().mockResolvedValue([]),
    loadForTarget: vi.fn().mockResolvedValue(rows),
  };
}

const offerRow = {
  offer_id: "11111111-1111-4111-8111-111111111111",
  target_type: "component" as const,
  target_id: "22222222-2222-4222-8222-222222222222",
  offer_scope: "listing" as const,
  provider_variant_id: null,
  provider: "aliexpress",
  external_product_id: "1005006201205529",
  country_code: "FR",
  availability_status: "unknown" as const,
  price_amount: "59.90",
  price_currency: "EUR",
  affiliate_url: "https://affiliate.example.test/offer",
  updated_at: new Date("2026-08-06T10:00:00.000Z"),
  target_is_active: true,
};

let consoleError: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  vi.mocked(getBuilderPublicMarketOffersRuntime).mockReset();
  consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  consoleError.mockRestore();
});

describe("loadBestMarketOffersSafely", () => {
  it("returns the best offer per target", async () => {
    vi.mocked(getBuilderPublicMarketOffersRuntime).mockReturnValue({
      repository: repositoryReturning([offerRow]),
    });

    const offers = await loadBestMarketOffersSafely("FR");

    expect(Object.values(offers)).toHaveLength(1);
    expect(consoleError).not.toHaveBeenCalled();
  });

  it("degrades to no prices on failure, but logs it with its market and cause", async () => {
    const failure = new Error("HTTP 414 URI Too Long");
    vi.mocked(getBuilderPublicMarketOffersRuntime).mockReturnValue({
      repository: {
        ...repositoryReturning([]),
        loadForMarket: vi.fn().mockRejectedValue(failure),
      },
    });

    const offers = await loadBestMarketOffersSafely("FR");

    expect(offers).toEqual({});
    expect(consoleError).toHaveBeenCalledTimes(1);
    const [message, cause] = consoleError.mock.calls[0]!;
    expect(message).toContain(MARKET_OFFERS_FAILURE_LOG_PREFIX);
    expect(message).toContain("market=FR");
    expect(cause).toBe(failure);
  });

  it("logs a runtime configuration failure too", async () => {
    vi.mocked(getBuilderPublicMarketOffersRuntime).mockImplementation(() => {
      throw new Error("Supabase env manquante");
    });

    expect(await loadBestMarketOffersSafely("FR")).toEqual({});
    expect(consoleError).toHaveBeenCalledTimes(1);
  });
});

describe("loadAllTargetMarketOffersSafely", () => {
  it("degrades to an empty list on failure and logs the target", async () => {
    vi.mocked(getBuilderPublicMarketOffersRuntime).mockReturnValue({
      repository: {
        ...repositoryReturning([]),
        loadForTarget: vi.fn().mockRejectedValue(new Error("boom")),
      },
    });

    const offers = await loadAllTargetMarketOffersSafely({
      targetType: "component",
      targetId: offerRow.target_id,
      market: "FR",
    });

    expect(offers).toEqual([]);
    expect(consoleError.mock.calls[0]?.[0]).toContain(
      `target=component:${offerRow.target_id}`,
    );
  });
});
