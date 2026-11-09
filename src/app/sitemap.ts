import type { MetadataRoute } from "next";
import { createClient } from "@supabase/supabase-js";
import { getSupabaseEnv } from "../lib/supabase/env";
import { fetchAllRows } from "../lib/supabase/fetch-all-rows";
import { SITE_URL } from "../lib/site-url";
import { getLocalizedPathname } from "../i18n/pathnames";
import { routing } from "../i18n/routing";
import { SELECTABLE_COMPONENT_ROUTE_SLUGS } from "./[locale]/builder/builder-selection-adapters";
import { REFERENCE_BUILDS_INDEX_PATH } from "../features/reference-builds/reference-builds";
import { referenceBuildEntries } from "../features/reference-builds/reference-builds-sitemap";
import { GUIDES_INDEX_PATH } from "../features/guides/guides";
import { guideEntries } from "../features/guides/guides-sitemap";
import { CATALOG_CATEGORY_SLUGS, createCatalogCategoryPath } from "./[locale]/components/catalog-categories";

// Régénéré au plus une fois par heure : le catalogue change au plus
// quelques fois par jour, les posts plus souvent mais sans urgence.
export const revalidate = 3600;

const STATIC_PATHS = [
  "/",
  "/builder",
  "/components",
  // Pages de catégorie du catalogue, sans paramètre de filtre (une liste
  // filtrée a pour canonique la catégorie : jamais dans le sitemap).
  ...CATALOG_CATEGORY_SLUGS.map(createCatalogCategoryPath),
  "/community",
  REFERENCE_BUILDS_INDEX_PATH,
  GUIDES_INDEX_PATH,
  "/builder/select/fc-esc-stack",
  ...SELECTABLE_COMPONENT_ROUTE_SLUGS.map((slug) => `/builder/select/${slug}`),
];

/** Une entrée par langue, chacune déclarant toutes ses versions (hreflang). */
function localizedEntries(
  pathname: string,
  extra: Omit<MetadataRoute.Sitemap[number], "url" | "alternates"> = {},
): MetadataRoute.Sitemap {
  const languages = Object.fromEntries(
    routing.locales.map((locale) => [
      locale,
      `${SITE_URL}${getLocalizedPathname(locale, pathname)}`,
    ]),
  );

  return routing.locales.map((locale) => ({
    url: `${SITE_URL}${getLocalizedPathname(locale, pathname)}`,
    alternates: { languages },
    ...extra,
  }));
}

function createPublicClient() {
  const { url, publishableKey } = getSupabaseEnv();
  return createClient(url, publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

type SitemapFamilyRow = {
  slug: string;
  updated_at: string;
  component_categories: { slug: string } | Array<{ slug: string }>;
};

type SitemapComponentRow = {
  slug: string;
  updated_at: string;
  component_categories: { slug: string } | Array<{ slug: string }>;
};

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const supabase = createPublicClient();
  // Every list is read page by page: PostgREST truncates at 1000 rows
  // without an error, which would silently drop URLs from the sitemap.
  const [components, bundles, posts, builds, families, familyMembers] = await Promise.all([
    fetchAllRows<SitemapComponentRow>((from, to) =>
      supabase
        .from("components")
        .select("slug, updated_at, component_categories!inner(slug)", { count: "exact" })
        .eq("catalog_status", "active")
        .eq("is_fixture", false)
        .order("id", { ascending: true })
        .range(from, to),
    ),
    fetchAllRows<{ slug: string; updated_at: string }>((from, to) =>
      supabase
        .from("component_bundles")
        .select("slug, updated_at", { count: "exact" })
        .eq("catalog_status", "active")
        .eq("is_fixture", false)
        .order("id", { ascending: true })
        .range(from, to),
    ),
    fetchAllRows<{ id: string; updated_at: string }>((from, to) =>
      supabase
        .from("community_posts")
        .select("id, updated_at", { count: "exact" })
        .order("id", { ascending: true })
        .range(from, to),
    ),
    fetchAllRows<{ build_id: string; updated_at: string }>((from, to) =>
      supabase
        .from("user_saved_builds")
        .select("build_id, updated_at", { count: "exact" })
        .eq("is_public", true)
        .order("build_id", { ascending: true })
        .range(from, to),
    ),
    // Product families (docs/product-families-2026-10-31.md): the family page
    // is the indexed one, its variants' pages are canonical to it. Read
    // separately so a database without the migration keeps today's sitemap.
    fetchAllRows<SitemapFamilyRow>((from, to) =>
      supabase
        .from("component_families")
        .select("slug, updated_at, component_categories!inner(slug)", { count: "exact" })
        .order("id", { ascending: true })
        .range(from, to),
    ),
    fetchAllRows<{ slug: string }>((from, to) =>
      supabase
        .from("components")
        .select("slug", { count: "exact" })
        .eq("catalog_status", "active")
        .not("family_id", "is", null)
        .order("id", { ascending: true })
        .range(from, to),
    ),
  ]);
  const familyMemberSlugs =
    families.error || familyMembers.error
      ? new Set<string>()
      : new Set((familyMembers.data ?? []).map((member) => member.slug));

  const entries: MetadataRoute.Sitemap = STATIC_PATHS.flatMap((path) =>
    localizedEntries(path),
  );

  entries.push(...referenceBuildEntries());
  entries.push(...guideEntries());

  for (const component of components.data ?? []) {
    const category = Array.isArray(component.component_categories)
      ? component.component_categories[0]
      : component.component_categories;
    if (!category || familyMemberSlugs.has(component.slug)) continue;

    entries.push(
      ...localizedEntries(`/builder/components/${category.slug}/${component.slug}`, {
        lastModified: component.updated_at,
      }),
    );
  }

  for (const family of familyMembers.error ? [] : (families.data ?? [])) {
    const category = Array.isArray(family.component_categories)
      ? family.component_categories[0]
      : family.component_categories;
    if (!category) continue;

    entries.push(
      ...localizedEntries(`/builder/components/${category.slug}/${family.slug}`, {
        lastModified: family.updated_at,
      }),
    );
  }

  for (const bundle of bundles.data ?? []) {
    entries.push(
      ...localizedEntries(`/builder/components/fc-esc-stack/${bundle.slug}`, {
        lastModified: bundle.updated_at,
      }),
    );
  }

  for (const post of posts.data ?? []) {
    entries.push(
      ...localizedEntries(`/community/${post.id}`, { lastModified: post.updated_at }),
    );
  }

  for (const build of builds.data ?? []) {
    entries.push(
      ...localizedEntries(`/build/${encodeURIComponent(build.build_id)}`, {
        lastModified: build.updated_at,
      }),
    );
  }

  return entries;
}
