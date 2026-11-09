import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Link } from "../../../../i18n/navigation";
import { getLocalizedPathname } from "../../../../i18n/pathnames";
import { getLocalizedAlternatesForPaths } from "../../../../i18n/alternates";
import { SITE_URL } from "../../../../lib/site-url";
import { buildShareMetadata } from "../../../share-card/share-metadata";
import { GUIDE_MDX_COMPONENTS } from "../guide-mdx-components";
import { loadGuideContent } from "@/features/guides/guide-content";
import { buildGuideArticleJsonLd, serializeJsonLd } from "@/features/guides/guide-json-ld";
import {
  findGuideBySlug,
  getGuidePath,
  GUIDE_LOCALES,
  GUIDES,
  GUIDES_INDEX_PATH,
  isGuideLocale,
  type Guide,
  type GuideLocale,
} from "@/features/guides/guides";

type Params = Promise<{ locale: string; slug: string }>;

export function generateStaticParams() {
  return GUIDES.flatMap((guide) => GUIDE_LOCALES.map((locale) => ({ locale, slug: guide.slugs[locale] })));
}

function pathsByLocale(guide: Guide) {
  return Object.fromEntries(GUIDE_LOCALES.map((locale) => [locale, getGuidePath(guide, locale)]));
}

/** The guide for this URL; a slug of the other language redirects (308) to
 * the visitor's language — a language switch keeps the path, slug included. */
function resolveGuide(locale: string, slug: string): { guide: Guide; locale: GuideLocale } {
  const found = findGuideBySlug(decodeURIComponent(slug));
  if (!found || !isGuideLocale(locale)) notFound();
  if (found.locale !== locale) {
    permanentRedirect(getLocalizedPathname(locale, getGuidePath(found.guide, locale)));
  }
  return { guide: found.guide, locale };
}

function formatDate(value: string, locale: string) {
  return new Intl.DateTimeFormat(locale, { dateStyle: "long", timeZone: "Europe/Paris" }).format(
    new Date(`${value}T12:00:00Z`),
  );
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale: rawLocale, slug } = await params;
  const { guide, locale } = resolveGuide(rawLocale, slug);
  const [t, tSite] = await Promise.all([
    getTranslations({ locale, namespace: `Guides.guides.${guide.id}` }),
    getTranslations({ locale, namespace: "SiteMeta" }),
  ]);
  const path = getLocalizedPathname(locale, getGuidePath(guide, locale));

  return {
    title: t("metaTitle"),
    alternates: getLocalizedAlternatesForPaths(locale, pathsByLocale(guide)),
    ...buildShareMetadata({
      title: t("h1"),
      description: t("description"),
      path,
      ogLocale: tSite("ogLocale"),
    }),
    description: t("description"),
  };
}

export default async function GuideRoute({ params }: { params: Params }) {
  const { locale: rawLocale, slug } = await params;
  const { guide, locale } = resolveGuide(rawLocale, slug);
  const [t, tGuide, Content] = await Promise.all([
    getTranslations({ locale, namespace: "Guides.page" }),
    getTranslations({ locale, namespace: `Guides.guides.${guide.id}` }),
    loadGuideContent(guide.id, locale),
  ]);
  if (!Content) notFound();

  const path = getLocalizedPathname(locale, getGuidePath(guide, locale));
  const jsonLd = buildGuideArticleJsonLd({
    url: `${SITE_URL}${path}`,
    imageUrl: `${SITE_URL}${path}/opengraph-image`,
    headline: tGuide("h1"),
    description: tGuide("description"),
    locale,
    publishedAt: guide.publishedAt,
    updatedAt: guide.updatedAt,
  });

  return (
    <main className="byfpv-builder-page px-5 py-8 sm:px-8">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }} />
      <article className="byfpv-builder-container flex flex-col">
        <header className="max-w-3xl">
          <p className="text-sm font-semibold text-[var(--byfpv-muted)]">
            <Link href={GUIDES_INDEX_PATH} className="hover:!underline">
              {t("eyebrow")}
            </Link>
          </p>
          <h1 className="mt-2 break-words text-4xl font-bold tracking-normal text-[var(--byfpv-text)] sm:text-5xl">
            {tGuide("h1")}
          </h1>
          <p className="mt-4 text-sm text-[var(--byfpv-muted)]">
            {t.rich("updatedOn", {
              date: () => <time dateTime={guide.updatedAt}>{formatDate(guide.updatedAt, locale)}</time>,
            })}
          </p>
        </header>

        <div className="mt-6 max-w-3xl">
          <Content components={GUIDE_MDX_COMPONENTS} />
        </div>

        {guide.related.length > 0 ? (
          <section aria-labelledby="guide-related" className="byfpv-builder-panel mt-10 max-w-3xl p-5">
            <h2 id="guide-related" className="text-xl font-bold tracking-normal text-[var(--byfpv-text)]">
              {tGuide("relatedTitle")}
            </h2>
            <ul className="mt-4 flex flex-wrap gap-3">
              {guide.related.map((link) => (
                <li key={link.key}>
                  <Link
                    href={link.href}
                    className="inline-flex min-h-11 items-center rounded-full border border-[var(--byfpv-border)] px-4 text-sm font-semibold !text-[var(--byfpv-text)] hover:border-[var(--byfpv-accent)] hover:!text-[var(--byfpv-accent-text)]"
                  >
                    {tGuide(`related.${link.key}`)}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <p className="mt-10">
          <Link href={GUIDES_INDEX_PATH} className="text-sm font-semibold !text-[var(--byfpv-accent-text)] hover:!underline">
            {t("allGuides")}
          </Link>
        </p>
      </article>
    </main>
  );
}
