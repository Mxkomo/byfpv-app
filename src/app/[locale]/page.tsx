import type { Metadata } from "next";
import type { ReactNode } from "react";
import { getLocale, getTranslations } from "next-intl/server";
import { getLocalizedAlternates } from "../../i18n/alternates";
import Image from "next/image";
import { Link } from "../../i18n/navigation";
import byfpvIcon from "../logos/ByFPV_logo_white2.png";
import {
  getRecentComponents,
  type RecentCatalogComponent,
} from "@/features/catalog/get-recent-components";
import { getCatalogStats } from "@/features/catalog/get-catalog-stats";
import {
  getRecentCommunityPosts,
  type RecentCommunityPost,
} from "@/features/community/get-recent-community-posts";
import { getActiveMarketCountryCode } from "@/lib/market/market-server";
import {
  createBuilderPublicMarketOfferTargetKey,
  getBestKnownBuilderPublicMarketOfferPriceCents,
  type BuilderPublicMarketOffer,
} from "@/features/builder/builder-public-market-offer";
import { loadBestBuilderPublicMarketOffers } from "@/server/builder-public-market-offers";
import { getBuilderPublicMarketOffersRuntime } from "@/server/builder-public-market-offers/builder-public-market-offers-runtime";
import { createBuilderComponentDetailPath } from "./builder/builder-component-detail";
import { CatalogComponentCard } from "./components/catalog-component-card";
import { ScrollReveal } from "../scroll-reveal";
import { LikeButton } from "./community/like-button";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Home");

  return {
    title: t("metaTitle"),
    description: t("metaDescription"),
    alternates: getLocalizedAlternates(await getLocale(), "/"),
  };
}

function FrameIcon() {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" fill="none" aria-hidden="true">
      <path
        d="M4 4l16 16M20 4L4 20"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <circle cx="4" cy="4" r="2.25" fill="currentColor" />
      <circle cx="20" cy="4" r="2.25" fill="currentColor" />
      <circle cx="4" cy="20" r="2.25" fill="currentColor" />
      <circle cx="20" cy="20" r="2.25" fill="currentColor" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="9.25" stroke="currentColor" strokeWidth="2" />
      <path
        d="M8 12.5l2.75 2.75L16.5 9"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function CartIcon() {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" fill="none" aria-hidden="true">
      <path
        d="M3 4h2l2.4 12.2a2 2 0 0 0 2 1.6h7.2a2 2 0 0 0 2-1.6L20 8H6"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="10" cy="21" r="1.5" fill="currentColor" />
      <circle cx="17" cy="21" r="1.5" fill="currentColor" />
    </svg>
  );
}

const HOW_IT_WORKS_STEPS: {
  id: "chooseComponents" | "checkCompatibility" | "orderOnAliexpress";
  Icon: () => ReactNode;
}[] = [
  { id: "chooseComponents", Icon: FrameIcon },
  { id: "checkCompatibility", Icon: CheckIcon },
  { id: "orderOnAliexpress", Icon: CartIcon },
];

async function HowItWorksSection() {
  const t = await getTranslations("Home.howItWorks");

  return (
    <section className="byfpv-builder-container px-6 py-16 sm:px-10">
      <h2 className="text-center text-3xl font-bold text-[var(--byfpv-text)] sm:text-4xl">
        {t("title")}
      </h2>
      <div className="mt-10 grid gap-6 md:grid-cols-3">
        {HOW_IT_WORKS_STEPS.map((step, index) => (
          <article
            key={step.id}
            className="flex flex-col items-center gap-3 rounded-xl border border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] p-6 text-center"
          >
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-[var(--byfpv-bg)] text-[var(--byfpv-accent-text)]">
              <step.Icon />
            </span>
            <p className="text-xs font-semibold uppercase tracking-wide text-[var(--byfpv-muted)]">
              {t("stepLabel", { number: index + 1 })}
            </p>
            <h3 className="text-xl font-bold text-[var(--byfpv-text)]">
              {t(`steps.${step.id}.title`)}
            </h3>
            <p className="text-sm leading-6 text-[var(--byfpv-muted)]">
              {t(`steps.${step.id}.description`)}
            </p>
          </article>
        ))}
      </div>
    </section>
  );
}

