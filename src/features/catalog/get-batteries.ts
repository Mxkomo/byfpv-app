import { createClient } from "@/lib/supabase/server";
import {
  mapBatteryRows,
  type CatalogBattery,
  type ComponentBatteryRow,
} from "./battery-catalog";

export type { CatalogBattery, ComponentBatteryRow } from "./battery-catalog";

const BATTERY_CATEGORY_SLUG = "battery";

type BatteryCategoryRow = {
  id: string;
};

export class BatteryCategoryNotFoundError extends Error {
  constructor() {
    super("La categorie battery est introuvable dans le catalogue.");
    this.name = "BatteryCategoryNotFoundError";
  }
}

export class BatteryCatalogSupabaseError extends Error {
  constructor(action: string) {
    super(`Impossible de charger le catalogue des batteries (${action}).`);
    this.name = "BatteryCatalogSupabaseError";
  }
}

export async function getBatteries(): Promise<CatalogBattery[]> {
  const supabase = await createClient();

  const { data: category, error: categoryError } = await supabase
    .from("component_categories")
    .select("id")
    .eq("slug", BATTERY_CATEGORY_SLUG)
    .maybeSingle<BatteryCategoryRow>();

  if (categoryError) {
    throw new BatteryCatalogSupabaseError("lecture de la categorie");
  }

  if (!category) {
    throw new BatteryCategoryNotFoundError();
  }

  const { data: components, error: componentsError } = await supabase
    .from("components")
    .select("id, brand, model, slug, description, image_url, price_cents, specifications")
    .eq("category_id", category.id)
    .eq("catalog_status", "active")
    .eq("is_fixture", false)
    .order("model", { ascending: true });

  if (componentsError) {
    throw new BatteryCatalogSupabaseError("lecture des composants");
  }

  return mapBatteryRows((components ?? []) as ComponentBatteryRow[]);
}
