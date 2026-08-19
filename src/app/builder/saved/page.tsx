import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { getActiveMarketCountryCode } from "@/lib/market/market-server";
import { loadBestBuilderPublicMarketOffers } from "@/server/builder-public-market-offers";
import { getBuilderPublicMarketOffersRuntime } from "@/server/builder-public-market-offers/builder-public-market-offers-runtime";
import type { BuilderPublicMarketOffer } from "@/features/builder/builder-public-market-offer";
import { loadBuilderCatalogs } from "../load-builder-catalogs";
import { SavedBuilderConfigurationsPage } from "./saved-builder-configurations-page";

export const metadata: Metadata = {
  title: "Mes configurations — ByFPV",
  alternates: { canonical: "/builder/saved" },
};

export default async function SavedBuilderConfigurationsRoute() {
  const [catalogs, supabase, market] = await Promise.all([
    loadBuilderCatalogs(),
    createClient(),
    getActiveMarketCountryCode(),
  ]);
  const {
    data: { user },
  } = await supabase.auth.getUser();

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
    <SavedBuilderConfigurationsPage
      catalogs={catalogs}
      marketOffers={marketOffers}
      isSignedIn={user !== null}
    />
  );
}