async function ComparisonHighlightSection() {
  const t = await getTranslations("Home.comparisonHighlight");

  return (
    <section className="byfpv-builder-container px-6 py-8 sm:px-10">
      <div className="flex flex-col items-center gap-4 rounded-xl border border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] p-8 text-center">
        <h2 className="text-2xl font-bold text-[var(--byfpv-text)] sm:text-3xl">
          {t("title")}
        </h2>
        <p className="max-w-2xl text-sm leading-6 text-[var(--byfpv-muted)] sm:text-base">
          {t("description")}
        </p>
        <Link href="/builder/compare" className="byfpv-accent-button inline-flex min-h-11 items-center justify-center px-5 text-sm">
          {t("cta")}
        </Link>
      </div>
    </section>
  );
}

async function CommunityBuildsSection({
  posts,
  isSignedIn,
}: {
  posts: RecentCommunityPost[];
  isSignedIn: boolean;
}) {
  const t = await getTranslations("Home.communityBuilds");
  const photos = posts.filter((post) => post.photoUrl).slice(0, 3);

  return (
    <section className="byfpv-builder-container px-6 py-8 sm:px-10">
      <div className="flex flex-col items-center gap-4 rounded-xl border border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] p-8 text-center">
        <h2 className="text-2xl font-bold text-[var(--byfpv-text)] sm:text-3xl">
          {t("title")}
        </h2>
        <p className="max-w-2xl text-sm leading-6 text-[var(--byfpv-muted)] sm:text-base">
          {t("description")}
        </p>
        {photos.length > 0 ? (
          <div className="grid w-full max-w-2xl grid-cols-3 gap-3">
            {photos.map((post) => (
              <div key={post.id} className="flex flex-col gap-2">
                <Link
                  href={`/community/${post.id}`}
                  className="overflow-hidden rounded-lg border border-[var(--byfpv-border)]"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element -- URL Supabase Storage dynamique, hors domaines connus de next/image */}
                  <img
                    src={post.photoUrl ?? undefined}
                    alt={t("recentPhotoAlt")}
                    className="aspect-square w-full object-cover"
                  />
                </Link>
                <LikeButton
                  postId={post.id}
                  isSignedIn={isSignedIn}
                  initialIsLiked={post.isLikedByViewer}
                  initialLikeCount={post.likeCount}
                />
              </div>
            ))}
          </div>
        ) : null}
        <Link
          href="/community"
          className="byfpv-accent-button inline-flex min-h-11 items-center justify-center px-5 text-sm"
        >
          {t("cta")}
        </Link>
      </div>
    </section>
  );
}

function resolveRecentComponentPrice({
  marketOffers,
  component,
}: {
  marketOffers: Record<string, BuilderPublicMarketOffer>;
  component: RecentCatalogComponent;
}) {
  const offer =
    marketOffers[createBuilderPublicMarketOfferTargetKey("component", component.id)] ??
    null;
  const offerPriceCents = getBestKnownBuilderPublicMarketOfferPriceCents(offer);

  return {
    priceCents: offerPriceCents ?? component.priceCents,
    isListingPrice: offerPriceCents !== null && offer?.scope === "listing",
  };
}

async function RecentComponentsSection({
  components,
  marketOffers,
}: {
  components: Awaited<ReturnType<typeof getRecentComponents>>;
  marketOffers: Record<string, BuilderPublicMarketOffer>;
}) {
  if (components.length === 0) {
    return null;
  }

  const t = await getTranslations("Home.recentComponents");
  const tCommon = await getTranslations("Common");
  const tCategories = await getTranslations("Builder.categories");

  return (
    <section className="byfpv-builder-container px-6 py-16 sm:px-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="text-3xl font-bold text-[var(--byfpv-text)] sm:text-4xl">
          {t("title")}
        </h2>
        <Link
          href="/components"
          className="byfpv-home-more-link inline-flex items-center gap-1.5 text-sm font-semibold !text-[var(--byfpv-accent-text)]"
        >
          <span className="byfpv-home-more-link-underline">{t("viewAll")}</span>
          <span className="byfpv-home-more-link-arrow" aria-hidden="true">
            →
          </span>
        </Link>
      </div>
      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {components.map((component) => {
          const price = resolveRecentComponentPrice({ marketOffers, component });

          return (
            <CatalogComponentCard
              key={component.id}
              categoryLabel={tCategories(component.categorySlug)}
              brand={component.brand}
              model={component.model}
              imageUrl={component.imageUrl}
              imageLabel={tCommon("componentImageAlt", {
                brand: component.brand,
                model: component.model,
              })}
              priceCents={price.priceCents}
              isListingPrice={price.isListingPrice}
              specs={[]}
              detailHref={createBuilderComponentDetailPath(
                component.categorySlug,
                component.slug,
              )}
            />
          );
        })}
      </div>
    </section>
  );
}

