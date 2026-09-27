import { describe, expect, it } from "vitest";
import {
  createBuilderPublicMarketOfferPath,
  isBuilderPublicMarketOfferIndicativeOnly,
  selectBestBuilderPublicMarketOffer,
  type BuilderPublicMarketOffer,
} from "./builder-public-market-offer";

function offer(
  overrides: Partial<BuilderPublicMarketOffer> = {},
): BuilderPublicMarketOffer {
  return {
    id: "11111111-1111-4111-8111-111111111111",
    targetType: "component",
    targetId: "22222222-2222-4222-8222-222222222222",
    scope: "variant",
    provider: "aliexpress",
    market: "FR",
    currency: "EUR",
    priceCents: 1_000,
    originalPriceCents: null,
    shippingPriceCents: null,
    totalPriceCents: null,
    sellerName: null,
    availability: "in-stock",
    affiliateUrlAvailable: true,
    isActive: true,
    updatedAt: "2026-07-31T10:00:00.000Z",
    ...overrides,
  };
}

describe("offres marchandes publiques du Builder", () => {
  it("sélectionne l'offre active du bon marché et de la bonne devise", () => {
    const expected = offer();
    expect(
      selectBestBuilderPublicMarketOffer({
        offers: [
          offer({ id: "inactive", isActive: false, priceCents: 1 }),
          offer({ id: "wrong-market", market: "DE", priceCents: 1 }),
          offer({ id: "wrong-currency", currency: "PLN", priceCents: 1 }),
          expected,
        ],
        market: "FR",
        currency: "EUR",
      }),
    ).toEqual(expected);
  });

  it("préfère une offre disponible, au prix connu et au total le plus faible", () => {
    const best = offer({
      id: "best",
      priceCents: 900,
      shippingPriceCents: 50,
      totalPriceCents: 950,
    });
    expect(
      selectBestBuilderPublicMarketOffer({
        offers: [
          offer({ id: "unknown-price", priceCents: null }),
          offer({ id: "out", availability: "out-of-stock", priceCents: 1 }),
          offer({
            id: "expensive-shipping",
            priceCents: 800,
            shippingPriceCents: 300,
            totalPriceCents: 1_100,
          }),
          best,
        ],
        market: "FR",
        currency: "EUR",
      })?.id,
    ).toBe("best");
  });

  it("ne retient jamais une offre en rupture, même si c'est la seule", () => {
    expect(
      selectBestBuilderPublicMarketOffer({
        offers: [offer({ id: "dead", availability: "out-of-stock", priceCents: 500 })],
        market: "FR",
        currency: "EUR",
      }),
    ).toBeNull();
  });

  it("préfère une offre exacte à une annonce moins chère", () => {
    expect(
      selectBestBuilderPublicMarketOffer({
        offers: [
          offer({
            id: "listing",
            scope: "listing",
            priceCents: 100,
          }),
          offer({ id: "variant", priceCents: 2_000 }),
        ],
        market: "FR",
        currency: "EUR",
      })?.id,
    ).toBe("variant");
  });

  it("départage un prix égal par la date la plus récente", () => {
    expect(
      selectBestBuilderPublicMarketOffer({
        offers: [
          offer({ id: "old", updatedAt: "2026-07-30T10:00:00.000Z" }),
          offer({ id: "new", updatedAt: "2026-07-31T10:00:00.000Z" }),
        ],
        market: "FR",
        currency: "EUR",
      })?.id,
    ).toBe("new");
  });

  it("n'invente ni livraison ni CTA affilié", () => {
    const withoutAffiliate = offer({
      shippingPriceCents: null,
      totalPriceCents: null,
      affiliateUrlAvailable: false,
    });
    expect(withoutAffiliate.totalPriceCents).toBeNull();
    expect(createBuilderPublicMarketOfferPath(withoutAffiliate)).toBeNull();
    expect(createBuilderPublicMarketOfferPath(offer())).toBe(
      "/out/offer/11111111-1111-4111-8111-111111111111",
    );
  });
});

describe("isBuilderPublicMarketOfferIndicativeOnly", () => {
  const base: BuilderPublicMarketOffer = {
    id: "offer-1",
    targetType: "component",
    targetId: "component-1",
    scope: "listing",
    provider: "wrekd",
    market: "FR",
    currency: "EUR",
    priceCents: 783,
    originalPriceCents: null,
    shippingPriceCents: null,
    totalPriceCents: null,
    sellerName: null,
    availability: "unknown",
    affiliateUrlAvailable: false,
    isActive: true,
    updatedAt: "2026-09-19T00:00:00.000Z",
  };

  it("is true for a proposable, priced offer without a merchant link (Cherry II MMCX)", () => {
    expect(isBuilderPublicMarketOfferIndicativeOnly(base)).toBe(true);
  });

  it("is false when the offer has a link, no price, is out of stock or inactive, or is missing", () => {
    expect(isBuilderPublicMarketOfferIndicativeOnly({ ...base, affiliateUrlAvailable: true })).toBe(false);
    expect(isBuilderPublicMarketOfferIndicativeOnly({ ...base, priceCents: null })).toBe(false);
    expect(isBuilderPublicMarketOfferIndicativeOnly({ ...base, availability: "out-of-stock" })).toBe(false);
    expect(isBuilderPublicMarketOfferIndicativeOnly({ ...base, isActive: false })).toBe(false);
    expect(isBuilderPublicMarketOfferIndicativeOnly(null)).toBe(false);
  });
});
