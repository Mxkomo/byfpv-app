import type { Metadata } from "next";

const SHARE_DESCRIPTION_MAX_LENGTH = 200;

export function truncateShareDescription(text: string | null | undefined) {
  const normalized = text?.replace(/\s+/g, " ").trim() ?? "";
  if (normalized.length === 0) return null;

  return normalized.length <= SHARE_DESCRIPTION_MAX_LENGTH
    ? normalized
    : `${normalized.slice(0, SHARE_DESCRIPTION_MAX_LENGTH - 1).trimEnd()}…`;
}

/**
 * Titre/description Open Graph et Twitter d'une page partageable. L'image
 * vient du fichier opengraph-image.tsx de la route (les images déclarées
 * par fichier ont priorité sur celles de generateMetadata) ; Twitter/X
 * reprend og:image. Un objet openGraph déclaré par une page remplace
 * entièrement celui du layout : siteName, locale et type sont donc
 * redéclarés ici.
 */
export function buildShareMetadata({
  title,
  description,
  path,
  ogLocale,
  type = "article",
}: {
  title: string;
  description: string;
  path: string;
  ogLocale: string;
  type?: "article" | "website";
}): Pick<Metadata, "description" | "openGraph" | "twitter"> {
  return {
    description,
    openGraph: {
      type,
      siteName: "ByFPV",
      locale: ogLocale,
      title,
      description,
      url: path,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
  };
}
