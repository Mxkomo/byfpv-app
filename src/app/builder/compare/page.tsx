import { BuilderComponentComparisonPage } from "./builder-component-comparison-page";
import { loadBuilderCatalogs } from "../load-builder-catalogs";
import { getActiveMarketCountryCode } from "@/lib/market/market-server";
import { loadBestBuilderPublicMarketOffers } from "@/server/builder-public-market-offers";
import { getBuilderPublicMarketOffersRuntime } from "@/server/builder-public-market-offers/builder-public-market-offers-runtime";
import type { BuilderPublicMarketOffer } from "@/features/builder/builder-public-market-offer";

export default async function BuilderCompareRoutePage() {
  const [catalogs, market] = await Promise.all([
    loadBuilderCatalogs(),
    getActiveMarketCountryCode(),
  ]);
  const marketOffers = await loadBestBuilderPublicMarketOffers({
    repository: getBuilderPublicMarketOffersRuntime().repository,
    market,
  }).catch((): Record<string, BuilderPublicMarketOffer> => ({}));

  return (
    <BuilderComponentComparisonPage
      catalogs={catalogs}
      marketOffers={marketOffers}
    />
  );
}
