import { BuilderResultPage } from "./result-page";
import { loadBuilderCatalogs } from "../load-builder-catalogs";
import { getActiveMarketCountryCode } from "@/lib/market/market-server";
import { loadBestMarketOffersSafely } from "@/server/builder-public-market-offers";

export default async function BuilderResultRoute() {
  const market = await getActiveMarketCountryCode();
  const [catalogs, marketOffers] = await Promise.all([
    loadBuilderCatalogs(),
    loadBestMarketOffersSafely(market),
  ]);

  return (
    <BuilderResultPage catalogs={catalogs} marketOffers={marketOffers} />
  );
}
