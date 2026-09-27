import { loadActiveCategoryComponentRows } from "./load-active-category-component-rows";
import {
  mapEscRows,
  type CatalogEsc,
  type ComponentEscRow,
} from "./esc-catalog";

export type { CatalogEsc, ComponentEscRow } from "./esc-catalog";

const ESC_CATEGORY_SLUG = "esc";

export class EscCategoryNotFoundError extends Error {
  constructor() {
    super("La categorie esc est introuvable dans le catalogue.");
    this.name = "EscCategoryNotFoundError";
  }
}

export class EscCatalogSupabaseError extends Error {
  constructor(action: string) {
    super(`Impossible de charger le catalogue des ESC (${action}).`);
    this.name = "EscCatalogSupabaseError";
  }
}

export async function getEscs(): Promise<CatalogEsc[]> {
  const rows = await loadActiveCategoryComponentRows<ComponentEscRow>(ESC_CATEGORY_SLUG, {
    categoryNotFound: () => new EscCategoryNotFoundError(),
    supabase: (action) => new EscCatalogSupabaseError(action),
  });

  return mapEscRows(rows);
}
