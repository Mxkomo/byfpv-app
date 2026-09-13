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

  const [componentsResult, bundlesResult] = await Promise.all([
    supabase
      .from("components")
      .select("brand")
      .eq("catalog_status", "active")
      .eq("is_fixture", false),
    supabase
      .from("component_bundles")
      .select("brand")
      .eq("bundle_type", "fc-esc-stack")
      .eq("catalog_status", "active")
      .eq("is_fixture", false),
  ]);

  if (componentsResult.error || !componentsResult.data) {
    return { componentCount: 0, brandCount: 0 };
  }

  const componentRows = componentsResult.data as { brand: string }[];
  const bundleRows = bundlesResult.error
    ? []
    : ((bundlesResult.data ?? []) as { brand: string }[]);

  const brands = new Set(
    [...componentRows, ...bundleRows].map((row) => row.brand),
  );

  return {
    componentCount: componentRows.length + bundleRows.length,
    brandCount: brands.size,
  };
}
