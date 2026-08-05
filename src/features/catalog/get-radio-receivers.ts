import { createClient } from "@/lib/supabase/server";
import {
  mapRadioReceiverRows,
  type CatalogRadioReceiver,
  type ComponentRadioReceiverRow,
} from "./radio-receiver-catalog";

export type {
  CatalogRadioReceiver,
  ComponentRadioReceiverRow,
} from "./radio-receiver-catalog";

const RADIO_RECEIVER_CATEGORY_SLUG = "radio-receiver";

type RadioReceiverCategoryRow = {
  id: string;
};

export class RadioReceiverCategoryNotFoundError extends Error {
  constructor() {
    super("La categorie radio-receiver est introuvable dans le catalogue.");
    this.name = "RadioReceiverCategoryNotFoundError";
  }
}

export class RadioReceiverCatalogSupabaseError extends Error {
  constructor(action: string) {
    super(
      `Impossible de charger le catalogue des recepteurs radio (${action}).`,
    );
    this.name = "RadioReceiverCatalogSupabaseError";
  }
}

export async function getRadioReceivers(): Promise<
  CatalogRadioReceiver[]
> {
  const supabase = await createClient();

  const { data: category, error: categoryError } = await supabase
    .from("component_categories")
    .select("id")
    .eq("slug", RADIO_RECEIVER_CATEGORY_SLUG)
    .maybeSingle<RadioReceiverCategoryRow>();

  if (categoryError) {
    throw new RadioReceiverCatalogSupabaseError("lecture de la categorie");
  }

  if (!category) {
    throw new RadioReceiverCategoryNotFoundError();
  }

  const { data: components, error: componentsError } = await supabase
    .from("components")
    .select("id, brand, model, slug, description, image_url, price_cents, specifications")
    .eq("category_id", category.id)
    .eq("catalog_status", "active")
    .eq("is_fixture", false)
    .order("model", { ascending: true });

  if (componentsError) {
    throw new RadioReceiverCatalogSupabaseError(
      "lecture des composants",
    );
  }

  return mapRadioReceiverRows(
    (components ?? []) as ComponentRadioReceiverRow[],
  );
}
