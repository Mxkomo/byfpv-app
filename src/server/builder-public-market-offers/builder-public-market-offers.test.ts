import { describe, expect, it } from "vitest";
import {
  loadBuilderPublicMarketOffers,
  mapBuilderPublicMarketOfferRow,
  type BuilderPublicMarketOfferRow,
} from "./builder-public-market-offers";

function row(
  overrides: Partial<BuilderPublicMarketOfferRow> = {},
): BuilderPublicMarketOfferRow {
  return {
    offer_id: "11111111-1111-4111-8111-111111111111",
    target_type: "component",
    target_id: "22222222-2222-4222-8222-222222222222",
    offer_scope: "variant",
    provider_variant_id: "33333333-3333-4333-8333-333333333333",
    provider: "aliexpress",
    country_code: "FR",
    availability_status: "available",
    price_amount: "39.90",
    price_currency: "EUR",
    affiliate_url: "https://affiliate.example.test/offer",
    updated_at: new Date("2026-07-31T10:00:00.000Z"),
    target_is_active: true,
    ...overrides,
  };
}

describe("read model des offres publiques", () => {
  it("expose une offre d’annonce sans la transformer en prix de variante", () => {
    expect(
      mapBuilderPublicMarketOfferRow(
        row({ offer_scope: "listing", provider_variant_id: null }),
      ),
    ).toMatchObject({ scope: "listing" });
  });

  it("mappe une offre unitaire sans inventer les champs absents du schéma", () => {
    expect(mapBuilderPublicMarketOfferRow(row())).toEqual({
      id: "11111111-1111-4111-8111-111111111111",
      targetType: "component",
      targetId: "22222222-2222-4222-8222-222222222222",
      scope: "variant",
      provider: "aliexpress",
      market: "FR",
      currency: "EUR",
      priceCents: 3_990,
      originalPriceCents: null,
      shippingPriceCents: null,
      totalPriceCents: null,
      sellerName: null,
      availability: "in-stock",
      affiliateUrlAvailable: true,
      isActive: true,
      updatedAt: "2026-07-31T10:00:00.000Z",
    });
  });

  it("mappe une stack comme un bundle unique", () => {
    expect(
      mapBuilderPublicMarketOfferRow(
        row({
          target_type: "bundle",
          offer_scope: "catalog-item",
          provider_variant_id: null,
          price_amount: "94.90",
        }),
      ),
    ).toMatchObject({
      targetType: "bundle",
      priceCents: 9_490,
    });
  });

  it("mappe une stack avec une offre listing héritée de l’offre fournisseur brute", () => {
    expect(
      mapBuilderPublicMarketOfferRow(
        row({
          target_type: "bundle",
          offer_scope: "listing",
          provider_variant_id: null,
          price_amount: "94.90",
        }),
      ),
    ).toMatchObject({
      targetType: "bundle",
      scope: "listing",
      priceCents: 9_490,
    });
  });

  it("mappe une stack avec une offre de variante", () => {
    expect(
      mapBuilderPublicMarketOfferRow(
        row({
          target_type: "bundle",
          offer_scope: "variant",
          provider_variant_id: "33333333-3333-4333-8333-333333333333",
          price_amount: "94.90",
        }),
      ),
    ).toMatchObject({
      targetType: "bundle",
      scope: "variant",
      priceCents: 9_490,
    });
  });

  it("rejette une offre listing avec un provider_variant_id renseigné, quelle que soit la cible", () => {
    expect(() =>
      mapBuilderPublicMarketOfferRow(
        row({
          target_type: "bundle",
          offer_scope: "listing",
          provider_variant_id: "33333333-3333-4333-8333-333333333333",
        }),
      ),
    ).toThrow("Portée d’offre publique incohérente avec sa cible.");
  });

  it("rejette une offre catalog-item ciblant un composant", () => {
    expect(() =>
      mapBuilderPublicMarketOfferRow(
        row({
          target_type: "component",
          offer_scope: "catalog-item",
          provider_variant_id: null,
        }),
      ),
    ).toThrow("Portée d’offre publique incohérente avec sa cible.");
  });

  it("conserve les états prix absent, rupture et URL affiliée absente", () => {
    expect(
      mapBuilderPublicMarketOfferRow(
        row({
          price_amount: null,
          price_currency: null,
          availability_status: "unavailable",
          affiliate_url: null,
        }),
      ),
    ).toMatchObject({
      priceCents: null,
      availability: "out-of-stock",
      affiliateUrlAvailable: false,
    });
  });

  it("charge uniquement le marché demandé depuis le repository", async () => {
    const calls: string[] = [];
    const offers = await loadBuilderPublicMarketOffers({
      market: "FR",
      repository: {
        async loadForMarket(market) {
          calls.push(market);
          return [row()];
        },
        async loadRedirectSource() {
          return [];
        },
      },
    });
    expect(calls).toEqual(["FR"]);
    expect(offers).toHaveLength(1);
  });
});
