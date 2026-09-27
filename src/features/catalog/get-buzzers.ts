import { loadActiveCategoryComponentRows } from "./load-active-category-component-rows";
import {
  mapBuzzerRows,
  type CatalogBuzzer,
  type ComponentBuzzerRow,
} from "./buzzer-catalog";

export type { CatalogBuzzer, ComponentBuzzerRow } from "./buzzer-catalog";

const BUZZER_CATEGORY_SLUG = "buzzer";

export class BuzzerCategoryNotFoundError extends Error {
  constructor() {
    super("La categorie buzzer est introuvable dans le catalogue.");
    this.name = "BuzzerCategoryNotFoundError";
  }
}

export class BuzzerCatalogSupabaseError extends Error {
  constructor(action: string) {
    super(`Impossible de charger le catalogue des buzzers (${action}).`);
    this.name = "BuzzerCatalogSupabaseError";
  }
}

export async function getBuzzers(): Promise<CatalogBuzzer[]> {
  const rows = await loadActiveCategoryComponentRows<ComponentBuzzerRow>(BUZZER_CATEGORY_SLUG, {
    categoryNotFound: () => new BuzzerCategoryNotFoundError(),
    supabase: (action) => new BuzzerCatalogSupabaseError(action),
  });

  return mapBuzzerRows(rows);
}
