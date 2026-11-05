// Daily refresh of a VARIANT-level offer (offer_scope 'variant'): its price
// is its own variant's, read with the SKU API — never the listing's cheapest
// price (productdetail.get), which can be an accessory's (the Cherry II
// « 2 pcs anti-slip » at 7.29 €, docs/audit-prix-variantes-2026-11-05.md).
// Pure: scripts/refresh-market-offers.ts calls the APIs and writes.
//
//   listing read by the SKU API, variant there     → product-found, its price
//   listing read by the SKU API, variant absent    → product-missing (the 3
//                                                    absences rule then applies)
//   SKU API 15/405, productdetail.get also missing → product-missing
//   SKU API 15/405, productdetail.get still reads it → inconclusive: the SKU API
//                                                    does not cover every listing
//                                                    (4 such listings on 2026-11-05)
//   anything else (network, ApiCallLimit after its retries…) → inconclusive

import type { AliExpressSkuListing } from "../aliexpress/aliexpress-sku";
import type { OfferRefreshOutcome } from "./missing-product-streak";

export type ListingSkuRead =
  | { status: "found"; listing: AliExpressSkuListing }
  | { status: "unknown-to-sku-api"; productDetail: "found" | "missing" | "error" }
  | { status: "error" };

export type VariantOfferRefresh = Readonly<{
  outcome: OfferRefreshOutcome;
  price: { amount: string; currency: string } | null;
  note: string;
}>;

// "8.1" → "8.10"; the catalog stores prices as text with two decimals.
function money(value: string | null) {
  if (value === null) return null;
  const amount = Number(value);
  return Number.isFinite(amount) && amount > 0 ? amount.toFixed(2) : null;
}

export function decideVariantOfferRefresh(input: { skuId: string; read: ListingSkuRead; expectedCurrency: string }): VariantOfferRefresh {
  const { read } = input;
  if (read.status === "error") return { outcome: "inconclusive", price: null, note: "erreur API" };
  if (read.status === "unknown-to-sku-api") {
    return read.productDetail === "missing"
      ? { outcome: "product-missing", price: null, note: "annonce introuvable (API SKU et détail produit)" }
      : { outcome: "inconclusive", price: null, note: "annonce inconnue de l'API SKU, encore lue par le détail produit" };
  }
  const variant = read.listing.variants.find((candidate) => candidate.skuId === input.skuId);
  if (!variant) return { outcome: "product-missing", price: null, note: `variante ${input.skuId} absente de l'annonce` };
  const amount = money(variant.salePrice);
  if (!amount || variant.currency !== input.expectedCurrency) {
    // Read, but without a usable price: the listing is there, the price unknown.
    return { outcome: "product-found", price: null, note: `prix de la variante illisible (${variant.salePrice ?? "—"} ${variant.currency ?? ""})` };
  }
  return { outcome: "product-found", price: { amount, currency: variant.currency }, note: `variante « ${variant.label} »` };
}
