import { createClient } from "@/lib/supabase/server";
import {
  mapBuzzerRows,
  type CatalogBuzzer,
  type ComponentBuzzerRow,
} from "./buzzer-catalog";

export type { CatalogBuzzer, ComponentBuzzerRow } from "./buzzer-catalog";

const BUZZER_CATEGORY_SLUG = "buzzer";

type BuzzerCategoryRow = {
  id: string;
};

export class BuzzerCategoryNotFoundError extends Error {
  constructor() {
    super("La categorie buzzer est introuvable dans le catalogue.");
    this.name = "BuzzerCategoryNotFoundError";
  }
}

export class BuzzerCatalogSupabaseError extends Error {
  constructor(action: string) {
    super(`Impossible de charger le catalogue des buzzers (${action}).`);
    this.name = "BuzzerCatalogSupabaseError";
  }
}

export async function getBuzzers(): Promise<CatalogBuzzer[]> {
  const supabase = await createClient();

  const { data: category, error: categoryError } = await supabase
    .from("component_categories")
    .select("id")
    .eq("slug", BUZZER_CATEGORY_SLUG)
    .maybeSingle<BuzzerCategoryRow>();

  if (categoryError) {
    throw new BuzzerCatalogSupabaseError("lecture de la categorie");
  }

  if (!category) {
    throw new BuzzerCategoryNotFoundError();
  }

  const { data: components, error: componentsError } = await supabase
    .from("components")
    .select("id, brand, model, slug, description, image_url, price_cents, specifications")
    .eq("category_id", category.id)
    .eq("catalog_status", "active")
    .eq("is_fixture", false)
    .order("model", { ascending: true });

  if (componentsError) {
    throw new BuzzerCatalogSupabaseError("lecture des composants");
  }

  return mapBuzzerRows((components ?? []) as ComponentBuzzerRow[]);
}
