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

export const REFERENCE_BUILDS: readonly ReferenceBuild[] = [
  {
    id: "five-inch-freestyle-analog-budget",
    slugs: {
      fr: "drone-fpv-5-pouces-freestyle-analogique-budget",
      en: "5-inch-fpv-freestyle-analog-budget-build",
    },
    components: {
      frameId: "axisflying-manta-5-se-v2-squashed-x",
      fcEscStackId: "speedybee-f405-v4-bls-55a-stack",
      motorId: "t-motor-velox-v2306-v3-1950kv",
      propellerId: "hqprop-ethix-s5",
      batteryId: "tattu-r-line-3-0-6s-1300mah-120c",
      radioReceiverId: "radiomaster-rp1-v2-elrs-2-4ghz-nano",
      videoTransmitterId: "speedybee-tx800",
      fpvCameraId: "runcam-robin-3-1200tvl",
      videoAntennaId: "foxeer-lollipop-4-v4-mmcx",
      buzzerId: "vifly-finder-2",
    },
    optionalCategories: [],
    titlePriceCeilingCents: 40_000,
    reviewedAt: "2026-11-30",
  },
  {
    id: "five-inch-freestyle-analog-intermediate",
    slugs: {
      fr: "drone-fpv-5-pouces-freestyle-analogique-intermediaire",
      en: "5-inch-fpv-freestyle-analog-intermediate-build",
    },
    components: {
      frameId: "geprc-vapor-x5",
      fcEscStackId: "speedybee-f7-v3-bl32-50a-stack",
      motorId: "iflight-xing2-2207-1855kv",
      propellerId: "hqprop-ethix-s5",
      batteryId: "tattu-r-line-3-0-6s-1300mah-120c",
      radioReceiverId: "radiomaster-rp1-v2-elrs-2-4ghz-nano",
      videoTransmitterId: "rushfpv-rush-tank-solo-1-6w",
      fpvCameraId: "runcam-phoenix-2-sp",
      videoAntennaId: "foxeer-lollipop-4-v4-mmcx",
      gpsModuleId: "bzgnss-bz-251-m10-compass",
      buzzerId: "vifly-finder-2",
    },
    // The GPS is an upgrade (GPS Rescue), not part of the build's price.
    optionalCategories: ["gps-module"],
    titlePriceCeilingCents: null,
    reviewedAt: "2026-11-30",
  },
];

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
