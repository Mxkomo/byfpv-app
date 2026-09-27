import { createClient } from "@/lib/supabase/server";
import { fetchAllRows } from "../../lib/supabase/fetch-all-rows";

type BrandRow = { brand: string };

export type CatalogStats = {
  componentCount: number;
  brandCount: number;
};

/**
 * Canonical "how many things are in the catalog" count, shared by the home
 * page and /components so they can never diverge: it counts every active,
 * non-fixture row across all component categories (frames, motors, ...,
 * digital-vtx-system) *and* active fc-esc-stack bundles, since a bundle is
 * one catalog entry even though it has no row of its own in `components`.
 */
export async function getCatalogStats(): Promise<CatalogStats> {
  const supabase = await createClient();

  const [componentsResult, bundlesResult] = await Promise.all([
    fetchAllRows<BrandRow>((from, to) =>
      supabase
        .from("components")
        .select("brand", { count: "exact" })
        .eq("catalog_status", "active")
        .eq("is_fixture", false)
        .order("id", { ascending: true })
        .range(from, to),
    ),
    fetchAllRows<BrandRow>((from, to) =>
      supabase
        .from("component_bundles")
        .select("brand", { count: "exact" })
        .eq("bundle_type", "fc-esc-stack")
        .eq("catalog_status", "active")
        .eq("is_fixture", false)
        .order("id", { ascending: true })
        .range(from, to),
    ),
  ]);

  if (componentsResult.error || !componentsResult.data) {
    return { componentCount: 0, brandCount: 0 };
  }

  const componentRows = componentsResult.data;
  const bundleRows = bundlesResult.data ?? [];

  const brands = new Set(
    [...componentRows, ...bundleRows].map((row) => row.brand),
  );

  return {
    componentCount: componentRows.length + bundleRows.length,
    brandCount: brands.size,
  };
}
