import { createClient } from "@/lib/supabase/server";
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

type VideoTransmitterCategoryRow = {
  id: string;
};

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
  const supabase = await createClient();

  const { data: category, error: categoryError } = await supabase
    .from("component_categories")
    .select("id")
    .eq("slug", VIDEO_TRANSMITTER_CATEGORY_SLUG)
    .maybeSingle<VideoTransmitterCategoryRow>();

  if (categoryError) {
    throw new VideoTransmitterCatalogSupabaseError(
      "lecture de la categorie",
    );
  }

  if (!category) {
    throw new VideoTransmitterCategoryNotFoundError();
  }

  const { data: components, error: componentsError } = await supabase
    .from("components")
    .select("id, brand, model, slug, description, image_url, price_cents, specifications")
    .eq("category_id", category.id)
    .eq("catalog_status", "active")
    .eq("is_fixture", false)
    .order("model", { ascending: true });

  if (componentsError) {
    throw new VideoTransmitterCatalogSupabaseError(
      "lecture des composants",
    );
  }

  return mapVideoTransmitterRows(
    (components ?? []) as ComponentVideoTransmitterRow[],
  );
}
