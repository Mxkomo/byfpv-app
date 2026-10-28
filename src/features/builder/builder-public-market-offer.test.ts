import { describe, expect, it } from "vitest";
import {
  createBuilderPublicMarketOfferPath,
  getBuilderPublicMarketOfferPurchase,
  isBuilderPublicMarketOfferPriceFresh,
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

describe("offres vendues par lot (hélices, moteurs)", () => {
  const lot = (id: string, priceCents: number, packUnitCount: number | null) =>
    offer({ id, scope: "listing", priceCents, packUnitCount, requiredUnitCount: 4 });

  it("préfère un lot au contenu connu à un lot moins cher mais inconnu", () => {
    expect(
      selectBestBuilderPublicMarketOffer({
        offers: [lot("unknown", 200, null), lot("known", 450, 4)],
        market: "FR",
        currency: "EUR",
      })?.id,
    ).toBe("known");
  });

  it("compare ce que coûtent les 4 pièces du build, pas le prix du lot", () => {
    // 1 paire à 2,00 € : 2 lots = 4,00 € ; 2 paires à 3,00 € : 1 lot = 3,00 €.
    expect(
      selectBestBuilderPublicMarketOffer({
        offers: [lot("one-pair", 200, 2), lot("two-pairs", 300, 4)],
        market: "FR",
        currency: "EUR",
      })?.id,
    ).toBe("two-pairs");
  });

  it("décrit l'achat : lots connus, lot inconnu, pièce unique", () => {
    expect(getBuilderPublicMarketOfferPurchase(lot("a", 300, 4))).toEqual({
      kind: "packs",
      packUnitCount: 4,
      packCount: 1,
      costCents: 300,
    });
    expect(getBuilderPublicMarketOfferPurchase(lot("b", 1_500, 1))).toEqual({
      kind: "packs",
      packUnitCount: 1,
      packCount: 4,
      costCents: 6_000,
    });
    expect(getBuilderPublicMarketOfferPurchase(lot("c", 300, null))).toEqual({
      kind: "unverified-pack",
      lotPriceCents: 300,
    });
    expect(getBuilderPublicMarketOfferPurchase(offer({ priceCents: 5_000 }))).toEqual({
      kind: "single",
      costCents: 5_000,
    });
    expect(getBuilderPublicMarketOfferPurchase(offer({ priceCents: null }))).toBeNull();
  });
});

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

  // Promis par la page « Fonctionnement du comparateur » (art. D111-7) :
  // le lien affilié n'entre pas dans le classement.
  it("ne favorise jamais une offre parce qu'elle est affiliée", () => {
    const rank = (offers: BuilderPublicMarketOffer[]) =>
      selectBestBuilderPublicMarketOffer({ offers, market: "FR", currency: "EUR" })?.id;

    expect(
      rank([
        offer({ id: "affiliee", priceCents: 1_200 }),
        offer({ id: "sans-lien", priceCents: 1_000, affiliateUrlAvailable: false }),
      ]),
    ).toBe("sans-lien");
    // À égalité, seule la date départage, dans les deux ordres.
    const affiliated = offer({ id: "affiliee", updatedAt: "2026-07-30T10:00:00.000Z" });
    const withoutLink = offer({
      id: "sans-lien",
      affiliateUrlAvailable: false,
      updatedAt: "2026-07-31T10:00:00.000Z",
    });
    expect(rank([affiliated, withoutLink])).toBe("sans-lien");
    expect(rank([withoutLink, affiliated])).toBe("sans-lien");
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

describe("fraîcheur du prix d'une offre", () => {
  const now = new Date("2026-10-26T12:00:00.000Z");

  it("frais jusqu'à 7 jours après le dernier relevé réussi", () => {
    expect(isBuilderPublicMarketOfferPriceFresh(offer({ observedAt: "2026-10-26T06:00:00.000Z" }), now)).toBe(true);
    expect(isBuilderPublicMarketOfferPriceFresh(offer({ observedAt: "2026-10-19T12:00:00.000Z" }), now)).toBe(true);
    expect(isBuilderPublicMarketOfferPriceFresh(offer({ observedAt: "2026-10-19T11:59:00.000Z" }), now)).toBe(false);
  });

  it("jamais frais sans date de relevé (updatedAt ne compte pas)", () => {
    expect(isBuilderPublicMarketOfferPriceFresh(offer({ observedAt: null }), now)).toBe(false);
    expect(isBuilderPublicMarketOfferPriceFresh(offer({ updatedAt: "2026-10-26T06:00:00.000Z" }), now)).toBe(false);
    expect(isBuilderPublicMarketOfferPriceFresh(null, now)).toBe(false);
  });
});
