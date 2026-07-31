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

export type BuilderPublicMarketOffer = Readonly<{
  id: string;
  targetType: BuilderPublicMarketOfferTarget;
  targetId: string;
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
          offer.market === market &&
          offer.currency === currency,
      )
      .sort((left, right) => {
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
