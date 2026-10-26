import { NextResponse } from "next/server";
import type { MarketCountryCode } from "../../../../lib/market/market-context";
import {
  getSafeBuilderPublicMarketOfferRedirectUrl,
  loadBuilderPublicMarketOfferRedirectSource,
  type BuilderPublicMarketOffersRepository,
} from "../../../../server/builder-public-market-offers/builder-public-market-offers";

type HandlerDependencies = {
  repository: BuilderPublicMarketOffersRepository;
  getMarket(): Promise<MarketCountryCode>;
  /** False outside production (src/lib/affiliate-link-guard.ts): the real
   * affiliate link is never followed from tests, CI or a local browser
   * check — every check up to the redirect still runs. */
  affiliateRedirectsEnabled: boolean;
};

function response(message: string, status: number) {
  return new NextResponse(message, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

/** Query flag a page reads to say "this offer is no longer available". */
export const OFFER_UNAVAILABLE_QUERY_KEY = "offre";
export const OFFER_UNAVAILABLE_QUERY_VALUE = "indisponible";

/** The page the visitor clicked from (?from=, a same-site path only —
 * parseInternalPathname refuses anything off-site), so an offer gone between
 * the page's render and the click sends them back there with a notice
 * instead of a dead end. */
function unavailable(message: string, status: number, from: string | null, requestUrl: string) {
  if (!from) return response(message, status);
  const back = new URL(from, requestUrl);
  back.searchParams.set(OFFER_UNAVAILABLE_QUERY_KEY, OFFER_UNAVAILABLE_QUERY_VALUE);
  const redirectResponse = NextResponse.redirect(back, 303);
  redirectResponse.headers.set("Cache-Control", "no-store");
  return redirectResponse;
}

export function createPublicMarketOfferRedirectHandler({
  repository,
  getMarket,
  affiliateRedirectsEnabled,
}: HandlerDependencies) {
  return async function handle({
    offerId,
    from = null,
    requestUrl = "http://localhost/",
  }: {
    offerId: string;
    /** Validated same-site path, or null. */
    from?: string | null;
    requestUrl?: string;
  }): Promise<NextResponse> {
    const offer = await loadBuilderPublicMarketOfferRedirectSource({
      repository,
      offerId,
    });

    if (!offer) return unavailable("Offre introuvable.", 404, from, requestUrl);

    const market = await getMarket();
    if (offer.market !== market) {
      return unavailable("Offre indisponible pour ce marché.", 404, from, requestUrl);
    }
    if (!offer.targetIsActive || offer.availability === "out-of-stock") {
      return unavailable("Cette offre n’est plus disponible.", 410, from, requestUrl);
    }

    const destination = getSafeBuilderPublicMarketOfferRedirectUrl(
      offer.affiliateUrl,
    );
    if (!destination) {
      return unavailable("Aucun lien affilié disponible pour cette offre.", 404, from, requestUrl);
    }

    if (!affiliateRedirectsEnabled) {
      // Names the destination's host only: the tracked link itself is never
      // printed, so it can't be clicked from here either.
      return response(
        `Redirection affiliée désactivée hors production (destination : ${destination.hostname}).`,
        200,
      );
    }

    const redirectResponse = NextResponse.redirect(destination, 307);
    redirectResponse.headers.set("Cache-Control", "no-store");
    redirectResponse.headers.set("Referrer-Policy", "no-referrer");
    return redirectResponse;
  };
}
