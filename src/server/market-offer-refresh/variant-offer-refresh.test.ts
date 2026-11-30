import { describe, expect, it } from "vitest";
import { AliExpressError } from "../aliexpress/aliexpress-errors";
import { withAliExpressCallLimitRetry } from "../aliexpress/aliexpress-retry";
import type { AliExpressSkuListing } from "../aliexpress/aliexpress-sku";
import type { VariantItem } from "../offer-matching/variant-axes";
import { decideListingOfferMissingDetail, decideSingleVariantListingOffer, decideVariantOfferRefresh } from "./variant-offer-refresh";

// The Cherry II listing of 2026-11-05: the accessory is the cheapest variant.
const listing: AliExpressSkuListing = {
  productId: "1005012267713083",
  title: "NEW RUSHFPV Cherry 2 II",
  imageUrl: null,
  storeName: null,
  variants: [
    { skuId: "12000057943668222", properties: { Color: "2 pcs anti-slip" }, label: "2 pcs anti-slip", salePrice: "7.29", originalPrice: "15.51", currency: "EUR", taxRate: "0.200000", imageUrl: null },
    { skuId: "12000057943668210", properties: { Color: "MMCX RHCP85mm" }, label: "MMCX RHCP85mm", salePrice: "22.79", originalPrice: "49.54", currency: "EUR", taxRate: "0.200000", imageUrl: null },
  ],
};

describe("rafraîchissement d'une offre de variante", () => {
  it("prend le prix de SA variante, jamais celui de la moins chère de l'annonce", () => {
    expect(decideVariantOfferRefresh({ skuId: "12000057943668210", read: { status: "found", listing }, expectedCurrency: "EUR" })).toEqual({
      outcome: "product-found",
      price: { amount: "22.79", currency: "EUR" },
      note: "variante « MMCX RHCP85mm »",
    });
  });

  it("une variante disparue d'une annonce en ligne compte comme une absence", () => {
    expect(decideVariantOfferRefresh({ skuId: "12000057943668999", read: { status: "found", listing }, expectedCurrency: "EUR" }).outcome).toBe("product-missing");
  });

  it("une annonce inconnue de l'API SKU ne compte comme absente que si le détail produit ne la lit plus", () => {
    const decide = (productDetail: "found" | "missing" | "error") =>
      decideVariantOfferRefresh({ skuId: "1", read: { status: "unknown-to-sku-api", productDetail }, expectedCurrency: "EUR" }).outcome;
    expect(decide("missing")).toBe("product-missing");
    expect(decide("found")).toBe("inconclusive");
    expect(decide("error")).toBe("inconclusive");
  });

  it("une erreur ou une autre devise ne donne pas de prix", () => {
    expect(decideVariantOfferRefresh({ skuId: "1", read: { status: "error" }, expectedCurrency: "EUR" })).toMatchObject({ outcome: "inconclusive", price: null });
    expect(decideVariantOfferRefresh({ skuId: "12000057943668210", read: { status: "found", listing }, expectedCurrency: "USD" })).toMatchObject({
      outcome: "product-found",
      price: null,
    });
  });
});

describe("offre d'annonce dont le détail produit répond « sans produit »", () => {
  // The Cherry II MMCX listing above, as an offer at the listing level.
  const cherryMmcx: VariantItem = {
    category: "video-antenna",
    brand: "RushFPV",
    model: "Cherry II MMCX",
    specifications: { connector_type: "MMCX", polarization: "LHCP/RHCP", antenna_length_mm: 85 },
  };
  const decide = (read: Parameters<typeof decideListingOfferMissingDetail>[0]["read"], expectedCurrency = "EUR") =>
    decideListingOfferMissingDetail({ read, item: cherryMmcx, packUnitCount: null, expectedCurrency });

  it("encore servie par l'API SKU : l'offre reste vivante, au prix de la variante de la fiche, pas de la moins chère", () => {
    expect(decide({ status: "found", listing })).toEqual({
      outcome: "product-found",
      price: { amount: "22.79", currency: "EUR" },
      note: "servie par l'API SKU, variante « MMCX RHCP85mm »",
    });
  });

  it("servie mais sans variante identifiée comme la fiche : vivante, sans prix (la date ne bouge pas)", () => {
    const accessoryOnly = { ...listing, variants: listing.variants.filter((variant) => variant.label === "2 pcs anti-slip") };
    expect(decide({ status: "found", listing: accessoryOnly })).toMatchObject({ outcome: "product-found", price: null });
  });

  it("servie, variante dans une autre devise : vivante, sans prix", () => {
    expect(decide({ status: "found", listing }, "USD")).toMatchObject({ outcome: "product-found", price: null });
  });

  it("inconnue de l'API SKU aussi (15/405) : c'est une absence", () => {
    expect(decide({ status: "missing" }).outcome).toBe("product-missing");
  });

  it("API SKU en erreur : rien n'est conclu, le compteur ne bouge pas", () => {
    expect(decide({ status: "error" })).toMatchObject({ outcome: "inconclusive", price: null });
  });
});

