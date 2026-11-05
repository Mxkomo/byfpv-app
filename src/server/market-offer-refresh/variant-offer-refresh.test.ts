import { describe, expect, it } from "vitest";
import { AliExpressError } from "../aliexpress/aliexpress-errors";
import { withAliExpressCallLimitRetry } from "../aliexpress/aliexpress-retry";
import type { AliExpressSkuListing } from "../aliexpress/aliexpress-sku";
import { decideVariantOfferRefresh } from "./variant-offer-refresh";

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
