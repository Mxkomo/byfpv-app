import { createClient } from "@supabase/supabase-js";
import { getSupabaseEnv } from "../../lib/supabase/env";

// Données publiques des cartes de partage. Client sans cookies : les robots
// de Discord/Reddit/WhatsApp ne sont jamais connectés, et seules des
// données déjà visibles par un visiteur anonyme sont lues (RLS).
function createPublicClient() {
  const { url, publishableKey } = getSupabaseEnv();
  return createClient(url, publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

async function loadUsername(
  supabase: ReturnType<typeof createPublicClient>,
  userId: string,
) {
  const { data } = await supabase
    .from("profiles")
    .select("username")
    .eq("id", userId)
    .maybeSingle<{ username: string | null }>();

  return data?.username ?? null;
}

export type CommunityPostShare = {
  title: string;
  story: string | null;
  authorUsername: string | null;
  photoUrl: string | null;
};

export async function loadCommunityPostShare(
  postId: string,
): Promise<CommunityPostShare | null> {
  const supabase = createPublicClient();
  const { data: post } = await supabase
    .from("community_posts")
    .select("title, story, user_id")
    .eq("id", postId)
    .maybeSingle<{ title: string; story: string | null; user_id: string }>();

  if (!post) return null;

  const [{ data: photo }, authorUsername] = await Promise.all([
    supabase
      .from("community_post_photos")
      .select("photo_url")
      .eq("post_id", postId)
      .order("display_order", { ascending: true })
      .limit(1)
      .maybeSingle<{ photo_url: string }>(),
    loadUsername(supabase, post.user_id),
  ]);

  return {
    title: post.title,
    story: post.story,
    authorUsername,
    photoUrl: photo?.photo_url ?? null,
  };
}

export type SharedBuildShare = {
  name: string;
  description: string | null;
  authorUsername: string | null;
  photoUrl: string | null;
};

export async function loadSharedBuildShare(
  buildId: string,
): Promise<SharedBuildShare | null> {
  const supabase = createPublicClient();
  const { data: build } = await supabase
    .from("user_saved_builds")
    .select("name, description, photo_url, user_id")
    .eq("build_id", buildId)
    .eq("is_public", true)
    .maybeSingle<{
      name: string;
      description: string | null;
      photo_url: string | null;
      user_id: string;
    }>();

  if (!build) return null;

  return {
    name: build.name,
    description: build.description,
    authorUsername: await loadUsername(supabase, build.user_id),
    photoUrl: build.photo_url,
  };
}

export type CatalogItemShare = {
  brand: string;
  model: string;
  description: string | null;
  imageUrl: string | null;
};

type CatalogItemRow = {
  brand: string;
  model: string;
  description: string | null;
  image_url: string | null;
};

function toCatalogItemShare(row: CatalogItemRow | null): CatalogItemShare | null {
  return row
    ? {
        brand: row.brand,
        model: row.model,
        description: row.description,
        imageUrl: row.image_url,
      }
    : null;
}

export async function loadComponentShare(
  categorySlug: string,
  slug: string,
): Promise<CatalogItemShare | null> {
  const { data } = await createPublicClient()
    .from("components")
    .select("brand, model, description, image_url, component_categories!inner(slug)")
    .eq("slug", slug)
    .eq("catalog_status", "active")
    .eq("component_categories.slug", categorySlug)
    .maybeSingle<CatalogItemRow>();

  return toCatalogItemShare(data);
}

export async function loadStackShare(slug: string): Promise<CatalogItemShare | null> {
  const { data } = await createPublicClient()
    .from("component_bundles")
    .select("brand, model, description, image_url")
    .eq("slug", slug)
    .eq("catalog_status", "active")
    .maybeSingle<CatalogItemRow>();

  return toCatalogItemShare(data);
}
