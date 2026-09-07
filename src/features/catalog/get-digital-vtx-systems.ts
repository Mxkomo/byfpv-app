import { createClient } from "@/lib/supabase/server";
import {
  mapDigitalVtxSystemRows,
  type CatalogDigitalVtxSystem,
  type ComponentDigitalVtxSystemRow,
} from "./digital-vtx-system-catalog";

export type {
  CatalogDigitalVtxSystem,
  ComponentDigitalVtxSystemRow,
} from "./digital-vtx-system-catalog";

const DIGITAL_VTX_SYSTEM_CATEGORY_SLUG = "digital-vtx-system";

type DigitalVtxSystemCategoryRow = {
  id: string;
};

export class DigitalVtxSystemCategoryNotFoundError extends Error {
  constructor() {
    super(
      "La categorie digital-vtx-system est introuvable dans le catalogue.",
    );
    this.name = "DigitalVtxSystemCategoryNotFoundError";
  }
}

export class DigitalVtxSystemCatalogSupabaseError extends Error {
  constructor(action: string) {
    super(
      `Impossible de charger le catalogue des systemes video numeriques (${action}).`,
    );
    this.name = "DigitalVtxSystemCatalogSupabaseError";
  }
}

export async function getDigitalVtxSystems(): Promise<CatalogDigitalVtxSystem[]> {
  const supabase = await createClient();

  const { data: category, error: categoryError } = await supabase
    .from("component_categories")
    .select("id")
    .eq("slug", DIGITAL_VTX_SYSTEM_CATEGORY_SLUG)
    .maybeSingle<DigitalVtxSystemCategoryRow>();

  if (categoryError) {
    throw new DigitalVtxSystemCatalogSupabaseError("lecture de la categorie");
  }

  if (!category) {
    throw new DigitalVtxSystemCategoryNotFoundError();
  }

  const { data: components, error: componentsError } = await supabase
    .from("components")
    .select("id, brand, model, slug, description, image_url, price_cents, specifications")
    .eq("category_id", category.id)
    .eq("catalog_status", "active")
    .eq("is_fixture", false)
    .order("model", { ascending: true });

  if (componentsError) {
    throw new DigitalVtxSystemCatalogSupabaseError("lecture des composants");
  }

  return mapDigitalVtxSystemRows(
    (components ?? []) as ComponentDigitalVtxSystemRow[],
  );
}
