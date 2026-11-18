import { describe, expect, it } from "vitest";
import type { AliExpressSkuListing, AliExpressSkuVariant } from "../aliexpress/aliexpress-sku";
import { type AuditOffer, diagnoseOutlier, findPriceOutliers, median } from "./offer-price-outliers";
import type { VariantItem } from "./variant-axes";

const offer = (overrides: Partial<AuditOffer>): AuditOffer => ({
  kind: "component",
  slug: "dji-o4-air-unit-pro",
  externalProductId: "1",
  offerScope: "listing",
  skuId: null,
  price: 360,
  packUnitCount: null,
  availability: "unknown",
  ...overrides,
});
const variant = (skuId: string, label: string, salePrice: string): AliExpressSkuVariant => ({
  skuId, properties: { Color: label }, label, salePrice, originalPrice: null, currency: "EUR", taxRate: null, imageUrl: null,
});
const listing = (title: string, variants: AliExpressSkuVariant[]): AliExpressSkuListing => ({ productId: "x", title, imageUrl: null, storeName: null, variants });
const o4Pro: VariantItem = { category: "digital-vtx-system", brand: "DJI", model: "O4 Air Unit Pro", specifications: {} };

describe("offres dont le prix s'écarte de la médiane des autres offres de la fiche", () => {
  it("médiane paire et impaire", () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 2, 3])).toBe(2.5);
  });

  it("signale l'O4 Pro à 179,39 € face à des offres autour de 360 €, pas les autres", () => {
    const offers = [offer({ externalProductId: "a", price: 179.39 }), offer({ externalProductId: "b", price: 363.39 }), offer({ externalProductId: "c", price: 355 })];
    const outliers = findPriceOutliers(offers);
    expect(outliers.map((outlier) => outlier.offer.externalProductId)).toEqual(["a"]);
    expect(outliers[0]!.deviation).toBeCloseTo(179.39 / 359.195 - 1, 3);
  });

  it("compare au prix unitaire quand le lot est connu", () => {
    const motors = [
      offer({ slug: "xing2", externalProductId: "lot4", price: 88, packUnitCount: 4 }),
      offer({ slug: "xing2", externalProductId: "one", price: 21.59 }),
      offer({ slug: "xing2", externalProductId: "two", price: 22.79 }),
      offer({ slug: "xing2", externalProductId: "three", price: 24.39 }),
      offer({ slug: "xing2", externalProductId: "lot4b", price: 111.39 }),
    ];
    expect(findPriceOutliers(motors).map((outlier) => outlier.offer.externalProductId)).toEqual(["lot4b"]);
  });

  it("une fiche à une seule offre n'a pas de point de comparaison", () => {
    expect(findPriceOutliers([offer({})])).toEqual([]);
  });
});

describe("cause d'un écart, vue par l'API SKU", () => {
  const outlier = findPriceOutliers([offer({ externalProductId: "a", price: 179.39 }), offer({ externalProductId: "b", price: 363.39 }), offer({ externalProductId: "c", price: 355 })])[0]!;

  it("prix de l'annonce = l'O4 simple : propose la variante Pro, proche de la médiane", () => {
    const read = { status: "found" as const, listing: listing("Genuine O4 Air Unit Pro for DJI", [variant("1", "O4 Air Unit", "174.39"), variant("2", "O4 Air Unit Pro", "363.39")]) };
    expect(diagnoseOutlier({ outlier, item: o4Pro, read })).toMatchObject({ cause: "wrong-variant", action: "propose-variant", variant: { skuId: "2", unitPrice: 363.39 } });
  });

  it("annonce inconnue de l'API SKU : à retirer", () => {
    expect(diagnoseOutlier({ outlier, item: o4Pro, read: { status: "missing" } })).toMatchObject({ cause: "dead", action: "withdraw" });
  });

  it("aucune variante n'est la fiche : à retirer", () => {
    const read = { status: "found" as const, listing: listing("O4 Air Unit Pro", [variant("1", "Antenna Mount", "9.99")]) };
    expect(diagnoseOutlier({ outlier, item: o4Pro, read })).toMatchObject({ cause: "no-item-variant", action: "withdraw" });
  });

  it("prix confirmé par la variante de la fiche, écart modéré : écart réel entre vendeurs", () => {
    const pair = { offer: offer({ externalProductId: "a", price: 240 }), unitPrice: 240, median: 420, deviation: 240 / 420 - 1, otherCount: 3 };
    const read = { status: "found" as const, listing: listing("O4 Air Unit Pro", [variant("2", "O4 Air Unit Pro", "240")]) };
    expect(diagnoseOutlier({ outlier: pair, item: o4Pro, read })).toMatchObject({ cause: "confirmed", action: "keep" });
  });

  it("prix confirmé mais moins de la moitié de la médiane : à vérifier (autre produit ?)", () => {
    const read = { status: "found" as const, listing: listing("O4 Air Unit Pro", [variant("2", "O4 Air Unit Pro", "179.39")]) };
    expect(diagnoseOutlier({ outlier, item: o4Pro, read })).toMatchObject({ cause: "suspect", action: "check" });
  });

  it("offre de variante sur une autre variante que celle de la fiche : propose la bonne", () => {
    const variantOutlier = { ...outlier, offer: { ...outlier.offer, offerScope: "variant" as const, skuId: "1" } };
    const read = { status: "found" as const, listing: listing("O4 Air Unit Pro", [variant("1", "O4 Air Unit", "179.39"), variant("2", "O4 Air Unit Pro", "363.39")]) };
    expect(diagnoseOutlier({ outlier: variantOutlier, item: o4Pro, read })).toMatchObject({ cause: "wrong-variant", variant: { skuId: "2" } });
  });

  it("moteurs : la variante est un lot de 4, son prix unitaire est dans la norme", () => {
    const xing2: VariantItem = { category: "motor", brand: "iFlight", model: "XING2 2207 1855KV", specifications: { kv: 1855 } };
    const motorOutlier = findPriceOutliers([
      offer({ slug: "xing2", externalProductId: "lot", offerScope: "variant", skuId: "9", price: 111.39 }),
      offer({ slug: "xing2", externalProductId: "one", price: 21.59 }),
      offer({ slug: "xing2", externalProductId: "two", price: 22.79 }),
    ])[0]!;
    const read = { status: "found" as const, listing: listing("iFlight XING2 2207 1855KV", [variant("9", "4pcs 2207 1855KV", "111.39")]) };
    expect(diagnoseOutlier({ outlier: motorOutlier, item: xing2, read })).toMatchObject({ cause: "lot", action: "propose-variant", variant: { lot: 4 } });
  });
});
