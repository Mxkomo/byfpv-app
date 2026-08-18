import { createClient } from "@/lib/supabase/server";
import { getBuilderComponentRoute } from "../builder/builder-component-routes";

export type RecentCatalogComponent = {
  id: string;
  brand: string;
  model: string;
  slug: string;
  imageUrl: string | null;
  priceCents: number | null;
  categorySlug: string;
  categoryLabel: string;
};

type RecentComponentRow = {
  id: string;
  brand: string;
  model: string;
  slug: string;
  image_url: string | null;
  price_cents: number | null;
  component_categories: { slug: string } | null;
};

export async function getRecentComponents(
  limit: number,
): Promise<RecentCatalogComponent[]> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("components")
    .select(
      "id, brand, model, slug, image_url, price_cents, component_categories(slug)",
    )
    .eq("catalog_status", "active")
    .eq("is_fixture", false)
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error || !data) {
    return [];
  }

  const rows = data as unknown as RecentComponentRow[];

  return rows.flatMap((row) => {
    const categorySlug = row.component_categories?.slug;
    const route = categorySlug ? getBuilderComponentRoute(categorySlug) : undefined;

    if (!categorySlug || !route) {
      return [];
    }

    return [
      {
        id: row.id,
        brand: row.brand,
        model: row.model,
        slug: row.slug,
        imageUrl: row.image_url,
        priceCents: row.price_cents,
        categorySlug,
        categoryLabel: route.title,
      },
    ];
  });
}

export type CatalogStats = {
  componentCount: number;
  brandCount: number;
};

export async function getCatalogStats(): Promise<CatalogStats> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("components")
    .select("brand")
    .eq("catalog_status", "active")
    .eq("is_fixture", false);

  if (error || !data) {
    return { componentCount: 0, brandCount: 0 };
  }

  const brands = new Set((data as { brand: string }[]).map((row) => row.brand));

  return { componentCount: data.length, brandCount: brands.size };
}
