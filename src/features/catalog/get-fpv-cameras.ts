import { loadActiveCategoryComponentRows } from "./load-active-category-component-rows";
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
  const rows = await loadActiveCategoryComponentRows<ComponentFpvCameraRow>(FPV_CAMERA_CATEGORY_SLUG, {
    categoryNotFound: () => new FpvCameraCategoryNotFoundError(),
    supabase: (action) => new FpvCameraCatalogSupabaseError(action),
  });

  return mapFpvCameraRows(rows);
}
