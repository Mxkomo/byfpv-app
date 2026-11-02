import { describe, expect, it, vi } from "vitest";
import { BUILDER_COMPONENT_ROUTES } from "@/features/builder/builder-component-routes";
import { CATALOG_CATEGORY_SLUGS, createCatalogCategoryPath, isCatalogCategorySlug } from "./catalog-categories";

vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));
vi.mock("@/lib/market/market-server", () => ({ getActiveMarketCountryCode: vi.fn() }));

describe("catégories du catalogue", () => {
  it("couvre chaque catégorie du Builder plus les stacks, une seule fois", () => {
    expect(new Set(CATALOG_CATEGORY_SLUGS).size).toBe(CATALOG_CATEGORY_SLUGS.length);
    expect([...CATALOG_CATEGORY_SLUGS].sort()).toEqual(
      [...BUILDER_COMPONENT_ROUTES.map((route) => route.slug), "fc-esc-stack"].sort(),
    );
  });

  it("chemin et validation", () => {
    expect(createCatalogCategoryPath("video-antenna")).toBe("/components/video-antenna");
    expect(isCatalogCategorySlug("fc-esc-stack")).toBe(true);
    expect(isCatalogCategorySlug("inconnue")).toBe(false);
  });

  it("une famille compte pour un produit", async () => {
    const { countCatalogProducts } = await import("./load-catalog-category");
    const antenna = (id: string) => ({ id, slug: id }) as never;
    const items = { kind: "components" as const, category: "video-antenna" as const, components: [antenna("a"), antenna("b"), antenna("c")] };
    const family = { slug: "fam", name: "Fam", brand: "X" };
    expect(countCatalogProducts(items, { a: family, b: family })).toBe(2);
    expect(countCatalogProducts(items, {})).toBe(3);
  });
});
