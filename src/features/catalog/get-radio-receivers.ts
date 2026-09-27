import { loadActiveCategoryComponentRows } from "./load-active-category-component-rows";
import {
  mapRadioReceiverRows,
  type CatalogRadioReceiver,
  type ComponentRadioReceiverRow,
} from "./radio-receiver-catalog";

export type {
  CatalogRadioReceiver,
  ComponentRadioReceiverRow,
} from "./radio-receiver-catalog";

const RADIO_RECEIVER_CATEGORY_SLUG = "radio-receiver";

export class RadioReceiverCategoryNotFoundError extends Error {
  constructor() {
    super("La categorie radio-receiver est introuvable dans le catalogue.");
    this.name = "RadioReceiverCategoryNotFoundError";
  }
}

export class RadioReceiverCatalogSupabaseError extends Error {
  constructor(action: string) {
    super(
      `Impossible de charger le catalogue des recepteurs radio (${action}).`,
    );
    this.name = "RadioReceiverCatalogSupabaseError";
  }
}

export async function getRadioReceivers(): Promise<
  CatalogRadioReceiver[]
> {
  const rows = await loadActiveCategoryComponentRows<ComponentRadioReceiverRow>(RADIO_RECEIVER_CATEGORY_SLUG, {
    categoryNotFound: () => new RadioReceiverCategoryNotFoundError(),
    supabase: (action) => new RadioReceiverCatalogSupabaseError(action),
  });

  return mapRadioReceiverRows(rows);
}
