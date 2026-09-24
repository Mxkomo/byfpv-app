import { getTranslations } from "next-intl/server";
import { isBuilderComponentRouteSlug } from "../../../../../../features/builder/builder-component-routes";
import { loadComponentShare } from "../../../../../share-card/share-card-data";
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

  if (!component) {
    return renderShareCard({ title: "ByFPV", subtitle: null, imageUrl: null });
  }

  const tCategories = await getTranslations({ locale, namespace: "Builder.categories" });

  return renderShareCard({
    title: `${component.brand} ${component.model}`,
    subtitle: tCategories(category),
    imageUrl: component.imageUrl,
  });
}
