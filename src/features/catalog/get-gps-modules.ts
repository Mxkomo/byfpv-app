import { loadActiveCategoryComponentRows } from "./load-active-category-component-rows";
import {
  mapGpsModuleRows,
  type CatalogGpsModule,
  type ComponentGpsModuleRow,
} from "./gps-module-catalog";

export type {
  CatalogGpsModule,
  ComponentGpsModuleRow,
} from "./gps-module-catalog";

const GPS_MODULE_CATEGORY_SLUG = "gps-module";

export class GpsModuleCategoryNotFoundError extends Error {
  constructor() {
    super("La categorie gps-module est introuvable dans le catalogue.");
    this.name = "GpsModuleCategoryNotFoundError";
  }
}

export class GpsModuleCatalogSupabaseError extends Error {
  constructor(action: string) {
    super(`Impossible de charger le catalogue des modules GPS (${action}).`);
    this.name = "GpsModuleCatalogSupabaseError";
  }
}

export async function getGpsModules(): Promise<CatalogGpsModule[]> {
  const rows = await loadActiveCategoryComponentRows<ComponentGpsModuleRow>(GPS_MODULE_CATEGORY_SLUG, {
    categoryNotFound: () => new GpsModuleCategoryNotFoundError(),
    supabase: (action) => new GpsModuleCatalogSupabaseError(action),
  });

  return mapGpsModuleRows(rows);
}
