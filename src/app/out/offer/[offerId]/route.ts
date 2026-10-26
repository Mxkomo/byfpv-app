import { NextResponse } from "next/server";
import { createPublicMarketOfferRedirectHandler } from "./public-market-offer-redirect-handler";
import { areAffiliateRedirectsEnabled } from "../../../../lib/affiliate-link-guard";
import type { BuilderPublicMarketOffersRepository } from "../../../../server/builder-public-market-offers/builder-public-market-offers";

function response(message: string, status: number) {
  return new NextResponse(message, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ offerId: string }> },
) {
  const { offerId } = await context.params;
  const [{ getActiveMarketCountryCode }, { getBuilderPublicMarketOffersRuntime }] =
    await Promise.all([
      import("../../../../lib/market/market-server"),
      import(
        "../../../../server/builder-public-market-offers/builder-public-market-offers-runtime"
      ),
    ]);

  let repository: BuilderPublicMarketOffersRepository;
  try {
    repository = getBuilderPublicMarketOffersRuntime().repository;
  } catch {
    // DATABASE_URL absent ou offres indisponibles — pas de redirection possible
    return response("Offre introuvable.", 404);
  }

  const handle = createPublicMarketOfferRedirectHandler({
    repository,
    getMarket: getActiveMarketCountryCode,
    affiliateRedirectsEnabled: areAffiliateRedirectsEnabled(),
  });
  return handle({ offerId });
}
