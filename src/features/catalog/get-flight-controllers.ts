import { loadActiveCategoryComponentRows } from "./load-active-category-component-rows";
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
  const rows = await loadActiveCategoryComponentRows<ComponentFlightControllerRow>(FLIGHT_CONTROLLER_CATEGORY_SLUG, {
    categoryNotFound: () => new FlightControllerCategoryNotFoundError(),
    supabase: (action) => new FlightControllerCatalogSupabaseError(action),
  });

  return mapFlightControllerRows(rows);
}
