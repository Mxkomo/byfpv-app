import { loadActiveCategoryComponentRows } from "./load-active-category-component-rows";
import {
  mapVideoAntennaRows,
  type CatalogVideoAntenna,
  type ComponentVideoAntennaRow,
} from "./video-antenna-catalog";

export type {
  CatalogVideoAntenna,
  ComponentVideoAntennaRow,
} from "./video-antenna-catalog";

const VIDEO_ANTENNA_CATEGORY_SLUG = "video-antenna";

export class VideoAntennaCategoryNotFoundError extends Error {
  constructor() {
    super("La categorie video-antenna est introuvable dans le catalogue.");
    this.name = "VideoAntennaCategoryNotFoundError";
  }
}

export class VideoAntennaCatalogSupabaseError extends Error {
  constructor(action: string) {
    super(
      `Impossible de charger le catalogue des antennes video (${action}).`,
    );
    this.name = "VideoAntennaCatalogSupabaseError";
  }
}

export async function getVideoAntennas(): Promise<CatalogVideoAntenna[]> {
  const rows = await loadActiveCategoryComponentRows<ComponentVideoAntennaRow>(VIDEO_ANTENNA_CATEGORY_SLUG, {
    categoryNotFound: () => new VideoAntennaCategoryNotFoundError(),
    supabase: (action) => new VideoAntennaCatalogSupabaseError(action),
  });

  return mapVideoAntennaRows(rows);
}
