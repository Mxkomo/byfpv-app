import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { createClient } from "@/lib/supabase/server";
import { loadBuilderCatalogs } from "../../builder/load-builder-catalogs";
import { parseCloudSavedBuildRecords } from "../../builder/saved-builder-configurations-cloud-merge";
import { BuildConfigDisplay } from "../../../build/build-config-display";
import { CommunityPostOwnerActions } from "./community-post-owner-actions";

const COMMUNITY_POSTS_TABLE = "community_posts";
const COMMUNITY_POST_PHOTOS_TABLE = "community_post_photos";
const PROFILES_TABLE = "profiles";
const USER_SAVED_BUILDS_TABLE = "user_saved_builds";

type CommunityPostRow = {
  id: string;
  user_id: string;
  saved_build_id: string;
  title: string;
  story: string | null;
  created_at: string;
  updated_at: string;
};

type CommunityPostPhotoRow = {
  id: string;
  photo_url: string;
  display_order: number;
};

type PublicProfileRow = { username: string | null };

type SavedBuildRow = {
  build_id: string;
  name: string;
  selection: unknown;
  created_at: string;
  updated_at: string;
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ postId: string }>;
}): Promise<Metadata> {
  const { postId } = await params;
  const supabase = await createClient();
  const { data: post } = await supabase
    .from(COMMUNITY_POSTS_TABLE)
    .select("title")
    .eq("id", postId)
    .maybeSingle<{ title: string }>();

  return {
    title: post ? `${post.title} — ByFPV` : "ByFPV",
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
    .select("id, user_id, saved_build_id, title, story, created_at, updated_at")
    .eq("id", postId)
    .maybeSingle<CommunityPostRow>();

  if (postError || !post) {
    notFound();
  }

  const [{ data: photos }, { data: profile }, { data: savedBuild }] =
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
        .from(USER_SAVED_BUILDS_TABLE)
        .select("build_id, name, selection, created_at, updated_at")
        .eq("id", post.saved_build_id)
        .maybeSingle<SavedBuildRow>(),
    ]);

  if (!savedBuild) {
    notFound();
  }

  const catalogs = await loadBuilderCatalogs();
  const [build] = parseCloudSavedBuildRecords(
    [
      {
        id: savedBuild.build_id,
        name: savedBuild.name,
        selection: savedBuild.selection,
        createdAt: savedBuild.created_at,
        updatedAt: savedBuild.updated_at,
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
            />
          ) : null}
        </header>

        {photos && photos.length > 0 ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
            {(photos as CommunityPostPhotoRow[]).map((photo) => (
              // eslint-disable-next-line @next/next/no-img-element -- URL Supabase Storage dynamique, hors domaines connus de next/image
              <img
                key={photo.id}
                src={photo.photo_url}
                alt=""
                className="aspect-square w-full rounded-md border border-[var(--byfpv-border)] object-cover"
              />
            ))}
          </div>
        ) : null}

        <h2 className="text-2xl font-bold tracking-normal text-[var(--byfpv-text)]">
          {t("configurationHeading")}
        </h2>
        <BuildConfigDisplay build={build} catalogs={catalogs} />
      </section>
    </main>
  );
}
