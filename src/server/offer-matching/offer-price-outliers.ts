// Offers whose price is far from the other offers of the same item: on
// 2026-11-18 three were found by hand (DJI O4 Air Unit Pro at 179.39 € on a
// listing whose cheapest variant is the non-Pro unit, an XING2 offer at
// 111.39 € for a 4-motor lot, a VIFLY Finder 2 at 26.59 €). Pure:
// scripts/audit-offer-price-outliers.ts reads the cloud and the SKU API.
//
// Prices are compared per unit when the offer's lot is known
// (pack_unit_count), against the MEDIAN of the item's other offers; an offer
// more than OUTLIER_THRESHOLD away is diagnosed with its listing as the SKU
// API reads it. The median only picks the offers to look at: with two or
// three offers it is skewed by the wrong one itself (O4 Pro: the right offer
// at 363.39 € looks far from a "median" of 179.39 €). The diagnosis asks
// whether the offer's price IS the price of the item's own variant there:
//   - "dead": the SKU API does not know the listing          → withdraw
//   - "other-edition": the title names another edition        → withdraw (wrong pair)
//   - "no-item-variant": no variant on the listing is the item → withdraw (wrong pair)
//   - "wrong-variant": the offer is the listing's price or another variant's,
//     not the item's own variant's                            → propose that variant
//   - "lot": the item's variant is a lot of N the offer does not record
//                                                             → propose it with its lot
//   - "confirmed": the offer is the item's variant at its price; sellers just
//     differ                                                  → keep
//   - "suspect": confirmed by a variant the axes accept, but twice the median
//     or half of it: another product or an unwritten lot?     → check by hand
//   - "unread": SKU API error                                  → check by hand

import type { AliExpressSkuListing, AliExpressSkuVariant } from "../aliexpress/aliexpress-sku";
import { otherTitleEditions, pickItemVariant, variantLotSize, type VariantItem } from "./variant-axes";

export const OUTLIER_THRESHOLD = 0.4;

export type AuditOffer = Readonly<{
  kind: "component" | "bundle";
  slug: string;
  externalProductId: string;
  offerScope: "listing" | "variant";
  /** sku_id of a variant offer (from its product_url), null at the listing level. */
  skuId: string | null;
  price: number;
  packUnitCount: number | null;
  availability: string;
}>;

export type PriceOutlier = Readonly<{
  offer: AuditOffer;
  unitPrice: number;
  /** Median unit price of the item's OTHER offers. */
  median: number;
  /** (unit − median) / median: +1.5 is 150 % above, −0.6 is 60 % below. */
  deviation: number;
  otherCount: number;
}>;

export function offerUnitPrice(offer: Pick<AuditOffer, "price" | "packUnitCount">) {
  return offer.packUnitCount && offer.packUnitCount > 1 ? offer.price / offer.packUnitCount : offer.price;
}

export function median(values: readonly number[]) {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle]! : (sorted[middle - 1]! + sorted[middle]!) / 2;
}

export function findPriceOutliers(offers: readonly AuditOffer[], threshold = OUTLIER_THRESHOLD): PriceOutlier[] {
  const byItem = new Map<string, AuditOffer[]>();
  for (const offer of offers) {
    if (!(offer.price > 0)) continue;
    const key = `${offer.kind} ${offer.slug}`;
    byItem.set(key, [...(byItem.get(key) ?? []), offer]);
  }
  const outliers: PriceOutlier[] = [];
  for (const itemOffers of byItem.values()) {
    for (const offer of itemOffers) {
      const others = itemOffers.filter((other) => other !== offer).map(offerUnitPrice);
      if (others.length === 0) continue;
      const reference = median(others);
      const unitPrice = offerUnitPrice(offer);
      const deviation = (unitPrice - reference) / reference;
      if (Math.abs(deviation) > threshold) outliers.push({ offer, unitPrice, median: reference, deviation, otherCount: others.length });
    }
  }
  return outliers.sort((a, b) => Math.abs(b.deviation) - Math.abs(a.deviation));
}

