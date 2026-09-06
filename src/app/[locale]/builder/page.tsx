import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { BuilderDashboard } from "./builder-dashboard";
import { loadBuilderCatalogs } from "./load-builder-catalogs";
import { getActiveMarketCountryCode } from "@/lib/market/market-server";
import { loadBestBuilderPublicMarketOffers } from "@/server/builder-public-market-offers";
import { getBuilderPublicMarketOffersRuntime } from "@/server/builder-public-market-offers/builder-public-market-offers-runtime";
import type { BuilderPublicMarketOffer } from "@/features/builder/builder-public-market-offer";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("BuilderMeta");

  return {
    title: t("metaTitle"),
    description: t("metaDescription"),
    alternates: { canonical: "/builder" },
  };
}

export default async function BuilderPage() {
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

  return <BuilderDashboard catalogs={catalogs} marketOffers={marketOffers} />;
}
