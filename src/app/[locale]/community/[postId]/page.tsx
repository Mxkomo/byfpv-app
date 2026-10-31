import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { createClient } from "@/lib/supabase/server";
import { loadBuilderCatalogs } from "../../builder/load-builder-catalogs";
import { parseCloudSavedBuildRecords } from "../../builder/saved-builder-configurations-cloud-merge";
import { BuildConfigDisplay } from "../../../build/build-config-display";
import { CommunityPostOwnerActions } from "./community-post-owner-actions";
import { CommunityPostComments } from "./community-post-comments";
import { CommunityPostPhotoGallery } from "./community-post-photo-gallery";
import { LikeButton } from "../like-button";
import { getLocalizedPathname } from "../../../../i18n/pathnames";
import { getLocalizedAlternates } from "../../../../i18n/alternates";
import { loadCommunityPostShare } from "../../../share-card/share-card-data";
import {
  buildShareMetadata,
  truncateShareDescription,
} from "../../../share-card/share-metadata";

const COMMUNITY_POSTS_TABLE = "community_posts";
const COMMUNITY_POST_PHOTOS_TABLE = "community_post_photos";
const COMMUNITY_POST_COMMENTS_TABLE = "community_post_comments";
const COMMUNITY_POST_LIKES_TABLE = "community_post_likes";
const PROFILES_TABLE = "profiles";

type CommunityPostRow = {
  id: string;
  user_id: string;
  saved_build_id: string | null;
  title: string;
  story: string | null;
  selection: unknown;
  created_at: string;
  updated_at: string;
};

type CommunityPostPhotoRow = {
  id: string;
  photo_url: string;
  display_order: number;
};

type PublicProfileRow = { username: string | null };

type CommunityPostCommentRow = {
  id: string;
  user_id: string;
  content: string;
  created_at: string;
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; postId: string }>;
}): Promise<Metadata> {
  const { locale, postId } = await params;
  const [post, t, tSite] = await Promise.all([
    loadCommunityPostShare(postId),
    getTranslations({ locale, namespace: "ShareCard" }),
    getTranslations({ locale, namespace: "SiteMeta" }),
  ]);

  if (!post) {
    return { title: "ByFPV" };
  }

  return {
    title: `${post.title} — ByFPV`,
    alternates: getLocalizedAlternates(locale, `/community/${postId}`),
    ...buildShareMetadata({
      title: post.title,
      description:
        truncateShareDescription(post.story) ?? t("postDescriptionFallback"),
      path: getLocalizedPathname(locale, `/community/${postId}`),
      ogLocale: tSite("ogLocale"),
    }),
  };
}

