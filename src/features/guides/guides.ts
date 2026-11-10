// Editorial guides (/guides/<slug>): the text is MDX in the repository
// (src/content/guides/<id>.<locale>.mdx, loaded by guide-content.ts), the
// title, h1 and description live in messages/<locale>.json under
// Guides.guides.<id>; the slugs are per locale, like the reference builds.

import { createCatalogCategoryPath } from "../../app/[locale]/components/catalog-categories";

export const GUIDE_LOCALES = ["fr", "en"] as const;
export type GuideLocale = (typeof GUIDE_LOCALES)[number];

/** A link shown under the guide: its label is Guides.guides.<id>.related.<key>. */
export type GuideRelatedLink = Readonly<{ key: string; href: string }>;

export type Guide = Readonly<{
  /** Stable key: messages Guides.guides.<id> and the MDX file names, never shown. */
  id: string;
  slugs: Readonly<Record<GuideLocale, string>>;
  /** ISO dates: Article datePublished / dateModified, sitemap lastModified,
   * and the "updated on" date shown on the page. */
  publishedAt: string;
  updatedAt: string;
  related: readonly GuideRelatedLink[];
}>;

const ANTENNAS_PATH = createCatalogCategoryPath("video-antenna");

export const ANTENNA_CONNECTORS_GUIDE_ID = "antenna-connectors";
export const VIDEO_SYSTEMS_GUIDE_ID = "video-systems";

// Listed on /guides in this order.
export const GUIDES: readonly Guide[] = [
  {
    id: VIDEO_SYSTEMS_GUIDE_ID,
    slugs: {
      fr: "analogique-dji-walksnail-hdzero-systeme-video-fpv",
      en: "fpv-video-system-analog-dji-walksnail-hdzero",
    },
    publishedAt: "2026-11-10",
    updatedAt: "2026-11-10",
    related: [
      { key: "videoTransmitters", href: createCatalogCategoryPath("video-transmitter") },
      { key: "fpvCameras", href: createCatalogCategoryPath("fpv-camera") },
      { key: "digitalVtxSystems", href: createCatalogCategoryPath("digital-vtx-system") },
    ],
  },
  {
    id: ANTENNA_CONNECTORS_GUIDE_ID,
    slugs: {
      fr: "connecteur-antenne-fpv-mmcx-sma-ufl",
      en: "fpv-antenna-connector-mmcx-sma-ufl",
    },
    publishedAt: "2026-11-09",
    updatedAt: "2026-11-10",
    // Catalog filter tokens (catalog-filter-url.ts): the connector value,
    // lower-cased.
    related: [
      { key: "mmcx", href: `${ANTENNAS_PATH}?connector=mmcx` },
      { key: "sma", href: `${ANTENNAS_PATH}?connector=sma` },
      { key: "ufl", href: `${ANTENNAS_PATH}?connector=u.fl` },
    ],
  },
];

export const GUIDES_INDEX_PATH = "/guides";

export function getGuidePath(guide: Guide, locale: GuideLocale) {
  return `${GUIDES_INDEX_PATH}/${guide.slugs[locale]}`;
}

export function isGuideLocale(locale: string): locale is GuideLocale {
  return (GUIDE_LOCALES as readonly string[]).includes(locale);
}

export function findGuideById(id: string, guides: readonly Guide[] = GUIDES) {
  return guides.find((guide) => guide.id === id) ?? null;
}

/** The guide a slug names, in any locale — the page redirects a slug of the
 * other language to the visitor's (a language switch keeps the path). */
export function findGuideBySlug(
  slug: string,
  guides: readonly Guide[] = GUIDES,
): { guide: Guide; locale: GuideLocale } | null {
  for (const guide of guides) {
    for (const locale of GUIDE_LOCALES) {
      if (guide.slugs[locale] === slug) return { guide, locale };
    }
  }
  return null;
}
