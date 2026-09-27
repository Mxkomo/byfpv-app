import { loadActiveCategoryComponentRows } from "./load-active-category-component-rows";
import {
  mapFrameRows,
  type CatalogFrame,
  type ComponentFrameRow,
} from "./frame-catalog";

export type { CatalogFrame, ComponentFrameRow } from "./frame-catalog";

const FRAME_CATEGORY_SLUG = "frame";

export class FrameCategoryNotFoundError extends Error {
  constructor() {
    super("La catégorie frame est introuvable dans le catalogue.");
    this.name = "FrameCategoryNotFoundError";
  }
}

export class CatalogSupabaseError extends Error {
  constructor(action: string) {
    super(`Impossible de charger le catalogue des frames (${action}).`);
    this.name = "CatalogSupabaseError";
  }
}

export async function getFrames(): Promise<CatalogFrame[]> {
  const rows = await loadActiveCategoryComponentRows<ComponentFrameRow>(FRAME_CATEGORY_SLUG, {
    categoryNotFound: () => new FrameCategoryNotFoundError(),
    supabase: (action) => new CatalogSupabaseError(action),
  });

  return mapFrameRows(rows);
}