export default async function CommunityPostPage({
  params,
}: {
  params: Promise<{ postId: string }>;
}) {
  const { postId } = await params;
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: post, error: postError } = await supabase
    .from(COMMUNITY_POSTS_TABLE)
    .select(
      "id, user_id, saved_build_id, title, story, selection, created_at, updated_at",
    )
    .eq("id", postId)
    .maybeSingle<CommunityPostRow>();

  if (postError || !post) {
    notFound();
  }

  const [{ data: photos }, { data: profile }, { data: comments }, { data: likes }] =
    await Promise.all([
      supabase
        .from(COMMUNITY_POST_PHOTOS_TABLE)
        .select("id, photo_url, display_order")
        .eq("post_id", post.id)
        .order("display_order", { ascending: true }),
      // La policy RLS profiles_select_public autorise déjà la lecture publique
      // de toute la ligne (pré-existante, migration 20260819120000) : on
      // restreint ici au seul champ username au niveau applicatif.
      supabase
        .from(PROFILES_TABLE)
        .select("username")
        .eq("id", post.user_id)
        .maybeSingle<PublicProfileRow>(),
      supabase
        .from(COMMUNITY_POST_COMMENTS_TABLE)
        .select("id, user_id, content, created_at")
        .eq("post_id", post.id)
        .order("created_at", { ascending: true }),
      supabase
        .from(COMMUNITY_POST_LIKES_TABLE)
        .select("user_id")
        .eq("post_id", post.id),
    ]);

  const likeRows = (likes ?? []) as { user_id: string }[];
  const likeCount = likeRows.length;
  const isLikedByViewer = user
    ? likeRows.some((row) => row.user_id === user.id)
    : false;

  const commentRows = (comments ?? []) as CommunityPostCommentRow[];
  const commentAuthorIds = new Set(commentRows.map((row) => row.user_id));
  // Inclut aussi le viewer connecté s'il n'a pas encore commenté : nécessaire
  // pour afficher son propre pseudo (pas "Pilote anonyme") sur l'ajout
  // optimiste d'un premier commentaire côté client.
  if (user) {
    commentAuthorIds.add(user.id);
  }
  const { data: commentAuthorProfiles } = commentAuthorIds.size
    ? await supabase
        .from(PROFILES_TABLE)
        .select("id, username")
        .in("id", [...commentAuthorIds])
    : { data: [] as { id: string; username: string | null }[] };
  const commentAuthorUsernameById = new Map(
    (commentAuthorProfiles ?? []).map((row) => [row.id, row.username]),
  );
  const currentUsername = user
    ? (commentAuthorUsernameById.get(user.id) ?? null)
    : null;

  const catalogs = await loadBuilderCatalogs();
  // Le post porte sa propre copie de la sélection (migration 20260915160000)
  // : plus de dépendance à user_saved_builds pour la résoudre et l'afficher,
  // le build source (saved_build_id) n'étant plus qu'une référence
  // informative, potentiellement absente ou supprimée entre-temps.
  const [build] = parseCloudSavedBuildRecords(
    [
      {
        id: post.id,
        name: post.title,
        selection: post.selection,
        createdAt: post.created_at,
        updatedAt: post.updated_at,
      },
    ],
    catalogs,
  );

  if (!build) {
    notFound();
  }

  const authorUsername = profile?.username ?? null;
  const isOwner = user?.id === post.user_id;
  const t = await getTranslations("Community.post");

  return (
    <main className="byfpv-builder-page px-5 py-8 sm:px-8">
      <section className="byfpv-builder-container flex flex-col gap-8">
        <header className="max-w-3xl">
          <h1 className="break-words text-4xl font-bold tracking-normal text-[var(--byfpv-text)] sm:text-5xl">
            {post.title}
          </h1>
          {authorUsername ? (
            <p className="mt-2 text-sm font-semibold text-[var(--byfpv-muted)]">
              {t("byLine", { username: authorUsername })}
            </p>
          ) : null}

          <div className="mt-4">
            <LikeButton
              postId={post.id}
              isSignedIn={user !== null}
              initialIsLiked={isLikedByViewer}
              initialLikeCount={likeCount}
            />
          </div>

          {post.story ? (
            <p className="mt-4 whitespace-pre-wrap break-words text-sm leading-6 text-[var(--byfpv-text)]">
              {post.story}
            </p>
          ) : null}

          {isOwner ? (
            <CommunityPostOwnerActions
              postId={post.id}
              initialTitle={post.title}
              initialStory={post.story}
              photos={(photos as CommunityPostPhotoRow[] | null ?? []).map(
                (photo) => ({ id: photo.id, photoUrl: photo.photo_url }),
              )}
            />
          ) : null}
        </header>

        {photos && photos.length > 0 ? (
          <CommunityPostPhotoGallery
            photos={(photos as CommunityPostPhotoRow[]).map((photo) => ({
              id: photo.id,
              photoUrl: photo.photo_url,
            }))}
            labels={{
              // Raw templates: the client component fills {index}/{count}.
              openPhoto: t.raw("photoViewer.openPhoto") as string,
              dialog: t("photoViewer.dialog"),
              close: t("photoViewer.close"),
              previous: t("photoViewer.previous"),
              next: t("photoViewer.next"),
              counter: t.raw("photoViewer.counter") as string,
            }}
          />
        ) : null}

        <h2 className="text-2xl font-bold tracking-normal text-[var(--byfpv-text)]">
          {t("configurationHeading")}
        </h2>
        <BuildConfigDisplay build={build} catalogs={catalogs} />

        <CommunityPostComments
          postId={post.id}
          currentUserId={user?.id ?? null}
          currentUsername={currentUsername}
          initialComments={commentRows.map((row) => ({
            id: row.id,
            userId: row.user_id,
            content: row.content,
            createdAt: row.created_at,
            authorUsername: commentAuthorUsernameById.get(row.user_id) ?? null,
          }))}
        />
      </section>
    </main>
  );
}
