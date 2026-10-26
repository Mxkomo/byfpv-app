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
  /** When the price was last read from the provider (the daily refresh
   * only moves it on a successful read). Null/omitted when unknown. */
  observedAt?: string | null;
  /** Individual parts sold for priceCents (a propeller listing "2 paires" is
   * 4). Null when the listing doesn't say: never guessed. Omitted = null. */
  packUnitCount?: number | null;
  /** Parts one build needs from the offer's category (4 propellers, 4
   * motors, 1 of anything else). Omitted = 1. */
  requiredUnitCount?: number;
}>;

/**
 * What buying an offer means for one build:
 * - "single": the build needs one part, the offer's price is that part's;
 * - "packs": the build needs several parts and the offer's lot size is
 *   known — packCount lots of packUnitCount parts, costCents in total;
 * - "unverified-pack": several parts needed but the lot's content is
 *   unknown, so no cost for the build can be computed from it (shown, never
 *   added to a total);
 * - null: no offer or no known price.
 */
export type BuilderPublicMarketOfferPurchase =
  | Readonly<{ kind: "single"; costCents: number }>
  | Readonly<{
      kind: "packs";
      packUnitCount: number;
      packCount: number;
      costCents: number;
    }>
  | Readonly<{ kind: "unverified-pack"; lotPriceCents: number }>;

export function getBuilderPublicMarketOfferPurchase(
  offer: Pick<
    BuilderPublicMarketOffer,
    "priceCents" | "packUnitCount" | "requiredUnitCount"
  > | null | undefined,
): BuilderPublicMarketOfferPurchase | null {
  if (!offer || offer.priceCents === null) return null;

  const requiredUnitCount = offer.requiredUnitCount ?? 1;
  if (requiredUnitCount <= 1) {
    return { kind: "single", costCents: offer.priceCents };
  }

  const packUnitCount = offer.packUnitCount ?? null;
  if (packUnitCount === null || packUnitCount < 1) {
    return { kind: "unverified-pack", lotPriceCents: offer.priceCents };
  }

  const packCount = Math.ceil(requiredUnitCount / packUnitCount);
  return {
    kind: "packs",
    packUnitCount,
    packCount,
    costCents: offer.priceCents * packCount,
  };
}

/** Cost of what one build needs from the offer, or null when it can't be
 * known (no price, or a lot of unknown content). */
function getPurchaseCostCents(offer: BuilderPublicMarketOffer) {
  const purchase = getBuilderPublicMarketOfferPurchase(offer);
  return purchase && purchase.kind !== "unverified-pack"
    ? purchase.costCents
    : null;
}

/** A price read more than this long ago is no longer presented as current
 * where a page promises up-to-date prices (reference builds): the cloud
 * refresh runs daily, so a week without a successful read means the listing
 * stopped answering. */
export const BUILDER_PUBLIC_MARKET_OFFER_PRICE_MAX_AGE_DAYS = 7;

export function isBuilderPublicMarketOfferPriceFresh(
  offer: Pick<BuilderPublicMarketOffer, "observedAt"> | null | undefined,
  now: Date,
) {
  const observedAt = offer?.observedAt ? Date.parse(offer.observedAt) : Number.NaN;
  if (Number.isNaN(observedAt)) return false;
  return (
    now.getTime() - observedAt <=
    BUILDER_PUBLIC_MARKET_OFFER_PRICE_MAX_AGE_DAYS * 24 * 60 * 60 * 1000
  );
}

/**
 * An offer whose price hasn't been read for longer than the freshness window
 * is no longer proposed anywhere (no price, no link): the daily refresh
 * re-reads every listing, so a week without a successful read means the
 * listing stopped answering (API errors, no price) even if it was never
 * declared removed. Unknown read date (a caller that doesn't load it): kept.
 * A later successful read brings the offer back by itself.
 */
export function isBuilderPublicMarketOfferReadTooLongAgo(
  observedAt: string | Date | null | undefined,
  now: Date,
) {
  if (observedAt === null || observedAt === undefined) return false;
  const time = typeof observedAt === "string" ? Date.parse(observedAt) : observedAt.getTime();
  if (Number.isNaN(time)) return false;
  return now.getTime() - time > BUILDER_PUBLIC_MARKET_OFFER_PRICE_MAX_AGE_DAYS * 24 * 60 * 60 * 1000;
}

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

        // What the build pays: a propeller lot of known size beats a
        // cheaper lot of unknown content, which can't be totalled at all.
        const leftCost = getPurchaseCostCents(left);
        const rightCost = getPurchaseCostCents(right);
        if ((leftCost === null) !== (rightCost === null)) {
          return compareNullableNumbers(leftCost, rightCost);
        }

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

        const cost = compareNullableNumbers(leftCost, rightCost);
        if (cost !== 0) return cost;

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