export type OutlierCause = "dead" | "other-edition" | "no-item-variant" | "wrong-variant" | "lot" | "confirmed" | "suspect" | "unread";
export type OutlierAction = "withdraw" | "propose-variant" | "keep" | "check";

export type OutlierDiagnosis = Readonly<{
  cause: OutlierCause;
  action: OutlierAction;
  note: string;
  /** The item's variant on the listing, with its lot and unit price, when one was identified. */
  variant: (AliExpressSkuVariant & { lot: number; unitPrice: number }) | null;
}>;

export type ListingRead = { status: "found"; listing: AliExpressSkuListing } | { status: "missing" } | { status: "error" };

const PACK_CATEGORIES = new Set(["propeller", "motor"]);
/** Offer and variant prices this close are the same price (rounding, a day's move). */
const SAME_PRICE = 0.03;
/** Beyond ×2 or ×0.5 the median, a confirmed price is still suspect. */
const SUSPECT_HIGH = 1;
const SUSPECT_LOW = -0.5;
const euros = (value: number) => `${value.toFixed(2)} €`;

export function diagnoseOutlier(input: { outlier: PriceOutlier; item: VariantItem; read: ListingRead }): OutlierDiagnosis {
  const { outlier, item, read } = input;
  if (read.status === "error") return { cause: "unread", action: "check", note: "API SKU en erreur", variant: null };
  if (read.status === "missing") return { cause: "dead", action: "withdraw", note: "annonce inconnue de l'API SKU", variant: null };
  const editions = otherTitleEditions(item, read.listing.title);
  if (editions.length) {
    return { cause: "other-edition", action: "withdraw", note: `le titre nomme une autre édition (${editions.join(", ")})`, variant: null };
  }
  // A lot category may sell N motors or props per variant; elsewhere a lot is
  // never the item (one battery, one VTX).
  const variant = pickItemVariant(item, read.listing.variants, PACK_CATEGORIES.has(item.category) ? null : outlier.offer.packUnitCount);
  if (!variant) {
    const labels = read.listing.variants.map((candidate) => `« ${candidate.label} » ${candidate.salePrice ?? "—"}`).join(", ");
    return { cause: "no-item-variant", action: "withdraw", note: `aucune variante n'est la fiche (${labels})`, variant: null };
  }
  const lot = (PACK_CATEGORIES.has(item.category) ? variantLotSize(item.category, variant.label) : null) ?? 1;
  const unitPrice = Number(variant.salePrice) / lot;
  const found = { ...variant, lot, unitPrice };
  const label = `« ${variant.label} » ${variant.salePrice} €${lot > 1 ? ` (lot de ${lot}, ${euros(unitPrice)} l'unité)` : ""}`;
  const offerLot = outlier.offer.packUnitCount ?? 1;
  if (lot > 1 && offerLot !== lot) {
    return { cause: "lot", action: "propose-variant", note: `la variante de la fiche est ${label} : lot à enregistrer`, variant: found };
  }
  const samePrice = Math.abs(Number(variant.salePrice) - outlier.offer.price) / Number(variant.salePrice) <= SAME_PRICE;
  const sameVariant = outlier.offer.offerScope === "listing" ? samePrice : outlier.offer.skuId === variant.skuId;
  if (!sameVariant || !samePrice) {
    return {
      cause: "wrong-variant",
      action: "propose-variant",
      note: `${outlier.offer.offerScope === "listing" ? "prix de l'annonce" : sameVariant ? "prix à relire" : "autre variante"} ; la variante de la fiche est ${label}`,
      variant: found,
    };
  }
  const deviation = (unitPrice - outlier.median) / outlier.median;
  if (deviation > SUSPECT_HIGH || deviation < SUSPECT_LOW) {
    return { cause: "suspect", action: "check", note: `prix confirmé par ${label}, mais ${deviation > 0 ? "plus du double" : "moins de la moitié"} de la médiane (${euros(outlier.median)}) : autre produit ou lot non écrit ?`, variant: found };
  }
  return { cause: "confirmed", action: "keep", note: `prix confirmé par ${label} : écart réel entre vendeurs`, variant: found };
}
