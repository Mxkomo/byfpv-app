import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { getLocalizedAlternates } from "../../../../../i18n/alternates";
import { notFound } from "next/navigation";
import { getBuilderComponentRoute } from "../../../../../features/builder/builder-component-routes";
import { getActiveMarketCountryCode } from "@/lib/market/market-server";
import { loadBestBuilderPublicMarketOffers } from "@/server/builder-public-market-offers";
import { getBuilderPublicMarketOffersRuntime } from "@/server/builder-public-market-offers/builder-public-market-offers-runtime";
import type { BuilderPublicMarketOffer } from "@/features/builder/builder-public-market-offer";
import { loadBuilderCatalogs } from "../../load-builder-catalogs";
import {
  SELECTABLE_COMPONENT_ROUTE_SLUGS,
  type SelectableComponentRouteSlug,
} from "../../builder-selection-adapters";
import { ComponentSelectionPage } from "../component-selection-page";

export const dynamicParams = false;

function isSelectableComponentRouteSlug(
  slug: string,
): slug is SelectableComponentRouteSlug {
  return (SELECTABLE_COMPONENT_ROUTE_SLUGS as string[]).includes(slug);
}

export function generateStaticParams() {
  return SELECTABLE_COMPONENT_ROUTE_SLUGS.map((componentType) => ({
    componentType,
  }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ componentType: string }>;
}): Promise<Metadata> {
  const { componentType } = await params;

  if (!isSelectableComponentRouteSlug(componentType)) {
    return {};
  }

  const [t, tMeta, locale] = await Promise.all([
    getTranslations("Builder.selectionPage.title"),
    getTranslations("BuilderMeta"),
    getLocale(),
  ]);

  return {
    title: `${t(componentType)} — ByFPV`,
    description: tMeta("metaDescription"),
    alternates: getLocalizedAlternates(locale, `/builder/select/${componentType}`),
  };
}

export default async function BuilderComponentSelectionPage({
  params,
}: {
  params: Promise<{ componentType: string }>;
}) {
  const { componentType } = await params;
  const category = getBuilderComponentRoute(componentType);

  if (!category || !isSelectableComponentRouteSlug(componentType)) {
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
