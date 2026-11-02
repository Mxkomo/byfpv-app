import { cache } from "react";
import { getBatteries } from "@/features/catalog/get-batteries";
import { getBuzzers } from "@/features/catalog/get-buzzers";
import { getDigitalVtxSystems } from "@/features/catalog/get-digital-vtx-systems";
import { getEscs } from "@/features/catalog/get-escs";
import { getFcEscStacks, type CatalogFcEscStack } from "@/features/catalog/get-fc-esc-stacks";
import { getFlightControllers } from "@/features/catalog/get-flight-controllers";
import { getFpvCameras } from "@/features/catalog/get-fpv-cameras";
import { getFrames } from "@/features/catalog/get-frames";
import { getGpsModules } from "@/features/catalog/get-gps-modules";
import { getMotors } from "@/features/catalog/get-motors";
import { getPropellers } from "@/features/catalog/get-propellers";
import { getRadioReceivers } from "@/features/catalog/get-radio-receivers";
import { getVideoAntennas } from "@/features/catalog/get-video-antennas";
import { getVideoTransmitters } from "@/features/catalog/get-video-transmitters";
import { loadComponentFamilies } from "@/features/catalog/load-component-families";
import type { FilterFamilyRef } from "@/features/catalog-filters/catalog-filter-engine";
import { getActiveMarketCountryCode } from "@/lib/market/market-server";
import type { BuilderComponentRouteSlug } from "@/features/builder/builder-component-routes";
import type { BuilderCatalogComponent } from "../builder/builder-selection-adapters";
import type { CatalogCategorySlug } from "./catalog-categories";

export type CatalogCategoryItems =
  | { kind: "components"; category: BuilderComponentRouteSlug; components: BuilderCatalogComponent[] }
  | { kind: "stacks"; stacks: CatalogFcEscStack[] };

// Les getters partagent la lecture mémoïsée de tout le catalogue actif
// (load-active-category-component-rows.ts) : deux requêtes au total.
const COMPONENT_GETTERS: Record<BuilderComponentRouteSlug, () => Promise<BuilderCatalogComponent[]>> = {
  frame: getFrames,
  motor: getMotors,
  propeller: getPropellers,
  battery: getBatteries,
  // Comme dans le Builder : un ESC ou un FC membre d'une stack retirée
  // n'est plus proposé seul.
  esc: async () => (await getEscs()).filter((esc) => esc.bundleMembership?.catalogStatus !== "withdrawn"),
  "flight-controller": async () =>
    (await getFlightControllers()).filter((fc) => fc.bundleMembership?.catalogStatus !== "withdrawn"),
  "radio-receiver": getRadioReceivers,
  "video-transmitter": getVideoTransmitters,
  "gps-module": getGpsModules,
  buzzer: getBuzzers,
  "fpv-camera": getFpvCameras,
  "video-antenna": getVideoAntennas,
  "digital-vtx-system": getDigitalVtxSystems,
};

export const loadCatalogCategoryItems = cache(async (category: CatalogCategorySlug): Promise<CatalogCategoryItems> => {
  if (category === "fc-esc-stack") {
    return { kind: "stacks", stacks: await getFcEscStacks({ market: await getActiveMarketCountryCode() }) };
  }
  return { kind: "components", category, components: await COMPONENT_GETTERS[category]() };
});

/** Familles d'une catégorie, par slug de variante. Sans familles (lecture en
 * échec), chaque fiche reste une ligne. */
export async function loadCatalogCategoryFamilies(category: string): Promise<Record<string, FilterFamilyRef>> {
  return Object.fromEntries(
    (await loadComponentFamilies())
      .filter((family) => family.categorySlug === category)
      .flatMap((family) =>
        family.memberSlugs.map((slug) => [slug, { slug: family.slug, name: family.name, brand: family.brand }]),
      ),
  );
}

/** Nombre de produits d'une catégorie : une famille compte pour un. */
export function countCatalogProducts(items: CatalogCategoryItems, families: Record<string, FilterFamilyRef>) {
  if (items.kind === "stacks") return items.stacks.length;
  const keys = new Set(items.components.map((component) => families[component.slug]?.slug ?? `component:${component.id}`));
  return keys.size;
}
