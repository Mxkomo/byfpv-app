import { notFound } from "next/navigation";
import {
  BUILDER_COMPONENT_ROUTE_SLUGS,
  getBuilderComponentRoute,
  isBuilderComponentRouteSlug,
} from "../../../../../features/builder/builder-component-routes";
import { getActiveMarketCountryCode } from "@/lib/market/market-server";
import { loadBestBuilderPublicMarketOffers } from "@/server/builder-public-market-offers";
import { getBuilderPublicMarketOffersRuntime } from "@/server/builder-public-market-offers/builder-public-market-offers-runtime";
import type { BuilderPublicMarketOffer } from "@/features/builder/builder-public-market-offer";
import { loadBuilderCatalogs } from "../../load-builder-catalogs";
import { ComponentSelectionPage } from "../component-selection-page";

export const dynamicParams = false;

export function generateStaticParams() {
  return BUILDER_COMPONENT_ROUTE_SLUGS.map((componentType) => ({
    componentType,
  }));
}

export default async function BuilderComponentSelectionPage({
  params,
}: {
  params: Promise<{ componentType: string }>;
}) {
  const { componentType } = await params;
  const category = getBuilderComponentRoute(componentType);

  if (!category || !isBuilderComponentRouteSlug(componentType)) {
    notFound();
  }

  const [catalogs, market] = await Promise.all([
    loadBuilderCatalogs(),
    getActiveMarketCountryCode(),
  ]);
  let marketOffers: Record<string, BuilderPublicMarketOffer> = {};
  try {
    const runtime = getBuilderPublicMarketOffersRuntime();
    marketOffers = await loadBestBuilderPublicMarketOffers({
      repository: runtime.repository,
      market,
    });
  } catch {
    // DATABASE_URL absent ou offres indisponibles — on continue sans offres
  }

  return (
    <ComponentSelectionPage
      componentType={componentType}
      catalogs={catalogs}
      marketOffers={marketOffers}
    />
  );
}
