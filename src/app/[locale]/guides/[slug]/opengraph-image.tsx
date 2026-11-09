import { getTranslations } from "next-intl/server";
import {
  renderShareCard,
  SHARE_CARD_CONTENT_TYPE,
  SHARE_CARD_SIZE,
} from "../../../share-card/share-card-image";
import { findGuideBySlug, isGuideLocale } from "@/features/guides/guides";

export const alt = "ByFPV";
export const size = SHARE_CARD_SIZE;
export const contentType = SHARE_CARD_CONTENT_TYPE;

export default async function GuideOpengraphImage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  const found = findGuideBySlug(decodeURIComponent(slug));
  if (!found || !isGuideLocale(locale)) {
    return renderShareCard({ title: "ByFPV", subtitle: null, imageUrl: null });
  }

  const t = await getTranslations({ locale, namespace: "Guides" });
  return renderShareCard({
    title: t(`guides.${found.guide.id}.cardTitle`),
    subtitle: t("page.ogSubtitle"),
    imageUrl: null,
  });
}
