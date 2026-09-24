import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { getLocalizedAlternates } from "../../../../../i18n/alternates";
import { getActiveMarketCountryCode } from "@/lib/market/market-server";
import { loadBestBuilderPublicMarketOffers } from "@/server/builder-public-market-offers";
import { getBuilderPublicMarketOffersRuntime } from "@/server/builder-public-market-offers/builder-public-market-offers-runtime";
import type { BuilderPublicMarketOffer } from "@/features/builder/builder-public-market-offer";
import { loadBuilderCatalogs } from "../../load-builder-catalogs";
import { FcEscStackSelectionPage } from "./stack-selection-page";

export async function generateMetadata(): Promise<Metadata> {
  const [t, tMeta, locale] = await Promise.all([
    getTranslations("Builder.selectionPage.title"),
    getTranslations("BuilderMeta"),
    getLocale(),
  ]);

  return {
    title: `${t("fc-esc-stack")} — ByFPV`,
    description: tMeta("metaDescription"),
    alternates: getLocalizedAlternates(locale, "/builder/select/fc-esc-stack"),
  };
}

export default async function FcEscStackSelectionRoute() {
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

  return <FcEscStackSelectionPage catalogs={catalogs} marketOffers={marketOffers} />;
}
