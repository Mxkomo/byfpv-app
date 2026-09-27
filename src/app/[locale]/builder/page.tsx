import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { getLocalizedAlternates } from "../../../i18n/alternates";
import { BuilderDashboard } from "./builder-dashboard";
import { loadBuilderCatalogs } from "./load-builder-catalogs";
import { getActiveMarketCountryCode } from "@/lib/market/market-server";
import { loadBestMarketOffersSafely } from "@/server/builder-public-market-offers";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("BuilderMeta");

  return {
    title: t("metaTitle"),
    description: t("metaDescription"),
    alternates: getLocalizedAlternates(await getLocale(), "/builder"),
  };
}

export default async function BuilderPage() {
  const market = await getActiveMarketCountryCode();
  const [catalogs, marketOffers] = await Promise.all([
    loadBuilderCatalogs(),
    loadBestMarketOffersSafely(market),
  ]);

  return <BuilderDashboard catalogs={catalogs} marketOffers={marketOffers} />;
}
