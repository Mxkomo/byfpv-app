import { beforeEach, describe, expect, it, vi } from "vitest";
import type { BuilderPublicMarketOfferRow } from "../../../../server/builder-public-market-offers/builder-public-market-offers";
import { createPublicMarketOfferRedirectHandler } from "./public-market-offer-redirect-handler";

const { getBuilderPublicMarketOffersRuntime, getActiveMarketCountryCode } = vi.hoisted(() => ({
  getBuilderPublicMarketOffersRuntime: vi.fn(),
  getActiveMarketCountryCode: vi.fn(),
}));

vi.mock(
  "../../../../server/builder-public-market-offers/builder-public-market-offers-runtime",
  () => ({ getBuilderPublicMarketOffersRuntime }),
);
vi.mock("../../../../lib/market/market-server", () => ({ getActiveMarketCountryCode }));

const offerId = "11111111-1111-4111-8111-111111111111";

function row(
  overrides: Partial<BuilderPublicMarketOfferRow> = {},
): BuilderPublicMarketOfferRow {
  return {
    offer_id: offerId,
    target_type: "component",
    target_id: "22222222-2222-4222-8222-222222222222",
    offer_scope: "variant",
    provider_variant_id: "33333333-3333-4333-8333-333333333333",
    provider: "aliexpress",
    external_product_id: "1005006201205529",
    country_code: "FR",
    availability_status: "available",
    price_amount: "39.90",
    price_currency: "EUR",
    affiliate_url: "https://s.click.example.test/affiliate",
    updated_at: new Date("2026-07-31T10:00:00.000Z"),
    target_is_active: true,
    ...overrides,
  };
}

function handler(
  rows: BuilderPublicMarketOfferRow[],
  market: "FR" | "DE" = "FR",
  affiliateRedirectsEnabled = true,
) {
  return createPublicMarketOfferRedirectHandler({
    affiliateRedirectsEnabled,
    repository: {
      async loadForMarket() {
        return [];
      },
      async loadRedirectSource(id) {
        return id === offerId ? rows : [];
      },
      async loadForTarget() {
        return [];
      },
    },
    async getMarket() {
      return market;
    },
  });
}

describe("GET /out/offer/[offerId]", () => {
  it("hors production, ne suit jamais le lien affilié : page neutre, hôte seul", async () => {
    const response = await handler(
      [row({ affiliate_url: "https://s.click.aliexpress.com/e/_oSecret" })],
      "FR",
      false,
    )({ offerId });

    expect(response.status).toBe(200);
    expect(response.headers.get("location")).toBeNull();
    const body = await response.text();
    expect(body).toContain("s.click.aliexpress.com");
    expect(body).not.toContain("_oSecret");
  });

  it("hors production, les refus restent les mêmes (offre retirée : 410)", async () => {
    const response = await handler(
      [row({ availability_status: "unavailable" })],
      "FR",
      false,
    )({ offerId });
    expect(response.status).toBe(410);
  });

  it.each(["http://merchant.test/offer", "https://merchant.test/offer"])(
    "redirige une offre active vers une URL %s",
    async (affiliateUrl) => {
      const result = await handler([row({ affiliate_url: affiliateUrl })])({
        offerId,
      });
      expect(result.status).toBe(307);
      expect(result.headers.get("location")).toBe(affiliateUrl);
      expect(result.headers.get("cache-control")).toBe("no-store");
    },
  );

  it("refuse une offre inconnue, un autre marché et une cible retirée", async () => {
    await expect(handler([])({ offerId })).resolves.toMatchObject({ status: 404 });
    await expect(handler([row()], "DE")({ offerId })).resolves.toMatchObject({
      status: 404,
    });
    await expect(
      handler([row({ target_is_active: false })])({ offerId }),
    ).resolves.toMatchObject({ status: 410 });
    await expect(
      handler([
        row({
          target_type: "bundle",
          offer_scope: "catalog-item",
          provider_variant_id: null,
          target_is_active: false,
        }),
      ])({ offerId }),
    ).resolves.toMatchObject({ status: 410 });
  });

  it("refuse une offre retirée, une URL absente et les protocoles dangereux", async () => {
    await expect(
      handler([row({ availability_status: "unavailable" })])({ offerId }),
    ).resolves.toMatchObject({ status: 410 });

    for (const affiliateUrl of [
      null,
      "javascript:alert(1)",
      "data:text/html,unsafe",
    ]) {
      await expect(
        handler([row({ affiliate_url: affiliateUrl })])({ offerId }),
      ).resolves.toMatchObject({ status: 404 });
    }
  });

  it("ignore toute URL fournie par l'appelant et n'expose aucun secret", async () => {
    const result = await handler([row()])({ offerId });
    expect(result.headers.get("location")).toBe(
      "https://s.click.example.test/affiliate",
    );
    expect(await result.text()).not.toMatch(
      /ALIEXPRESS_APP_SECRET|ALIEXPRESS_APP_KEY|ALIEXPRESS_TRACKING_ID/,
    );
  });
});

describe("GET handler config failure", () => {
  beforeEach(() => {
    getBuilderPublicMarketOffersRuntime.mockReset();
  });

  it("répond 404 sans planter quand DATABASE_URL est absent", async () => {
    getBuilderPublicMarketOffersRuntime.mockImplementation(() => {
      throw new Error("DATABASE_URL serveur manquant.");
    });
    const { GET } = await import("./route");

    const result = await GET(new Request("https://byfpv.test/out/offer/1"), {
      params: Promise.resolve({ offerId }),
    });

    expect(result.status).toBe(404);
  });
});
