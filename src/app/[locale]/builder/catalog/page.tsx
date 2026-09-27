import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { getLocalizedAlternates } from "../../../../i18n/alternates";
import { BuilderCatalogPage } from "./builder-catalog-page";
import { loadBuilderCatalogs } from "../load-builder-catalogs";
import { getActiveMarketCountryCode } from "@/lib/market/market-server";
import { loadBestMarketOffersSafely } from "@/server/builder-public-market-offers";

export async function generateMetadata(): Promise<Metadata> {
  const [t, tMeta, locale] = await Promise.all([
    getTranslations("BuilderCatalog"),
    getTranslations("BuilderMeta"),
    getLocale(),
  ]);

  return {
    title: `${t("title")} — ByFPV`,
    description: tMeta("metaDescription"),
    alternates: getLocalizedAlternates(locale, "/builder/catalog"),
  };
}

export default async function BuilderCatalogRoutePage() {
  const [catalogs, market] = await Promise.all([
    loadBuilderCatalogs(),
    getActiveMarketCountryCode(),
  ]);
  const marketOffers = await loadBestMarketOffersSafely(market);

  return <BuilderCatalogPage catalogs={catalogs} marketOffers={marketOffers} />;
}
