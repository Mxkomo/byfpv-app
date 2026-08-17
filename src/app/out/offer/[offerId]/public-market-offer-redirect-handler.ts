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

    const redirectResponse = NextResponse.redirect(destination, 307);
    redirectResponse.headers.set("Cache-Control", "no-store");
    redirectResponse.headers.set("Referrer-Policy", "no-referrer");
    return redirectResponse;
  };
}
