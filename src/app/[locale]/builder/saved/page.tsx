import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { getLocalizedAlternates } from "../../../../i18n/alternates";
import { getCurrentUserProfile } from "../../auth/get-current-user-profile";
import { getActiveMarketCountryCode } from "@/lib/market/market-server";
import { loadBestMarketOffersSafely } from "@/server/builder-public-market-offers";
import { loadBuilderCatalogs } from "../load-builder-catalogs";
import { SavedBuilderConfigurationsPage } from "./saved-builder-configurations-page";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Builder.saved");

  return {
    title: t("metaTitle"),
    alternates: getLocalizedAlternates(await getLocale(), "/builder/saved"),
  };
}

export default async function SavedBuilderConfigurationsRoute() {
  const [catalogs, profile, market] = await Promise.all([
    loadBuilderCatalogs(),
    getCurrentUserProfile(),
    getActiveMarketCountryCode(),
  ]);

  const marketOffers = await loadBestMarketOffersSafely(market);

  return (
    <SavedBuilderConfigurationsPage
      catalogs={catalogs}
      marketOffers={marketOffers}
      isSignedIn={profile !== null}
      username={profile?.username ?? null}
    />
  );
}
