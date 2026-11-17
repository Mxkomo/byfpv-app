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
import { pickItemVariant, type VariantItem } from "../offer-matching/variant-axes";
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

// A LISTING-level offer whose productdetail.get answers "no product": the
// listing may still be served by the SKU API (5 of 39 on 2026-11-17, kept
// "unavailable" for weeks by productdetail alone). Asked before counting an
// absence:
//
//   SKU API serves it, the item's variant identified → product-found, its price
//   SKU API serves it, no variant judged the item    → product-found, no price:
//                                                      alive, but its date does
//                                                      not move (never a price
//                                                      nobody read)
//   SKU API 15/405                                   → product-missing
//   anything else (network, ApiCallLimit after its retries…) → inconclusive
export type ListingSkuFallbackRead = { status: "found"; listing: AliExpressSkuListing } | { status: "missing" } | { status: "error" };

export function decideListingOfferMissingDetail(input: {
  read: ListingSkuFallbackRead;
  item: VariantItem;
  packUnitCount: number | null;
  expectedCurrency: string;
}): VariantOfferRefresh {
  const { read } = input;
  if (read.status === "error") return { outcome: "inconclusive", price: null, note: "détail produit sans produit, API SKU en erreur" };
  if (read.status === "missing") return { outcome: "product-missing", price: null, note: "annonce introuvable (détail produit et API SKU)" };
  const variant = pickItemVariant(input.item, read.listing.variants, input.packUnitCount);
  if (!variant) {
    return { outcome: "product-found", price: null, note: "servie par l'API SKU, aucune variante identifiée comme la fiche : prix non relu" };
  }
  const amount = money(variant.salePrice);
  if (!amount || variant.currency !== input.expectedCurrency) {
    return { outcome: "product-found", price: null, note: `servie par l'API SKU, prix de la variante illisible (${variant.salePrice ?? "—"} ${variant.currency ?? ""})` };
  }
  return { outcome: "product-found", price: { amount, currency: variant.currency }, note: `servie par l'API SKU, variante « ${variant.label} »` };
}
