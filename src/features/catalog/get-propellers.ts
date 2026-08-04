import { createClient } from "@/lib/supabase/server";
import {
  mapPropellerRows,
  type CatalogPropeller,
  type ComponentPropellerRow,
} from "./propeller-catalog";

export type { CatalogPropeller, ComponentPropellerRow } from "./propeller-catalog";

const PROPELLER_CATEGORY_SLUG = "propeller";

type PropellerCategoryRow = {
  id: string;
};

export class PropellerCategoryNotFoundError extends Error {
  constructor() {
    super("La categorie propeller est introuvable dans le catalogue.");
    this.name = "PropellerCategoryNotFoundError";
  }
}

export class PropellerCatalogSupabaseError extends Error {
  constructor(action: string) {
    super(`Impossible de charger le catalogue des helices (${action}).`);
    this.name = "PropellerCatalogSupabaseError";
  }
}

export async function getPropellers(): Promise<CatalogPropeller[]> {
  const supabase = await createClient();

  const { data: category, error: categoryError } = await supabase
    .from("component_categories")
    .select("id")
    .eq("slug", PROPELLER_CATEGORY_SLUG)
    .maybeSingle<PropellerCategoryRow>();

  if (categoryError) {
    throw new PropellerCatalogSupabaseError("lecture de la categorie");
  }

  if (!category) {
    throw new PropellerCategoryNotFoundError();
  }

  const { data: components, error: componentsError } = await supabase
    .from("components")
    .select("id, brand, model, slug, description, image_url, price_cents, specifications")
    .eq("category_id", category.id)
    .eq("catalog_status", "active")
    .eq("is_fixture", false)
    .order("model", { ascending: true });

  if (componentsError) {
    throw new PropellerCatalogSupabaseError("lecture des composants");
  }

  return mapPropellerRows((components ?? []) as ComponentPropellerRow[]);
}
