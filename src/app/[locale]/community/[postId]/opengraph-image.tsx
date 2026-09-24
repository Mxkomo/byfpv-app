import { getTranslations } from "next-intl/server";
import { loadCommunityPostShare } from "../../../share-card/share-card-data";
import {
  renderShareCard,
  SHARE_CARD_CONTENT_TYPE,
  SHARE_CARD_SIZE,
} from "../../../share-card/share-card-image";

export const alt = "ByFPV";
export const size = SHARE_CARD_SIZE;
export const contentType = SHARE_CARD_CONTENT_TYPE;

export default async function CommunityPostOpengraphImage({
  params,
}: {
  params: Promise<{ locale: string; postId: string }>;
}) {
  const { locale, postId } = await params;
  const [post, t] = await Promise.all([
    loadCommunityPostShare(postId),
    getTranslations({ locale, namespace: "ShareCard" }),
  ]);

  if (!post) {
    return renderShareCard({ title: "ByFPV", subtitle: null, imageUrl: null });
  }

  return renderShareCard({
    title: post.title,
    subtitle: post.authorUsername
      ? t("postSubtitle", { username: post.authorUsername })
      : t("postSubtitleAnonymous"),
    imageUrl: post.photoUrl,
  });
}
