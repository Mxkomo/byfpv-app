import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { getLocalizedAlternates } from "../../../i18n/alternates";
import { BuilderDashboard } from "./builder-dashboard";
import { loadBuilderCatalogs } from "./load-builder-catalogs";
import { getActiveMarketCountryCode } from "@/lib/market/market-server";
import { loadBestBuilderPublicMarketOffers } from "@/server/builder-public-market-offers";
import { getBuilderPublicMarketOffersRuntime } from "@/server/builder-public-market-offers/builder-public-market-offers-runtime";
import type { BuilderPublicMarketOffer } from "@/features/builder/builder-public-market-offer";
import type { MarketCountryCode } from "@/lib/market/market-context";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("BuilderMeta");

  return {
    title: t("metaTitle"),
    description: t("metaDescription"),
    alternates: getLocalizedAlternates(await getLocale(), "/builder"),
  };
}

/** market resolves near-instantly (see getActiveMarketCountryCode) but
 * loadBestBuilderPublicMarketOffers is a real query — it must run
 * alongside loadBuilderCatalogs(), not after it, to avoid two sequential
 * network round-trip phases on every page load. */
async function loadMarketOffersSafely(
  market: MarketCountryCode,
): Promise<Record<string, BuilderPublicMarketOffer>> {
  try {
    const runtime = getBuilderPublicMarketOffersRuntime();
    return await loadBestBuilderPublicMarketOffers({
      repository: runtime.repository,
      market,
    });
  } catch {
    // DATABASE_URL absent ou offres indisponibles — on continue sans offres
    return {};
  }
}

export default async function BuilderPage() {
  const market = await getActiveMarketCountryCode();
  const [catalogs, marketOffers] = await Promise.all([
    loadBuilderCatalogs(),
    loadMarketOffersSafely(market),
  ]);

  return <BuilderDashboard catalogs={catalogs} marketOffers={marketOffers} />;
}
