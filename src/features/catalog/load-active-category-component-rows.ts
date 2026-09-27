import { createClient } from "@/lib/supabase/server";
import { fetchAllRows } from "../../lib/supabase/fetch-all-rows";

const CATALOG_COMPONENT_COLUMNS =
  "id, brand, model, slug, description, image_url, price_cents, specifications";

type CategoryRow = {
  id: string;
};

/**
 * Shared body of every per-category catalog getter (getMotors, getFrames,
 * ...): active, non-fixture components of one category, ordered by model,
 * read page by page so a category can never be silently truncated at
 * PostgREST's 1000-row cap. Each getter keeps its own error classes.
 */
export async function loadActiveCategoryComponentRows<Row>(
  categorySlug: string,
  errors: {
    categoryNotFound: () => Error;
    supabase: (action: string) => Error;
  },
): Promise<Row[]> {
  const supabase = await createClient();

  const { data: category, error: categoryError } = await supabase
    .from("component_categories")
    .select("id")
    .eq("slug", categorySlug)
    .maybeSingle<CategoryRow>();

  if (categoryError) {
    throw errors.supabase("lecture de la categorie");
  }

  if (!category) {
    throw errors.categoryNotFound();
  }

  const { data: components, error: componentsError } = await fetchAllRows<Row>(
    (from, to) =>
      supabase
        .from("components")
        .select(CATALOG_COMPONENT_COLUMNS, { count: "exact" })
        .eq("category_id", category.id)
        .eq("catalog_status", "active")
        .eq("is_fixture", false)
        .order("model", { ascending: true })
        .order("id", { ascending: true })
        .range(from, to)
        .overrideTypes<Row[], { merge: false }>(),
  );

  if (componentsError || !components) {
    throw errors.supabase("lecture des composants");
  }

  return components;
}
