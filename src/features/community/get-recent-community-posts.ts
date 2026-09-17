import { createClient } from "@/lib/supabase/server";

export type RecentCommunityPost = {
  id: string;
  title: string;
  authorUsername: string | null;
  photoUrl: string | null;
  likeCount: number;
  isLikedByViewer: boolean;
};

type CommunityPostRow = { id: string; user_id: string; title: string };
type CommunityPostPhotoRow = { post_id: string; photo_url: string };
type ProfileRow = { id: string; username: string | null };
type CommunityPostLikeRow = { post_id: string; user_id: string };

// Requête partagée par /community (liste complète) et la section "Community
// Builds" de la page d'accueil (teaser) : un post, sa première photo
// (display_order = 0) s'il en a une, le pseudo de son auteur, et son
// nombre de likes + si le viewer courant l'a liké. Chaque table a déjà une
// RLS de lecture publique (community_posts_select_public,
// community_post_photos_select_public, community_post_likes_select_public,
// profiles_select_public), donc aucune connexion n'est requise pour cette
// requête — seul isLikedByViewer dépend d'un éventuel utilisateur connecté.
export type RecentCommunityPostsResult = {
  posts: RecentCommunityPost[];
  isSignedIn: boolean;
};

export async function getRecentCommunityPosts(
  limit: number,
): Promise<RecentCommunityPostsResult> {
  const supabase = await createClient();

  const [
    { data: posts, error },
    {
      data: { user },
    },
  ] = await Promise.all([
    supabase
      .from("community_posts")
      .select("id, user_id, title")
      .order("created_at", { ascending: false })
      .limit(limit),
    supabase.auth.getUser(),
  ]);

  const isSignedIn = user !== null;

  if (error || !posts || posts.length === 0) {
    return { posts: [], isSignedIn };
  }

  const rows = posts as CommunityPostRow[];
  const postIds = rows.map((row) => row.id);
  const userIds = [...new Set(rows.map((row) => row.user_id))];

  const [{ data: photos }, { data: profiles }, { data: likes }] =
    await Promise.all([
      supabase
        .from("community_post_photos")
        .select("post_id, photo_url")
        .in("post_id", postIds)
        .eq("display_order", 0),
      supabase.from("profiles").select("id, username").in("id", userIds),
      supabase.from("community_post_likes").select("post_id, user_id").in(
        "post_id",
        postIds,
      ),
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
  const likeCountByPostId = new Map<string, number>();
  const isLikedByViewerByPostId = new Map<string, boolean>();
  for (const like of (likes ?? []) as CommunityPostLikeRow[]) {
    likeCountByPostId.set(
      like.post_id,
      (likeCountByPostId.get(like.post_id) ?? 0) + 1,
    );
    if (user && like.user_id === user.id) {
      isLikedByViewerByPostId.set(like.post_id, true);
    }
  }

  return {
    posts: rows.map((row) => ({
      id: row.id,
      title: row.title,
      authorUsername: usernameByUserId.get(row.user_id) ?? null,
      photoUrl: photoByPostId.get(row.id) ?? null,
      likeCount: likeCountByPostId.get(row.id) ?? 0,
      isLikedByViewer: isLikedByViewerByPostId.get(row.id) ?? false,
    })),
    isSignedIn,
  };
}
