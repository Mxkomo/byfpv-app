import { createClient } from "@/lib/supabase/server";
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

type VideoAntennaCategoryRow = {
  id: string;
};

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
  const supabase = await createClient();

  const { data: category, error: categoryError } = await supabase
    .from("component_categories")
    .select("id")
    .eq("slug", VIDEO_ANTENNA_CATEGORY_SLUG)
    .maybeSingle<VideoAntennaCategoryRow>();

  if (categoryError) {
    throw new VideoAntennaCatalogSupabaseError("lecture de la categorie");
  }

  if (!category) {
    throw new VideoAntennaCategoryNotFoundError();
  }

  const { data: components, error: componentsError } = await supabase
    .from("components")
    .select("id, brand, model, slug, description, image_url, price_cents, specifications")
    .eq("category_id", category.id)
    .eq("catalog_status", "active")
    .eq("is_fixture", false)
    .order("model", { ascending: true });

  if (componentsError) {
    throw new VideoAntennaCatalogSupabaseError(
      "lecture des composants",
    );
  }

  return mapVideoAntennaRows(
    (components ?? []) as ComponentVideoAntennaRow[],
  );
}
