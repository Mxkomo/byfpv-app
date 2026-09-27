import { loadActiveCategoryComponentRows } from "./load-active-category-component-rows";
import {
  mapBatteryRows,
  type CatalogBattery,
  type ComponentBatteryRow,
} from "./battery-catalog";

export type { CatalogBattery, ComponentBatteryRow } from "./battery-catalog";

const BATTERY_CATEGORY_SLUG = "battery";

export class BatteryCategoryNotFoundError extends Error {
  constructor() {
    super("La categorie battery est introuvable dans le catalogue.");
    this.name = "BatteryCategoryNotFoundError";
  }
}

export class BatteryCatalogSupabaseError extends Error {
  constructor(action: string) {
    super(`Impossible de charger le catalogue des batteries (${action}).`);
    this.name = "BatteryCatalogSupabaseError";
  }
}

export async function getBatteries(): Promise<CatalogBattery[]> {
  const rows = await loadActiveCategoryComponentRows<ComponentBatteryRow>(BATTERY_CATEGORY_SLUG, {
    categoryNotFound: () => new BatteryCategoryNotFoundError(),
    supabase: (action) => new BatteryCatalogSupabaseError(action),
  });

  return mapBatteryRows(rows);
}
