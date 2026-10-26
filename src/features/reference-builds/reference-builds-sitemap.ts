import type { MetadataRoute } from "next";
import { getLocalizedPathname } from "../../i18n/pathnames";
import { routing } from "../../i18n/routing";
import { SITE_URL } from "../../lib/site-url";
import {
  getReferenceBuildPath,
  REFERENCE_BUILDS,
  type ReferenceBuild,
} from "./reference-builds";

/** A reference build's slug is translated: one entry per language, each
 * declaring every language's own path. lastModified is the date of its last
 * part-list review (its prices change daily, its page's substance doesn't). */
export function referenceBuildEntries(
  builds: readonly ReferenceBuild[] = REFERENCE_BUILDS,
): MetadataRoute.Sitemap {
  return builds.flatMap((build) => {
    const languages = Object.fromEntries(
      routing.locales.map((locale) => [
        locale,
        `${SITE_URL}${getLocalizedPathname(locale, getReferenceBuildPath(build, locale))}`,
      ]),
    );
    return routing.locales.map((locale) => ({
      url: languages[locale]!,
      alternates: { languages },
      lastModified: build.reviewedAt,
    }));
  });
}

