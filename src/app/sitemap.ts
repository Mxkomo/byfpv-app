import type { MetadataRoute } from "next";
import { createClient } from "@supabase/supabase-js";
import { getSupabaseEnv } from "../lib/supabase/env";
import { SITE_URL } from "../lib/site-url";
import { getLocalizedPathname } from "../i18n/pathnames";
import { routing } from "../i18n/routing";
import { SELECTABLE_COMPONENT_ROUTE_SLUGS } from "./[locale]/builder/builder-selection-adapters";

// Régénéré au plus une fois par heure : le catalogue change au plus
// quelques fois par jour, les posts plus souvent mais sans urgence.
export const revalidate = 3600;

const STATIC_PATHS = [
  "/",
  "/builder",
  "/builder/catalog",
  "/components",
  "/community",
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

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const supabase = createPublicClient();
  const [components, bundles, posts, builds] = await Promise.all([
    supabase
      .from("components")
      .select("slug, updated_at, component_categories!inner(slug)")
      .eq("catalog_status", "active")
      .eq("is_fixture", false),
    supabase
      .from("component_bundles")
      .select("slug, updated_at")
      .eq("catalog_status", "active")
      .eq("is_fixture", false),
    supabase.from("community_posts").select("id, updated_at"),
    supabase
      .from("user_saved_builds")
      .select("build_id, updated_at")
      .eq("is_public", true),
  ]);

  const entries: MetadataRoute.Sitemap = STATIC_PATHS.flatMap((path) =>
    localizedEntries(path),
  );

  for (const component of (components.data ?? []) as Array<{
    slug: string;
    updated_at: string;
    component_categories: { slug: string } | Array<{ slug: string }>;
  }>) {
    const category = Array.isArray(component.component_categories)
      ? component.component_categories[0]
      : component.component_categories;
    if (!category) continue;

    entries.push(
      ...localizedEntries(`/builder/components/${category.slug}/${component.slug}`, {
        lastModified: component.updated_at,
      }),
    );
  }

  for (const bundle of (bundles.data ?? []) as Array<{ slug: string; updated_at: string }>) {
    entries.push(
      ...localizedEntries(`/builder/components/fc-esc-stack/${bundle.slug}`, {
        lastModified: bundle.updated_at,
      }),
    );
  }

  for (const post of (posts.data ?? []) as Array<{ id: string; updated_at: string }>) {
    entries.push(
      ...localizedEntries(`/community/${post.id}`, { lastModified: post.updated_at }),
    );
  }

  // Page de partage non localisée (toujours en français) : une seule URL.
  for (const build of (builds.data ?? []) as Array<{ build_id: string; updated_at: string }>) {
    entries.push({
      url: `${SITE_URL}/build/${encodeURIComponent(build.build_id)}`,
      lastModified: build.updated_at,
    });
  }

  return entries;
}
