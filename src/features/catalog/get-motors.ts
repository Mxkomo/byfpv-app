import { createClient } from "@/lib/supabase/server";
import {
  mapMotorRows,
  type CatalogMotor,
  type ComponentMotorRow,
} from "./motor-catalog";

export type { CatalogMotor, ComponentMotorRow } from "./motor-catalog";

const MOTOR_CATEGORY_SLUG = "motor";

type MotorCategoryRow = {
  id: string;
};

export class MotorCategoryNotFoundError extends Error {
  constructor() {
    super("La categorie motor est introuvable dans le catalogue.");
    this.name = "MotorCategoryNotFoundError";
  }
}

export class MotorCatalogSupabaseError extends Error {
  constructor(action: string) {
    super(`Impossible de charger le catalogue des moteurs (${action}).`);
    this.name = "MotorCatalogSupabaseError";
  }
}

export async function getMotors(): Promise<CatalogMotor[]> {
  const supabase = await createClient();

  const { data: category, error: categoryError } = await supabase
    .from("component_categories")
    .select("id")
    .eq("slug", MOTOR_CATEGORY_SLUG)
    .maybeSingle<MotorCategoryRow>();

  if (categoryError) {
    throw new MotorCatalogSupabaseError("lecture de la categorie");
  }

  if (!category) {
    throw new MotorCategoryNotFoundError();
  }

  const { data: components, error: componentsError } = await supabase
    .from("components")
    .select("id, brand, model, slug, description, image_url, price_cents, specifications")
    .eq("category_id", category.id)
    .eq("catalog_status", "active")
    .eq("is_fixture", false)
    .order("model", { ascending: true });

  if (componentsError) {
    throw new MotorCatalogSupabaseError("lecture des composants");
  }

  return mapMotorRows((components ?? []) as ComponentMotorRow[]);
}
