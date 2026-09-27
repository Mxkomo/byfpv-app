import { loadActiveCategoryComponentRows } from "./load-active-category-component-rows";
import {
  mapDigitalVtxSystemRows,
  type CatalogDigitalVtxSystem,
  type ComponentDigitalVtxSystemRow,
} from "./digital-vtx-system-catalog";

export type {
  CatalogDigitalVtxSystem,
  ComponentDigitalVtxSystemRow,
} from "./digital-vtx-system-catalog";

const DIGITAL_VTX_SYSTEM_CATEGORY_SLUG = "digital-vtx-system";

export class DigitalVtxSystemCategoryNotFoundError extends Error {
  constructor() {
    super(
      "La categorie digital-vtx-system est introuvable dans le catalogue.",
    );
    this.name = "DigitalVtxSystemCategoryNotFoundError";
  }
}

export class DigitalVtxSystemCatalogSupabaseError extends Error {
  constructor(action: string) {
    super(
      `Impossible de charger le catalogue des systemes video numeriques (${action}).`,
    );
    this.name = "DigitalVtxSystemCatalogSupabaseError";
  }
}

export async function getDigitalVtxSystems(): Promise<CatalogDigitalVtxSystem[]> {
  const rows = await loadActiveCategoryComponentRows<ComponentDigitalVtxSystemRow>(DIGITAL_VTX_SYSTEM_CATEGORY_SLUG, {
    categoryNotFound: () => new DigitalVtxSystemCategoryNotFoundError(),
    supabase: (action) => new DigitalVtxSystemCatalogSupabaseError(action),
  });

  return mapDigitalVtxSystemRows(rows);
}
