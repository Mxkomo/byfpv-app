import { loadActiveCategoryComponentRows } from "./load-active-category-component-rows";
import {
  mapVideoTransmitterRows,
  type CatalogVideoTransmitter,
  type ComponentVideoTransmitterRow,
} from "./video-transmitter-catalog";

export type {
  CatalogVideoTransmitter,
  ComponentVideoTransmitterRow,
} from "./video-transmitter-catalog";

const VIDEO_TRANSMITTER_CATEGORY_SLUG = "video-transmitter";

export class VideoTransmitterCategoryNotFoundError extends Error {
  constructor() {
    super(
      "La categorie video-transmitter est introuvable dans le catalogue.",
    );
    this.name = "VideoTransmitterCategoryNotFoundError";
  }
}

export class VideoTransmitterCatalogSupabaseError extends Error {
  constructor(action: string) {
    super(
      `Impossible de charger le catalogue des emetteurs video (${action}).`,
    );
    this.name = "VideoTransmitterCatalogSupabaseError";
  }
}

export async function getVideoTransmitters(): Promise<
  CatalogVideoTransmitter[]
> {
  const rows = await loadActiveCategoryComponentRows<ComponentVideoTransmitterRow>(VIDEO_TRANSMITTER_CATEGORY_SLUG, {
    categoryNotFound: () => new VideoTransmitterCategoryNotFoundError(),
    supabase: (action) => new VideoTransmitterCatalogSupabaseError(action),
  });

  return mapVideoTransmitterRows(rows);
}
