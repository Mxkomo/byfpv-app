import { getTranslations } from "next-intl/server";
import {
  renderShareCard,
  SHARE_CARD_CONTENT_TYPE,
  SHARE_CARD_SIZE,
} from "../../../share-card/share-card-image";
import { loadBuilderCatalogs } from "../../builder/load-builder-catalogs";
import {
  findReferenceBuildBySlug,
  isReferenceBuildLocale,
} from "@/features/reference-builds/reference-builds";

export const alt = "ByFPV";
export const size = SHARE_CARD_SIZE;
export const contentType = SHARE_CARD_CONTENT_TYPE;

// No price on the card, ever: Reddit, Discord, WhatsApp… cache it, and a
// price there would outlive the offer it came from.
export default async function ReferenceBuildOpengraphImage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  const found = findReferenceBuildBySlug(decodeURIComponent(slug));
  if (!found || !isReferenceBuildLocale(locale)) {
    return renderShareCard({ title: "ByFPV", subtitle: null, imageUrl: null });
  }

  const [t, catalogs] = await Promise.all([
    getTranslations({ locale, namespace: "ReferenceBuilds" }),
    loadBuilderCatalogs(),
  ]);
  const frame = catalogs.frames.find((candidate) => candidate.slug === found.build.components.frameId);

  return renderShareCard({
    title: t(`builds.${found.build.id}.name`),
    subtitle: t("page.ogSubtitle"),
    imageUrl: frame?.imageUrl ?? null,
  });
}
