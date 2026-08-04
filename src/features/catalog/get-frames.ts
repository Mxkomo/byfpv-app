import { createClient } from "@/lib/supabase/server";
import {
  mapFrameRows,
  type CatalogFrame,
  type ComponentFrameRow,
} from "./frame-catalog";

export type { CatalogFrame, ComponentFrameRow } from "./frame-catalog";

const FRAME_CATEGORY_SLUG = "frame";

type FrameCategoryRow = {
  id: string;
};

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
  const supabase = await createClient();

  const { data: category, error: categoryError } = await supabase
    .from("component_categories")
    .select("id")
    .eq("slug", FRAME_CATEGORY_SLUG)
    .maybeSingle<FrameCategoryRow>();

  if (categoryError) {
    throw new CatalogSupabaseError("lecture de la catégorie");
  }

  if (!category) {
    throw new FrameCategoryNotFoundError();
  }

  const { data: components, error: componentsError } = await supabase
    .from("components")
    .select("id, brand, model, slug, description, image_url, price_cents, specifications")
    .eq("category_id", category.id)
    .eq("catalog_status", "active")
    .eq("is_fixture", false)
    .order("model", { ascending: true });

  if (componentsError) {
    throw new CatalogSupabaseError("lecture des composants");
  }

  return mapFrameRows((components ?? []) as ComponentFrameRow[]);
}
