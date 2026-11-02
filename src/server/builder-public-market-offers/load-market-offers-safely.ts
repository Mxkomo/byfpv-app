import { unstable_rethrow } from "next/navigation";
import "server-only";

import { cache } from "react";
import type { MarketCountryCode } from "../../lib/market/market-context";
import type {
  BuilderPublicMarketOffer,
  BuilderPublicMarketOfferTarget,
} from "../../features/builder/builder-public-market-offer";
import {
  getAllComponentMarketOffers,
  loadBestBuilderPublicMarketOffers,
  type BuilderPublicComponentMarketOffer,
} from "./builder-public-market-offers";
import { getBuilderPublicMarketOffersRuntime } from "./builder-public-market-offers-runtime";

/** Stable prefix so a failure can be found in the server logs (Vercel
 * runtime logs) with a single search. */
export const MARKET_OFFERS_FAILURE_LOG_PREFIX = "[byfpv:market-offers]";

function reportMarketOffersFailure(
  operation: string,
  context: Readonly<Record<string, string>>,
  error: unknown,
) {
  const details = Object.entries(context)
    .map(([key, value]) => `${key}=${value}`)
    .join(" ");
  console.error(
    `${MARKET_OFFERS_FAILURE_LOG_PREFIX} ${operation} a échoué (${details}) : les prix sont masqués sur cette page.`,
    error,
  );
}

/**
 * Best public offer per component/bundle for one market, for every page
 * that shows prices. A failure still renders the page without prices — an
 * offer outage must never take the catalog down — but it is now logged
 * loudly instead of silently returning `{}` from ten hand-copied try/catch
 * blocks (that is how a 414 on the offers query hid every price without a
 * trace).
 *
 * Memoized per request (React.cache): the layout and the page, or a detail
 * page's two offer reads, share one query.
 */
export const loadBestMarketOffersSafely = cache(
  async (
    market: MarketCountryCode,
  ): Promise<Record<string, BuilderPublicMarketOffer>> => {
    try {
      const runtime = getBuilderPublicMarketOffersRuntime();
      return await loadBestBuilderPublicMarketOffers({
        repository: runtime.repository,
        market,
      });
    } catch (error) {
      // Signaux internes de Next (rendu dynamique…), y compris en `cause` :
      // relancés, ce ne sont pas des échecs de lecture des offres.
      unstable_rethrow(error);
      reportMarketOffersFailure("loadBestMarketOffers", { market }, error);
      return {};
    }
  },
);

/** Every active offer of one component or bundle (the "compare prices"
 * table), with the same log-and-degrade contract. */
export async function loadAllTargetMarketOffersSafely({
  targetType,
  targetId,
  market,
}: {
  targetType: BuilderPublicMarketOfferTarget;
  targetId: string;
  market: MarketCountryCode;
}): Promise<readonly BuilderPublicComponentMarketOffer[]> {
  try {
    const runtime = getBuilderPublicMarketOffersRuntime();
    return await getAllComponentMarketOffers({
      repository: runtime.repository,
      targetType,
      targetId,
      market,
    });
  } catch (error) {
    unstable_rethrow(error);
    reportMarketOffersFailure(
      "loadAllTargetMarketOffers",
      { market, target: `${targetType}:${targetId}` },
      error,
    );
    return [];
  }
}
