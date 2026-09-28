import { getTranslations } from "next-intl/server";
import { loadSharedBuildShare } from "../../../share-card/share-card-data";
import {
  renderShareCard,
  SHARE_CARD_CONTENT_TYPE,
  SHARE_CARD_SIZE,
} from "../../../share-card/share-card-image";

export const alt = "ByFPV";
export const size = SHARE_CARD_SIZE;
export const contentType = SHARE_CARD_CONTENT_TYPE;

export default async function SharedBuildOpengraphImage({
  params,
}: {
  params: Promise<{ locale: string; buildId: string }>;
}) {
  const { locale, buildId } = await params;
  const [build, t] = await Promise.all([
    loadSharedBuildShare(buildId),
    getTranslations({ locale, namespace: "ShareCard" }),
  ]);

  if (!build) {
    return renderShareCard({ title: "ByFPV", subtitle: null, imageUrl: null });
  }

  return renderShareCard({
    title: build.name,
    subtitle: build.authorUsername
      ? t("buildSubtitle", { username: build.authorUsername })
      : t("buildSubtitleAnonymous"),
    imageUrl: build.photoUrl,
  });
}