describe("offre d'annonce sur une annonce à une seule variante : aussi fiable qu'une offre de variante (2026-11-30)", () => {
  const f405: VariantItem = { category: "fc-esc-stack", brand: "SpeedyBee", model: "F405 V4 BLS 55A Stack", specifications: {} };
  const one = (label: string, salePrice: string, currency = "EUR"): AliExpressSkuListing => ({
    productId: "1005013124053696", title: "For Speedybee F405 V4 Stack BLS 55A", imageUrl: null, storeName: null,
    variants: [{ skuId: "12000063000000001", properties: { Color: label }, label, salePrice, originalPrice: null, currency, taxRate: null, imageUrl: null }],
  });
  const decide = (read: Parameters<typeof decideSingleVariantListingOffer>[0]["read"]) =>
    decideSingleVariantListingOffer({ read, item: f405, packUnitCount: null, expectedCurrency: "EUR" });

  it("une seule variante, jugée la fiche : convertie au niveau de la variante, à son prix", () => {
    expect(decide({ status: "found", listing: one("FC and ESC", "81.39") })).toMatchObject({ status: "convert", price: { amount: "81.39", currency: "EUR" }, variant: { skuId: "12000063000000001" } });
  });

  it("plusieurs variantes : reste au niveau de l'annonce", () => {
    expect(decide({ status: "found", listing })).toMatchObject({ status: "keep" });
  });

  it("une seule variante qui n'est pas la fiche (ESC seul) : reste au niveau de l'annonce", () => {
    expect(decide({ status: "found", listing: one("Speedybee 50A ESC", "52.00") })).toMatchObject({ status: "keep" });
  });

  it("hélices : le lot écrit dans la variante unique est repris (« 2Pairs » = 4 hélices)", () => {
    const props: VariantItem = { category: "propeller", brand: "HQProp", model: "Ethix S5", specifications: {} };
    const read = { status: "found" as const, listing: one("2Pairs", "2.99") };
    expect(decideSingleVariantListingOffer({ read, item: props, packUnitCount: null, expectedCurrency: "EUR" })).toMatchObject({ status: "convert", packUnitCount: 4 });
  });

  it("annonce inconnue de l'API SKU, erreur, autre devise : rien n'est converti", () => {
    expect(decide({ status: "missing" }).status).toBe("keep");
    expect(decide({ status: "error" }).status).toBe("keep");
    expect(decide({ status: "found", listing: one("FC and ESC", "81.39", "USD") }).status).toBe("keep");
  });
});

describe("ApiCallLimit", () => {
  const limit = () => new AliExpressError({ category: "remote-api", remoteCode: "ApiCallLimit", message: "Erreur API AliExpress distante." });

  it("fait une pause puis réessaie, sans jamais conclure à une disparition", async () => {
    const pauses: number[] = [];
    let calls = 0;
    const result = await withAliExpressCallLimitRetry(
      async () => {
        calls += 1;
        if (calls < 3) throw limit();
        return "ok";
      },
      { sleep: async (ms) => void pauses.push(ms) },
    );
    expect(result).toBe("ok");
    expect(pauses).toEqual([10_000, 20_000]);
  });

  it("abandonne après la dernière pause, et ne réessaie jamais une autre erreur", async () => {
    await expect(withAliExpressCallLimitRetry(async () => Promise.reject(limit()), { pausesMs: [1, 1], sleep: async () => {} })).rejects.toMatchObject({
      remoteCode: "ApiCallLimit",
    });
    let calls = 0;
    const missing = new AliExpressError({ category: "remote-api", remoteCode: "15", remoteSubCode: "405", message: "x" });
    await expect(
      withAliExpressCallLimitRetry(
        async () => {
          calls += 1;
          throw missing;
        },
        { sleep: async () => {} },
      ),
    ).rejects.toBe(missing);
    expect(calls).toBe(1);
  });
});