async function StatsSection({
  componentCount,
  brandCount,
}: {
  componentCount: number;
  brandCount: number;
}) {
  const t = await getTranslations("Home.stats");

  return (
    <section className="byfpv-builder-container px-6 py-16 sm:px-10">
      <div className="grid gap-6 rounded-xl border border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] p-8 text-center sm:grid-cols-3">
        <div>
          <p className="text-4xl font-bold text-[var(--byfpv-accent-text)]">
            {componentCount}
          </p>
          <p className="mt-2 text-sm font-semibold text-[var(--byfpv-muted)]">
            {t("componentCount")}
          </p>
        </div>
        <div>
          <p className="text-4xl font-bold text-[var(--byfpv-accent-text)]">
            {brandCount}
          </p>
          <p className="mt-2 text-sm font-semibold text-[var(--byfpv-muted)]">
            {t("brandCount")}
          </p>
        </div>
        <div>
          <p className="text-4xl font-bold text-[var(--byfpv-accent-text)]">
            {t("dailyLabel")}
          </p>
          <p className="mt-2 text-sm font-semibold text-[var(--byfpv-muted)]">
            {t("dailyDescription")}
          </p>
        </div>
      </div>
    </section>
  );
}

export default async function Home() {
  const t = await getTranslations("Home");
  const activeMarket = await getActiveMarketCountryCode();
  const [recentComponents, recentCommunityPostsResult, stats, marketOffers] = await Promise.all([
    getRecentComponents(6),
    getRecentCommunityPosts(3),
    getCatalogStats(),
    Promise.resolve()
      .then(() => getBuilderPublicMarketOffersRuntime())
      .then((runtime) =>
        loadBestBuilderPublicMarketOffers({
          repository: runtime.repository,
          market: activeMarket,
        }),
      )
      .catch(() => ({}) as Record<string, BuilderPublicMarketOffer>),
  ]);

  return (
    <main className="byfpv-builder-page">
      <ScrollReveal>
        <section className="flex items-center justify-center px-6 py-24 sm:px-10 sm:py-32">
          <div className="mx-auto flex w-full max-w-3xl flex-col items-center gap-8 text-center">
            <Image
              src={byfpvIcon}
              alt="ByFPV"
              priority
              className="h-36 w-36 sm:h-40 sm:w-40"
            />
            <div>
              <p className="mb-4 text-sm font-semibold uppercase tracking-wide text-[var(--byfpv-muted)]">
                {t("heroKicker")}
              </p>
              <h1 className="text-5xl font-bold tracking-normal text-[var(--byfpv-text)] sm:text-6xl">
                {t("heroTitle")}
              </h1>
              <p className="mx-auto mt-6 max-w-xl text-lg leading-8 text-[var(--byfpv-muted)] sm:text-xl">
                {t("heroSubtitle")}
              </p>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row">
              <Link
                href="/builder"
                className="byfpv-accent-button inline-flex min-h-12 items-center justify-center px-6 py-3 text-sm"
              >
                {t("startCta")}
              </Link>
              <Link
                href="/components"
                className="inline-flex min-h-12 items-center justify-center rounded-xl border border-[var(--byfpv-text)] px-6 py-3 text-sm font-semibold !text-[var(--byfpv-text)] transition-colors hover:bg-[var(--byfpv-surface-raised)]"
              >
                {t("browseCta")}
              </Link>
            </div>
          </div>
        </section>
      </ScrollReveal>

      <ScrollReveal delayMs={100}>
        <HowItWorksSection />
      </ScrollReveal>
      <ScrollReveal delayMs={150}>
        <ComparisonHighlightSection />
      </ScrollReveal>
      <ScrollReveal delayMs={175}>
        <CommunityBuildsSection
          posts={recentCommunityPostsResult.posts}
          isSignedIn={recentCommunityPostsResult.isSignedIn}
        />
      </ScrollReveal>
      <ScrollReveal delayMs={200}>
        <RecentComponentsSection
          components={recentComponents}
          marketOffers={marketOffers}
        />
      </ScrollReveal>
      <ScrollReveal delayMs={300}>
        <StatsSection
          componentCount={stats.componentCount}
          brandCount={stats.brandCount}
        />
      </ScrollReveal>
    </main>
  );
}
