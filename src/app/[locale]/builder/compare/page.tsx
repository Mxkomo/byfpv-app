import { BuilderComponentComparisonPage } from "./builder-component-comparison-page";
import { loadBuilderCatalogs } from "../load-builder-catalogs";
import { getActiveMarketCountryCode } from "@/lib/market/market-server";
import { loadBestMarketOffersSafely } from "@/server/builder-public-market-offers";

export default async function BuilderCompareRoutePage() {
  const [catalogs, market] = await Promise.all([
    loadBuilderCatalogs(),
    getActiveMarketCountryCode(),
  ]);
  const marketOffers = await loadBestMarketOffersSafely(market);

  return (
    <BuilderComponentComparisonPage
      catalogs={catalogs}
      marketOffers={marketOffers}
    />
  );
}
