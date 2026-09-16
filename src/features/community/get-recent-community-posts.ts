import { createClient } from "@/lib/supabase/server";

export type RecentCommunityPost = {
  id: string;
  title: string;
  authorUsername: string | null;
  photoUrl: string | null;
};

type CommunityPostRow = { id: string; user_id: string; title: string };
type CommunityPostPhotoRow = { post_id: string; photo_url: string };
type ProfileRow = { id: string; username: string | null };

// Requête partagée par /community (liste complète) et la section "Community
// Builds" de la page d'accueil (teaser) : un post, sa première photo
// (display_order = 0) s'il en a une, et le pseudo de son auteur. Chaque
// table a déjà une RLS de lecture publique (community_posts_select_public,
// community_post_photos_select_public, profiles_select_public), donc
// aucune connexion n'est requise pour cette requête.
export async function getRecentCommunityPosts(
  limit: number,
): Promise<RecentCommunityPost[]> {
  const supabase = await createClient();

  const { data: posts, error } = await supabase
    .from("community_posts")
    .select("id, user_id, title")
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error || !posts || posts.length === 0) {
    return [];
  }

  const rows = posts as CommunityPostRow[];
  const postIds = rows.map((row) => row.id);
  const userIds = [...new Set(rows.map((row) => row.user_id))];

  const [{ data: photos }, { data: profiles }] = await Promise.all([
    supabase
      .from("community_post_photos")
      .select("post_id, photo_url")
      .in("post_id", postIds)
      .eq("display_order", 0),
    supabase.from("profiles").select("id, username").in("id", userIds),
  ]);

  const photoByPostId = new Map(
    ((photos ?? []) as CommunityPostPhotoRow[]).map((photo) => [
      photo.post_id,
      photo.photo_url,
    ]),
  );
  const usernameByUserId = new Map(
    ((profiles ?? []) as ProfileRow[]).map((profile) => [
      profile.id,
      profile.username,
    ]),
  );

  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    authorUsername: usernameByUserId.get(row.user_id) ?? null,
    photoUrl: photoByPostId.get(row.id) ?? null,
  }));
}
