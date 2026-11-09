import type { MetadataRoute } from "next";
import { getLocalizedPathname } from "../../i18n/pathnames";
import { routing } from "../../i18n/routing";
import { SITE_URL } from "../../lib/site-url";
import { getGuidePath, GUIDES, type Guide } from "./guides";

/** A guide's slug is translated: one entry per language, each declaring
 * every language's own path; lastModified is the guide's update date. */
export function guideEntries(guides: readonly Guide[] = GUIDES): MetadataRoute.Sitemap {
  return guides.flatMap((guide) => {
    const languages = Object.fromEntries(
      routing.locales.map((locale) => [
        locale,
        `${SITE_URL}${getLocalizedPathname(locale, getGuidePath(guide, locale))}`,
      ]),
    );
    return routing.locales.map((locale) => ({
      url: languages[locale]!,
      alternates: { languages },
      lastModified: guide.updatedAt,
    }));
  });
}
