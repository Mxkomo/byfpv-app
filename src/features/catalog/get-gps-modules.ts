import { createClient } from "@/lib/supabase/server";
import {
  mapGpsModuleRows,
  type CatalogGpsModule,
  type ComponentGpsModuleRow,
} from "./gps-module-catalog";

export type {
  CatalogGpsModule,
  ComponentGpsModuleRow,
} from "./gps-module-catalog";

const GPS_MODULE_CATEGORY_SLUG = "gps-module";

type GpsModuleCategoryRow = {
  id: string;
};

export class GpsModuleCategoryNotFoundError extends Error {
  constructor() {
    super("La categorie gps-module est introuvable dans le catalogue.");
    this.name = "GpsModuleCategoryNotFoundError";
  }
}

export class GpsModuleCatalogSupabaseError extends Error {
  constructor(action: string) {
    super(`Impossible de charger le catalogue des modules GPS (${action}).`);
    this.name = "GpsModuleCatalogSupabaseError";
  }
}

export async function getGpsModules(): Promise<CatalogGpsModule[]> {
  const supabase = await createClient();

  const { data: category, error: categoryError } = await supabase
    .from("component_categories")
    .select("id")
    .eq("slug", GPS_MODULE_CATEGORY_SLUG)
    .maybeSingle<GpsModuleCategoryRow>();

  if (categoryError) {
    throw new GpsModuleCatalogSupabaseError("lecture de la categorie");
  }

  if (!category) {
    throw new GpsModuleCategoryNotFoundError();
  }

  const { data: components, error: componentsError } = await supabase
    .from("components")
    .select("id, brand, model, slug, description, image_url, price_cents, specifications")
    .eq("category_id", category.id)
    .eq("catalog_status", "active")
    .eq("is_fixture", false)
    .order("model", { ascending: true });

  if (componentsError) {
    throw new GpsModuleCatalogSupabaseError("lecture des composants");
  }

  return mapGpsModuleRows((components ?? []) as ComponentGpsModuleRow[]);
}
