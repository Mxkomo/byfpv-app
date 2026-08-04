import { createClient } from "@/lib/supabase/server";
import {
  mapEscRows,
  type CatalogEsc,
  type ComponentEscRow,
} from "./esc-catalog";

export type { CatalogEsc, ComponentEscRow } from "./esc-catalog";

const ESC_CATEGORY_SLUG = "esc";

type EscCategoryRow = {
  id: string;
};

export class EscCategoryNotFoundError extends Error {
  constructor() {
    super("La categorie esc est introuvable dans le catalogue.");
    this.name = "EscCategoryNotFoundError";
  }
}

export class EscCatalogSupabaseError extends Error {
  constructor(action: string) {
    super(`Impossible de charger le catalogue des ESC (${action}).`);
    this.name = "EscCatalogSupabaseError";
  }
}

export async function getEscs(): Promise<CatalogEsc[]> {
  const supabase = await createClient();

  const { data: category, error: categoryError } = await supabase
    .from("component_categories")
    .select("id")
    .eq("slug", ESC_CATEGORY_SLUG)
    .maybeSingle<EscCategoryRow>();

  if (categoryError) {
    throw new EscCatalogSupabaseError("lecture de la categorie");
  }

  if (!category) {
    throw new EscCategoryNotFoundError();
  }

  const { data: components, error: componentsError } = await supabase
    .from("components")
    .select("id, brand, model, slug, description, image_url, price_cents, specifications")
    .eq("category_id", category.id)
    .eq("catalog_status", "active")
    .eq("is_fixture", false)
    .order("model", { ascending: true });

  if (componentsError) {
    throw new EscCatalogSupabaseError("lecture des composants");
  }

  return mapEscRows((components ?? []) as ComponentEscRow[]);
}
