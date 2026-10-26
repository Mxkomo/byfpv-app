import { describe, expect, it, vi } from "vitest";
import {
  getAllComponentMarketOffers,
  loadBuilderPublicMarketOfferRedirectSource,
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
      observedAt: null,
      packUnitCount: null,
      requiredUnitCount: 1,
    });
  });

  it("porte la date du dernier relevé de prix (current_observed_at), distincte de updated_at", () => {
    expect(
      mapBuilderPublicMarketOfferRow(
        row({ observed_at: new Date("2026-07-30T08:00:00.000Z") }),
      ).observedAt,
    ).toBe("2026-07-30T08:00:00.000Z");
  });

  it("porte le contenu du lot et la quantité dont un build a besoin (hélices, moteurs)", () => {
    expect(
      mapBuilderPublicMarketOfferRow(
        row({ pack_unit_count: 4, target_category: "propeller" }),
      ),
    ).toMatchObject({ packUnitCount: 4, requiredUnitCount: 4 });
    expect(
      mapBuilderPublicMarketOfferRow(row({ target_category: "motor" })),
    ).toMatchObject({ packUnitCount: null, requiredUnitCount: 4 });
    expect(
      mapBuilderPublicMarketOfferRow(row({ target_category: "frame" })),
    ).toMatchObject({ requiredUnitCount: 1 });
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

  it("rejette une offre dont la devise ne correspond pas au marché", () => {
    expect(() =>
      mapBuilderPublicMarketOfferRow(
        row({ country_code: "FR", price_currency: "USD" }),
      ),
    ).toThrow("Devise publique incohérente avec le marché.");
  });

  it("ignore une offre invalide isolément plutôt que de faire échouer tout le lot (régression du 2026-09-19 : une seule offre USD/FR a fait disparaître tous les prix du site)", async () => {
    const consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const validBefore = row({
      offer_id: "11111111-1111-4111-8111-111111111111",
      target_id: "22222222-2222-4222-8222-222222222222",
      external_product_id: "valid-before",
    });
    const invalid = row({
      offer_id: "44444444-4444-4444-8444-444444444444",
      target_id: "55555555-5555-4555-8555-555555555555",
      provider_variant_id: "66666666-6666-4666-8666-666666666666",
      external_product_id: "invalid-currency",
      price_currency: "USD",
    });
    const validAfter = row({
      offer_id: "77777777-7777-4777-8777-777777777777",
      target_id: "88888888-8888-4888-8888-888888888888",
      external_product_id: "valid-after",
    });

    const offers = await loadBuilderPublicMarketOffers({
      market: "FR",
      repository: {
        async loadForMarket() {
          return [validBefore, invalid, validAfter];
        },
        async loadRedirectSource() {
          return [];
        },
        async loadForTarget() {
          return [];
        },
      },
    });

    expect(offers.map((offer) => offer.id)).toEqual([
      validBefore.offer_id,
      validAfter.offer_id,
    ]);
    expect(consoleErrorSpy).toHaveBeenCalledWith(
      expect.stringContaining(invalid.offer_id),
      expect.any(Error),
    );

    consoleErrorSpy.mockRestore();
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

  it("écarte les offres en rupture (annonce retirée) : ni prix ni lien", async () => {
    const dead = row({
      offer_id: "11111111-1111-4111-8111-111111111111",
      external_product_id: "dead-listing",
      price_amount: "9.90",
      availability_status: "unavailable",
    });
    const live = row({
      offer_id: "44444444-4444-4444-8444-444444444444",
      external_product_id: "live-listing",
      price_amount: "39.90",
    });

    const offers = await getAllComponentMarketOffers({
      repository: repositoryWithOffers([dead, live]),
      targetType: "component",
      targetId: "22222222-2222-4222-8222-222222222222",
      market: "FR",
    });

    expect(offers.map((offer) => offer.externalProductId)).toEqual([
      "live-listing",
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
        packUnitCount: null,
        requiredUnitCount: 1,
      },
    ]);
  });
});

describe("offres non relues depuis plus de 7 jours : jamais proposées avec leur vieux prix", () => {
  const now = new Date("2026-10-26T12:00:00.000Z");
  const fresh = row({
    offer_id: "11111111-1111-4111-8111-111111111111",
    external_product_id: "fresh",
    observed_at: new Date("2026-10-25T05:00:00.000Z"),
  });
  const old = row({
    offer_id: "44444444-4444-4444-8444-444444444444",
    external_product_id: "old",
    observed_at: new Date("2026-10-18T11:00:00.000Z"),
  });
  const unknownReadDate = row({
    offer_id: "55555555-5555-4555-8555-555555555555",
    external_product_id: "unknown-read-date",
  });
  const repository: BuilderPublicMarketOffersRepository = {
    async loadForMarket() {
      return [fresh, old, unknownReadDate];
    },
    async loadRedirectSource(id) {
      return [fresh, old].filter((candidate) => candidate.offer_id === id);
    },
    async loadForTarget() {
      return [fresh, old, unknownReadDate];
    },
  };

  it("absentes du Builder, du catalogue et du comparateur ; une date inconnue est gardée", async () => {
    vi.useFakeTimers({ now });
    try {
      expect((await loadBuilderPublicMarketOffers({ repository, market: "FR" })).map((offer) => offer.id)).toEqual([
        fresh.offer_id,
        unknownReadDate.offer_id,
      ]);
      expect(
        (
          await getAllComponentMarketOffers({
            repository,
            targetType: "component",
            targetId: fresh.target_id,
            market: "FR",
          })
        ).map((offer) => offer.externalProductId),
      ).toEqual(expect.arrayContaining(["fresh", "unknown-read-date"]));
      expect(
        (
          await getAllComponentMarketOffers({
            repository,
            targetType: "component",
            targetId: fresh.target_id,
            market: "FR",
          })
        ).map((offer) => offer.externalProductId),
      ).not.toContain("old");
    } finally {
      vi.useRealTimers();
    }
  });

  it("jamais de redirection vers une annonce qu'on ne relit plus : traitée comme disparue", async () => {
    vi.useFakeTimers({ now });
    try {
      expect(
        (await loadBuilderPublicMarketOfferRedirectSource({ repository, offerId: old.offer_id }))?.availability,
      ).toBe("out-of-stock");
      expect(
        (await loadBuilderPublicMarketOfferRedirectSource({ repository, offerId: fresh.offer_id }))?.availability,
      ).not.toBe("out-of-stock");
    } finally {
      vi.useRealTimers();
    }
  });

  it("une relecture réussie la fait revenir d'elle-même", async () => {
    vi.useFakeTimers({ now });
    try {
      const reread = { ...old, observed_at: new Date("2026-10-26T10:41:00.000Z") };
      const offers = await loadBuilderPublicMarketOffers({
        repository: { ...repository, loadForMarket: async () => [reread] },
        market: "FR",
      });
      expect(offers.map((offer) => offer.id)).toEqual([old.offer_id]);
    } finally {
      vi.useRealTimers();
    }
  });
});
