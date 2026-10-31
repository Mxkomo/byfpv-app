import { getTranslations } from "next-intl/server";
import { isBuilderComponentRouteSlug } from "../../../../../../features/builder/builder-component-routes";
import { loadComponentShare } from "../../../../../share-card/share-card-data";
import { resolveComponentFamilyRoute } from "../../../../../../features/catalog/component-families";
import { loadComponentFamilies } from "../../../../../../features/catalog/load-component-families";
import {
  renderShareCard,
  SHARE_CARD_CONTENT_TYPE,
  SHARE_CARD_SIZE,
} from "../../../../../share-card/share-card-image";

export const alt = "ByFPV";
export const size = SHARE_CARD_SIZE;
export const contentType = SHARE_CARD_CONTENT_TYPE;

export default async function ComponentOpengraphImage({
  params,
}: {
  params: Promise<{ locale: string; category: string; slug: string }>;
}) {
  const { locale, category, slug } = await params;
  const component = isBuilderComponentRouteSlug(category)
    ? await loadComponentShare(category, slug)
    : null;

  const tCategories = await getTranslations({ locale, namespace: "Builder.categories" });

  if (!component) {
    // A family's own slug: its name, with a variant's picture.
    const route = isBuilderComponentRouteSlug(category)
      ? resolveComponentFamilyRoute(await loadComponentFamilies(), category, slug)
      : null;

    if (route?.kind === "family") {
      const variant = await loadComponentShare(category, route.family.memberSlugs[0]);
      return renderShareCard({
        title: `${route.family.brand} ${route.family.name}`,
        subtitle: tCategories(category),
        imageUrl: route.family.imageUrl ?? variant?.imageUrl ?? null,
      });
    }

    return renderShareCard({ title: "ByFPV", subtitle: null, imageUrl: null });
  }

  return renderShareCard({
    title: `${component.brand} ${component.model}`,
    subtitle: tCategories(category),
    imageUrl: component.imageUrl,
  });
}
