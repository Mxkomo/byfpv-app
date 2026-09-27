import type { MarketCurrencyCode } from "../../lib/market/market-currency";
import type { MarketCountryCode } from "../../lib/market/market-context";

export const BUILDER_PUBLIC_MARKET_OFFER_AVAILABILITIES = [
  "in-stock",
  "out-of-stock",
  "unknown",
] as const;

export type BuilderPublicMarketOfferAvailability =
  (typeof BUILDER_PUBLIC_MARKET_OFFER_AVAILABILITIES)[number];

export type BuilderPublicMarketOfferTarget = "component" | "bundle";

export const BUILDER_PUBLIC_MARKET_OFFER_SCOPES = [
  "listing",
  "variant",
  "catalog-item",
] as const;

export type BuilderPublicMarketOfferScope =
  (typeof BUILDER_PUBLIC_MARKET_OFFER_SCOPES)[number];

export type BuilderPublicMarketOffer = Readonly<{
  id: string;
  targetType: BuilderPublicMarketOfferTarget;
  targetId: string;
  scope: BuilderPublicMarketOfferScope;
  provider: string;
  market: MarketCountryCode;
  currency: MarketCurrencyCode;
  priceCents: number | null;
  originalPriceCents: number | null;
  shippingPriceCents: number | null;
  totalPriceCents: number | null;
  sellerName: string | null;
  availability: BuilderPublicMarketOfferAvailability;
  affiliateUrlAvailable: boolean;
  isActive: boolean;
  updatedAt: string;
}>;

export function isExactBuilderPublicMarketOffer(
  offer: BuilderPublicMarketOffer | null | undefined,
) {
  return Boolean(offer && offer.scope !== "listing");
}

export function getExactBuilderPublicMarketOfferPriceCents(
  offer: BuilderPublicMarketOffer | null | undefined,
) {
  return isExactBuilderPublicMarketOffer(offer)
    ? (offer?.priceCents ?? null)
    : null;
}

/**
 * The best price an offer can show on its own, without a catalog fallback:
 * an exact (non-listing) price if there is one, otherwise the listing price
 * as informative-only. Null if there's no offer or no known price at all.
 */
export function getBestKnownBuilderPublicMarketOfferPriceCents(
  offer: BuilderPublicMarketOffer | null | undefined,
) {
  const exactPriceCents = getExactBuilderPublicMarketOfferPriceCents(offer);
  if (exactPriceCents !== null) return exactPriceCents;

  return offer?.scope === "listing" ? offer.priceCents : null;
}

export function formatBuilderPublicMarketOfferProviderLabel(
  provider: string | null | undefined,
) {
  const trimmed = provider?.trim();

  if (!trimmed) return "Vendeur inconnu";
  if (trimmed.toLowerCase() === "aliexpress") return "AliExpress";

  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
}

export function createBuilderPublicMarketOfferTargetKey(
  targetType: BuilderPublicMarketOfferTarget,
  targetId: string,
) {
  return `${targetType}:${targetId}`;
}

function availabilityRank(
  availability: BuilderPublicMarketOfferAvailability,
) {
  switch (availability) {
    case "in-stock":
      return 0;
    case "unknown":
      return 1;
    case "out-of-stock":
      return 2;
  }
}

function scopeRank(scope: BuilderPublicMarketOfferScope) {
  return scope === "listing" ? 1 : 0;
}

function compareNullableNumbers(left: number | null, right: number | null) {
  if (left === null && right === null) return 0;
  if (left === null) return 1;
  if (right === null) return -1;
  return left - right;
}

export function selectBestBuilderPublicMarketOffer({
  offers,
  market,
  currency,
}: {
  offers: readonly BuilderPublicMarketOffer[];
  market: MarketCountryCode;
  currency: MarketCurrencyCode;
}) {
  return (
    offers
      .filter(
        (offer) =>
          offer.isActive &&
          // Une offre en rupture (annonce retirée côté vendeur, voir
          // scripts/refresh-market-offers.ts) n'est jamais proposée : ni
          // prix affiché, ni lien vers une page morte.
          offer.availability !== "out-of-stock" &&
          offer.market === market &&
          offer.currency === currency,
      )
      .sort((left, right) => {
        const scope = scopeRank(left.scope) - scopeRank(right.scope);
        if (scope !== 0) return scope;

        const availability =
          availabilityRank(left.availability) -
          availabilityRank(right.availability);
        if (availability !== 0) return availability;

        const knownPrice = compareNullableNumbers(
          left.priceCents,
          right.priceCents,
        );
        if ((left.priceCents === null) !== (right.priceCents === null)) {
          return knownPrice;
        }

        const totalPrice = compareNullableNumbers(
          left.totalPriceCents,
          right.totalPriceCents,
        );
        if (totalPrice !== 0) return totalPrice;

        const productPrice = compareNullableNumbers(
          left.priceCents,
          right.priceCents,
        );
        if (productPrice !== 0) return productPrice;

        return (
          Date.parse(right.updatedAt) - Date.parse(left.updatedAt) ||
          left.id.localeCompare(right.id)
        );
      })[0] ?? null
  );
}

export function createBuilderPublicMarketOfferPath(
  offer: BuilderPublicMarketOffer | null | undefined,
) {
  if (
    !offer ||
    !offer.isActive ||
    offer.availability === "out-of-stock" ||
    !offer.affiliateUrlAvailable
  ) {
    return null;
  }

  return `/out/offer/${encodeURIComponent(offer.id)}`;
}

/** A proposable offer with a known price but no merchant link (e.g. a price
 * read on a retailer page with no affiliate programme, like the Cherry II
 * MMCX): its price is shown and counted as indicative, so the page must say
 * "indicative price, no merchant link" — never "no offer available". */
export function isBuilderPublicMarketOfferIndicativeOnly(
  offer: BuilderPublicMarketOffer | null | undefined,
) {
  return (
    !!offer &&
    offer.isActive &&
    offer.availability !== "out-of-stock" &&
    !offer.affiliateUrlAvailable &&
    offer.priceCents !== null
  );
}

export function indexBestBuilderPublicMarketOffers({
  offers,
  market,
  currency,
}: {
  offers: readonly BuilderPublicMarketOffer[];
  market: MarketCountryCode;
  currency: MarketCurrencyCode;
}) {
  const grouped = new Map<string, BuilderPublicMarketOffer[]>();

  for (const offer of offers) {
    const key = createBuilderPublicMarketOfferTargetKey(
      offer.targetType,
      offer.targetId,
    );
    grouped.set(key, [...(grouped.get(key) ?? []), offer]);
  }

  return Object.fromEntries(
    [...grouped].flatMap(([key, candidates]) => {
      const best = selectBestBuilderPublicMarketOffer({
        offers: candidates,
        market,
        currency,
      });
      return best ? [[key, best]] : [];
    }),
  ) as Record<string, BuilderPublicMarketOffer>;
}
