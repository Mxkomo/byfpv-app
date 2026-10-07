import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { fetchAllRows } from "@/lib/supabase/fetch-all-rows";

const CATALOG_COMPONENT_COLUMNS =
  "id, category_id, brand, model, slug, description, image_url, price_cents, specifications, specification_provenance";

type CategoryRow = {
  id: string;
  slug: string;
};

type ActiveComponentRow = {
  category_id: string;
} & Record<string, unknown>;

type ActiveCatalogRows =
  | {
      status: "ok";
      categoryIdsBySlug: Map<string, string>;
      rowsByCategoryId: Map<string, Record<string, unknown>[]>;
    }
  | { status: "error"; action: string };

/**
 * Every active, non-fixture component of every category in two requests
 * (categories + components, the latter read page by page so it can never be
 * silently truncated at PostgREST's 1000-row cap), memoized per request with
 * React.cache: the 13 per-category getters a Builder page calls — from the
 * layout and again from the page — all share this one result instead of
 * issuing 2 requests each.
 */
const loadActiveCatalogRows = cache(async (): Promise<ActiveCatalogRows> => {
  const supabase = await createClient();

  const [categoriesResult, componentsResult] = await Promise.all([
    supabase.from("component_categories").select("id, slug"),
    fetchAllRows<ActiveComponentRow>((from, to) =>
      supabase
        .from("components")
        .select(CATALOG_COMPONENT_COLUMNS, { count: "exact" })
        .eq("catalog_status", "active")
        .eq("is_fixture", false)
        .order("model", { ascending: true })
        .order("id", { ascending: true })
        .range(from, to)
        .overrideTypes<ActiveComponentRow[], { merge: false }>(),
    ),
  ]);

  if (categoriesResult.error || !categoriesResult.data) {
    return { status: "error", action: "lecture de la categorie" };
  }

  if (componentsResult.error || !componentsResult.data) {
    return { status: "error", action: "lecture des composants" };
  }

  const categoryIdsBySlug = new Map(
    (categoriesResult.data as CategoryRow[]).map((category) => [
      category.slug,
      category.id,
    ]),
  );
  // Rows arrive ordered by model, so each category's list keeps that order.
  const rowsByCategoryId = new Map<string, Record<string, unknown>[]>();
  for (const { category_id: categoryId, ...row } of componentsResult.data) {
    const rows = rowsByCategoryId.get(categoryId);
    if (rows) rows.push(row);
    else rowsByCategoryId.set(categoryId, [row]);
  }

  return { status: "ok", categoryIdsBySlug, rowsByCategoryId };
});

/**
 * Shared body of every per-category catalog getter (getMotors, getFrames,
 * ...): active, non-fixture components of one category, ordered by model.
 * Each getter keeps its own error classes.
 */
export async function loadActiveCategoryComponentRows<Row>(
  categorySlug: string,
  errors: {
    categoryNotFound: () => Error;
    supabase: (action: string) => Error;
  },
): Promise<Row[]> {
  const catalog = await loadActiveCatalogRows();

  if (catalog.status === "error") {
    throw errors.supabase(catalog.action);
  }

  const categoryId = catalog.categoryIdsBySlug.get(categorySlug);

  if (!categoryId) {
    throw errors.categoryNotFound();
  }

  // Copy: the cached lists are shared by every caller of this request.
  return [...(catalog.rowsByCategoryId.get(categoryId) ?? [])] as Row[];
}
