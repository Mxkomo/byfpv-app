import {
  createBuilderPublicMarketOfferTargetKey,
  getBestKnownBuilderPublicMarketOfferPriceCents,
  type BuilderPublicMarketOffer,
} from "@/features/builder/builder-public-market-offer";
import type { RecentCatalogComponent } from "./get-recent-components";

/** Cards of the home page's « Derniers composants ajoutés ». */
export const RECENT_COMPONENT_CARD_COUNT = 6;
/** Recent fiches read to fill those cards: many of the newest have no offer. */
export const RECENT_COMPONENT_CANDIDATE_COUNT = 40;

export type PricedRecentComponent = {
  component: RecentCatalogComponent;
  priceCents: number;
  isListingPrice: boolean;
};

/**
 * The newest fiches that have an offer the site shows, newest first, at most
 * `limit`. `marketOffers` is the best offer per target, already without the
 * offers not re-read for over a week (loadBuilderPublicMarketOffers). A fiche
 * with no such offer is left out — never shown with « — » or with the
 * catalog price frozen at import — so there may be fewer than `limit` cards.
 */
export function selectRecentComponentsWithOffer({
  components,
  marketOffers,
  limit = RECENT_COMPONENT_CARD_COUNT,
}: {
  components: readonly RecentCatalogComponent[];
  marketOffers: Readonly<Record<string, BuilderPublicMarketOffer>>;
  limit?: number;
}): PricedRecentComponent[] {
  const selected: PricedRecentComponent[] = [];

  for (const component of components) {
    if (selected.length >= limit) break;

    const offer = marketOffers[createBuilderPublicMarketOfferTargetKey("component", component.id)];
    if (!offer || offer.availability === "out-of-stock") continue;

    const priceCents = getBestKnownBuilderPublicMarketOfferPriceCents(offer);
    if (priceCents === null) continue;

    selected.push({ component, priceCents, isListingPrice: offer.scope === "listing" });
  }

  return selected;
}
