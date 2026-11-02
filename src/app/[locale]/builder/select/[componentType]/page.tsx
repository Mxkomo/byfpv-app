import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { getLocalizedAlternates } from "../../../../../i18n/alternates";
import { notFound } from "next/navigation";
import { getBuilderComponentRoute } from "../../../../../features/builder/builder-component-routes";
import { getActiveMarketCountryCode } from "@/lib/market/market-server";
import { loadBestMarketOffersSafely } from "@/server/builder-public-market-offers";
import { loadBuilderCatalogs } from "../../load-builder-catalogs";
import {
  SELECTABLE_COMPONENT_ROUTE_SLUGS,
  type SelectableComponentRouteSlug,
} from "../../builder-selection-adapters";
import { loadComponentFamilies } from "@/features/catalog/load-component-families";
import { ComponentSelectionPage, type SelectionFamilies } from "../component-selection-page";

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

  const [catalogs, market, allFamilies] = await Promise.all([
    loadBuilderCatalogs(),
    getActiveMarketCountryCode(),
    loadComponentFamilies(),
  ]);
  const marketOffers = await loadBestMarketOffersSafely(market);
  // Une ligne par famille : le client ne reçoit que les familles de la
  // catégorie, par slug de variante. Sans familles (lecture en échec), chaque
  // fiche reste une ligne, comme avant.
  const families: SelectionFamilies = Object.fromEntries(
    allFamilies
      .filter((family) => family.categorySlug === componentType)
      .flatMap((family) =>
        family.memberSlugs.map((slug) => [slug, { slug: family.slug, name: family.name, brand: family.brand }]),
      ),
  );

  return (
    <ComponentSelectionPage
      componentType={componentType}
      catalogs={catalogs}
      marketOffers={marketOffers}
      families={families}
    />
  );
}
