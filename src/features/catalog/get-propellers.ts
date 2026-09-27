import { loadActiveCategoryComponentRows } from "./load-active-category-component-rows";
import {
  mapPropellerRows,
  type CatalogPropeller,
  type ComponentPropellerRow,
} from "./propeller-catalog";

export type { CatalogPropeller, ComponentPropellerRow } from "./propeller-catalog";

const PROPELLER_CATEGORY_SLUG = "propeller";

export class PropellerCategoryNotFoundError extends Error {
  constructor() {
    super("La categorie propeller est introuvable dans le catalogue.");
    this.name = "PropellerCategoryNotFoundError";
  }
}

export class PropellerCatalogSupabaseError extends Error {
  constructor(action: string) {
    super(`Impossible de charger le catalogue des helices (${action}).`);
    this.name = "PropellerCatalogSupabaseError";
  }
}

export async function getPropellers(): Promise<CatalogPropeller[]> {
  const rows = await loadActiveCategoryComponentRows<ComponentPropellerRow>(PROPELLER_CATEGORY_SLUG, {
    categoryNotFound: () => new PropellerCategoryNotFoundError(),
    supabase: (action) => new PropellerCatalogSupabaseError(action),
  });

  return mapPropellerRows(rows);
}
