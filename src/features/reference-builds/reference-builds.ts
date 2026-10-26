// Reference builds: curated, reviewed part lists published as landing pages
// (/builds/<slug>), priced live from the same offers as the Builder and
// checked by the same compatibility engine. Every build here was validated by
// a pilot before publication: change a part only with that review again.
//
// Texts live in messages/<locale>.json under ReferenceBuilds.builds.<id>
// (title, h1, description, intro, why…); the slugs are per locale.

import type { BuilderSelectionIds } from "../../app/[locale]/builder/builder-battery-selection";
import type { BuilderResultComponentSlug } from "../builder/builder-result";

export const REFERENCE_BUILD_LOCALES = ["fr", "en"] as const;
export type ReferenceBuildLocale = (typeof REFERENCE_BUILD_LOCALES)[number];

export type ReferenceBuild = Readonly<{
  /** Stable key: messages ReferenceBuilds.builds.<id>, never shown. */
  id: string;
  slugs: Readonly<Record<ReferenceBuildLocale, string>>;
  /** Catalog slugs (an FC + ESC stack: its bundle slug), by Builder slot. */
  components: Readonly<Partial<Record<keyof BuilderSelectionIds, string>>>;
  /** Shown with their price but never in the total (an optional GPS). */
  optionalCategories: readonly BuilderResultComponentSlug[];
  /** "under N €" in the title, only while the healthy live total is at or
   * below it; null: never a price in the title. */
  titlePriceCeilingCents: number | null;
  /** Date of the last pilot review of the part list (sitemap lastModified). */
  reviewedAt: string;
}>;

export const REFERENCE_BUILDS: readonly ReferenceBuild[] = [];

export const REFERENCE_BUILDS_INDEX_PATH = "/builds";

export function getReferenceBuildPath(build: ReferenceBuild, locale: ReferenceBuildLocale) {
  return `${REFERENCE_BUILDS_INDEX_PATH}/${build.slugs[locale]}`;
}

export function isReferenceBuildLocale(locale: string): locale is ReferenceBuildLocale {
  return (REFERENCE_BUILD_LOCALES as readonly string[]).includes(locale);
}

/** The build a slug names, in any locale — the page redirects a slug of the
 * other language to the visitor's (a language switch keeps the path). */
export function findReferenceBuildBySlug(
  slug: string,
  builds: readonly ReferenceBuild[] = REFERENCE_BUILDS,
): { build: ReferenceBuild; locale: ReferenceBuildLocale } | null {
  for (const build of builds) {
    for (const locale of REFERENCE_BUILD_LOCALES) {
      if (build.slugs[locale] === slug) return { build, locale };
    }
  }
  return null;
}
