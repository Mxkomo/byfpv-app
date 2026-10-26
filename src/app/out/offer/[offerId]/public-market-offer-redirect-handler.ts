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

export function createPublicMarketOfferRedirectHandler({
  repository,
  getMarket,
  affiliateRedirectsEnabled,
}: HandlerDependencies) {
  return async function handle({
    offerId,
  }: {
    offerId: string;
  }): Promise<NextResponse> {
    const offer = await loadBuilderPublicMarketOfferRedirectSource({
      repository,
      offerId,
    });

    if (!offer) return response("Offre introuvable.", 404);

    const market = await getMarket();
    if (offer.market !== market) {
      return response("Offre indisponible pour ce marché.", 404);
    }
    if (!offer.targetIsActive || offer.availability === "out-of-stock") {
      return response("Cette offre n’est plus disponible.", 410);
    }

    const destination = getSafeBuilderPublicMarketOfferRedirectUrl(
      offer.affiliateUrl,
    );
    if (!destination) {
      return response("Aucun lien affilié disponible pour cette offre.", 404);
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
