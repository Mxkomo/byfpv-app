import { describe, expect, it } from "vitest";
import {
  getAllComponentMarketOffers,
  loadBuilderPublicMarketOffers,
  mapBuilderPublicMarketOfferRow,
  type BuilderPublicMarketOfferRow,
  type BuilderPublicMarketOffersRepository,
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
    external_product_id: "1005006201205529",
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
        async loadForTarget() {
          return [];
        },
      },
    });
    expect(calls).toEqual(["FR"]);
    expect(offers).toHaveLength(1);
  });
});

function repositoryWithOffers(
  rows: readonly BuilderPublicMarketOfferRow[],
): BuilderPublicMarketOffersRepository {
  return {
    async loadForMarket() {
      return [];
    },
    async loadRedirectSource() {
      return [];
    },
    async loadForTarget() {
      return rows;
    },
  };
}

describe("comparateur de prix multi-offres (getAllComponentMarketOffers)", () => {
  it("trie les offres actives par prix croissant", async () => {
    const cheap = row({
      offer_id: "11111111-1111-4111-8111-111111111111",
      external_product_id: "cheap",
      price_amount: "19.90",
    });
    const expensive = row({
      offer_id: "44444444-4444-4444-8444-444444444444",
      external_product_id: "expensive",
      price_amount: "59.90",
    });
    const mid = row({
      offer_id: "55555555-5555-4555-8555-555555555555",
      external_product_id: "mid",
      price_amount: "39.90",
    });

    const offers = await getAllComponentMarketOffers({
      repository: repositoryWithOffers([expensive, cheap, mid]),
      targetType: "component",
      targetId: "22222222-2222-4222-8222-222222222222",
      market: "FR",
    });

    expect(offers.map((offer) => offer.externalProductId)).toEqual([
      "cheap",
      "mid",
      "expensive",
    ]);
  });

  it("place les offres sans prix connu en dernier", async () => {
    const unknownPrice = row({
      offer_id: "11111111-1111-4111-8111-111111111111",
      external_product_id: "unknown-price",
      price_amount: null,
      price_currency: null,
    });
    const known = row({
      offer_id: "44444444-4444-4444-8444-444444444444",
      external_product_id: "known-price",
      price_amount: "39.90",
    });

    const offers = await getAllComponentMarketOffers({
      repository: repositoryWithOffers([unknownPrice, known]),
      targetType: "component",
      targetId: "22222222-2222-4222-8222-222222222222",
      market: "FR",
    });

    expect(offers.map((offer) => offer.externalProductId)).toEqual([
      "known-price",
      "unknown-price",
    ]);
  });

  it("exclut les offres dont la cible n'est plus active", async () => {
    const active = row({
      offer_id: "11111111-1111-4111-8111-111111111111",
      external_product_id: "active",
      target_is_active: true,
    });
    const withdrawn = row({
      offer_id: "44444444-4444-4444-8444-444444444444",
      external_product_id: "withdrawn",
      target_is_active: false,
    });

    const offers = await getAllComponentMarketOffers({
      repository: repositoryWithOffers([active, withdrawn]),
      targetType: "component",
      targetId: "22222222-2222-4222-8222-222222222222",
      market: "FR",
    });

    expect(offers.map((offer) => offer.externalProductId)).toEqual(["active"]);
  });

  it("expose provider, external_product_id, offer_scope, prix et lien affilié", async () => {
    const offers = await getAllComponentMarketOffers({
      repository: repositoryWithOffers([row()]),
      targetType: "component",
      targetId: "22222222-2222-4222-8222-222222222222",
      market: "FR",
    });

    expect(offers).toEqual([
      {
        id: "11111111-1111-4111-8111-111111111111",
        provider: "aliexpress",
        externalProductId: "1005006201205529",
        offerScope: "variant",
        priceAmount: "39.90",
        priceCurrency: "EUR",
        affiliateUrl: "https://affiliate.example.test/offer",
        availability: "in-stock",
      },
    ]);
  });
});
