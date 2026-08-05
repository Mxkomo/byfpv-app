import { createClient } from "@/lib/supabase/server";
import {
  mapFlightControllerRows,
  type CatalogFlightController,
  type ComponentFlightControllerRow,
} from "./flight-controller-catalog";

export type {
  CatalogFlightController,
  ComponentFlightControllerRow,
} from "./flight-controller-catalog";

const FLIGHT_CONTROLLER_CATEGORY_SLUG = "flight-controller";

type FlightControllerCategoryRow = {
  id: string;
};

export class FlightControllerCategoryNotFoundError extends Error {
  constructor() {
    super("La categorie flight-controller est introuvable dans le catalogue.");
    this.name = "FlightControllerCategoryNotFoundError";
  }
}

export class FlightControllerCatalogSupabaseError extends Error {
  constructor(action: string) {
    super(
      `Impossible de charger le catalogue des controleurs de vol (${action}).`,
    );
    this.name = "FlightControllerCatalogSupabaseError";
  }
}

export async function getFlightControllers(): Promise<
  CatalogFlightController[]
> {
  const supabase = await createClient();

  const { data: category, error: categoryError } = await supabase
    .from("component_categories")
    .select("id")
    .eq("slug", FLIGHT_CONTROLLER_CATEGORY_SLUG)
    .maybeSingle<FlightControllerCategoryRow>();

  if (categoryError) {
    throw new FlightControllerCatalogSupabaseError("lecture de la categorie");
  }

  if (!category) {
    throw new FlightControllerCategoryNotFoundError();
  }

  const { data: components, error: componentsError } = await supabase
    .from("components")
    .select("id, brand, model, slug, description, image_url, price_cents, specifications")
    .eq("category_id", category.id)
    .eq("catalog_status", "active")
    .eq("is_fixture", false)
    .order("model", { ascending: true });

  if (componentsError) {
    throw new FlightControllerCatalogSupabaseError(
      "lecture des composants",
    );
  }

  return mapFlightControllerRows(
    (components ?? []) as ComponentFlightControllerRow[],
  );
}
