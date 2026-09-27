import { loadActiveCategoryComponentRows } from "./load-active-category-component-rows";
import {
  mapMotorRows,
  type CatalogMotor,
  type ComponentMotorRow,
} from "./motor-catalog";

export type { CatalogMotor, ComponentMotorRow } from "./motor-catalog";

const MOTOR_CATEGORY_SLUG = "motor";

export class MotorCategoryNotFoundError extends Error {
  constructor() {
    super("La categorie motor est introuvable dans le catalogue.");
    this.name = "MotorCategoryNotFoundError";
  }
}

export class MotorCatalogSupabaseError extends Error {
  constructor(action: string) {
    super(`Impossible de charger le catalogue des moteurs (${action}).`);
    this.name = "MotorCatalogSupabaseError";
  }
}

export async function getMotors(): Promise<CatalogMotor[]> {
  const rows = await loadActiveCategoryComponentRows<ComponentMotorRow>(MOTOR_CATEGORY_SLUG, {
    categoryNotFound: () => new MotorCategoryNotFoundError(),
    supabase: (action) => new MotorCatalogSupabaseError(action),
  });

  return mapMotorRows(rows);
}
