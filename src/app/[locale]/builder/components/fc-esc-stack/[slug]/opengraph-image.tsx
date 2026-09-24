import { getTranslations } from "next-intl/server";
import { loadStackShare } from "../../../../../share-card/share-card-data";
import {
  renderShareCard,
  SHARE_CARD_CONTENT_TYPE,
  SHARE_CARD_SIZE,
} from "../../../../../share-card/share-card-image";

export const alt = "ByFPV";
export const size = SHARE_CARD_SIZE;
export const contentType = SHARE_CARD_CONTENT_TYPE;

export default async function StackOpengraphImage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  const [stack, t] = await Promise.all([
    loadStackShare(slug),
    getTranslations({ locale, namespace: "ShareCard" }),
  ]);

  if (!stack) {
    return renderShareCard({ title: "ByFPV", subtitle: null, imageUrl: null });
  }

  return renderShareCard({
    title: `${stack.brand} ${stack.model}`,
    subtitle: t("stackCategory"),
    imageUrl: stack.imageUrl,
  });
}
