import { createClient } from "@/lib/supabase/server";
import {
  mapFpvCameraRows,
  type CatalogFpvCamera,
  type ComponentFpvCameraRow,
} from "./fpv-camera-catalog";

export type {
  CatalogFpvCamera,
  ComponentFpvCameraRow,
} from "./fpv-camera-catalog";

const FPV_CAMERA_CATEGORY_SLUG = "fpv-camera";

type FpvCameraCategoryRow = {
  id: string;
};

export class FpvCameraCategoryNotFoundError extends Error {
  constructor() {
    super("La categorie fpv-camera est introuvable dans le catalogue.");
    this.name = "FpvCameraCategoryNotFoundError";
  }
}

export class FpvCameraCatalogSupabaseError extends Error {
  constructor(action: string) {
    super(`Impossible de charger le catalogue des cameras FPV (${action}).`);
    this.name = "FpvCameraCatalogSupabaseError";
  }
}

export async function getFpvCameras(): Promise<CatalogFpvCamera[]> {
  const supabase = await createClient();

  const { data: category, error: categoryError } = await supabase
    .from("component_categories")
    .select("id")
    .eq("slug", FPV_CAMERA_CATEGORY_SLUG)
    .maybeSingle<FpvCameraCategoryRow>();

  if (categoryError) {
    throw new FpvCameraCatalogSupabaseError("lecture de la categorie");
  }

  if (!category) {
    throw new FpvCameraCategoryNotFoundError();
  }

  const { data: components, error: componentsError } = await supabase
    .from("components")
    .select("id, brand, model, slug, description, image_url, price_cents, specifications")
    .eq("category_id", category.id)
    .eq("catalog_status", "active")
    .eq("is_fixture", false)
    .order("model", { ascending: true });

  if (componentsError) {
    throw new FpvCameraCatalogSupabaseError("lecture des composants");
  }

  return mapFpvCameraRows((components ?? []) as ComponentFpvCameraRow[]);
}
