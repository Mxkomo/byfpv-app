import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { getLocalizedAlternates } from "../../../i18n/alternates";
import { Link } from "../../../i18n/navigation";
import { getRecentCommunityPosts } from "@/features/community/get-recent-community-posts";
import { LikeButton } from "./like-button";

const LISTING_LIMIT = 60;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Community.index");

  return {
    title: t("metaTitle"),
    alternates: getLocalizedAlternates(await getLocale(), "/community"),
  };
}

export default async function CommunityIndexPage() {
  const t = await getTranslations("Community.index");
  const { posts, isSignedIn } = await getRecentCommunityPosts(LISTING_LIMIT);

  return (
    <main className="byfpv-builder-page px-5 py-8 sm:px-8">
      <section className="byfpv-builder-container flex flex-col gap-8">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-normal text-[var(--byfpv-text)] sm:text-4xl">
              {t("title")}
            </h1>
            <p className="mt-3 text-sm leading-6 text-[var(--byfpv-muted)]">
              {t("subtitle")}
            </p>
          </div>
          <Link
            href="/community/new"
            className="byfpv-accent-button inline-flex min-h-11 shrink-0 items-center justify-center px-5 text-sm"
          >
            {t("publishCta")}
          </Link>
        </header>

        {posts.length === 0 ? (
          <p className="text-sm text-[var(--byfpv-muted)]">{t("empty")}</p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {posts.map((post) => (
              <article
                key={post.id}
                className="byfpv-builder-card flex flex-col overflow-hidden rounded-[18px] border border-[var(--byfpv-border)] bg-[var(--byfpv-surface)] transition-colors hover:border-[var(--byfpv-accent)]"
              >
                {/* display:contents : le lien n'ajoute pas sa propre boîte,
                    ses enfants (photo + texte) restent des enfants flex
                    directs de la carte — le bouton like peut alors rester
                    un frère du lien plutôt qu'un bouton imbriqué dans un
                    <a>, invalide en HTML et gênant pour stopPropagation. */}
                <Link href={`/community/${post.id}`} className="contents">
                  {post.photoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element -- URL Supabase Storage dynamique, hors domaines connus de next/image
                    <img
                      src={post.photoUrl}
                      alt=""
                      className="aspect-video w-full object-cover"
                    />
                  ) : null}
                  <div className="flex flex-1 flex-col gap-1 p-4 pb-0">
                    <h2 className="break-words text-lg font-bold text-[var(--byfpv-text)]">
                      {post.title}
                    </h2>
                    {post.authorUsername ? (
                      <p className="text-sm text-[var(--byfpv-muted)]">
                        {t("byLine", { username: post.authorUsername })}
                      </p>
                    ) : null}
                  </div>
                </Link>
                <div className="p-4 pt-3">
                  <LikeButton
                    postId={post.id}
                    isSignedIn={isSignedIn}
                    initialIsLiked={post.isLikedByViewer}
                    initialLikeCount={post.likeCount}
                  />
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
