import type { BuilderComponentRouteSlug } from "@/features/builder/builder-component-routes";

/** Catégories du catalogue public, dans l'ordre de la page d'accueil du
 * catalogue : les 13 catégories de composants plus les stacks FC + ESC. */
export const CATALOG_CATEGORY_SLUGS = [
  "frame",
  "fc-esc-stack",
  "motor",
  "propeller",
  "battery",
  "esc",
  "flight-controller",
  "radio-receiver",
  "video-transmitter",
  "gps-module",
  "buzzer",
  "fpv-camera",
  "video-antenna",
  "digital-vtx-system",
] as const satisfies readonly (BuilderComponentRouteSlug | "fc-esc-stack")[];

export type CatalogCategorySlug = (typeof CATALOG_CATEGORY_SLUGS)[number];

export function isCatalogCategorySlug(value: string): value is CatalogCategorySlug {
  return (CATALOG_CATEGORY_SLUGS as readonly string[]).includes(value);
}

export function createCatalogCategoryPath(category: CatalogCategorySlug) {
  return `/components/${category}` as const;
}
