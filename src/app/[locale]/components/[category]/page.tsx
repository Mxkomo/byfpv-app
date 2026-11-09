import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { getLocalizedAlternates } from "../../../../i18n/alternates";
import { Link } from "../../../../i18n/navigation";
import { getActiveMarketCountryCode } from "@/lib/market/market-server";
import { loadBestMarketOffersSafely } from "@/server/builder-public-market-offers";
import {
  CATALOG_CATEGORY_SLUGS,
  createCatalogCategoryPath,
  isCatalogCategorySlug,
} from "../catalog-categories";
import { loadCatalogCategoryFamilies, loadCatalogCategoryItems } from "../load-catalog-category";
import { CatalogCategoryListing } from "./catalog-category-listing";
import { GuideLink } from "../../guides/guide-link";
import { ANTENNA_CONNECTORS_GUIDE_ID } from "@/features/guides/guides";

export const dynamicParams = false;

export function generateStaticParams() {
  return CATALOG_CATEGORY_SLUGS.map((category) => ({ category }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ category: string }>;
}): Promise<Metadata> {
  const { category } = await params;
  if (!isCatalogCategorySlug(category)) return {};
  const [t, tCategories, locale] = await Promise.all([
    getTranslations("Components"),
    getTranslations("Builder.categories.plural"),
    getLocale(),
  ]);

  // Canonique sans paramètre : une liste filtrée (?connector=mmcx) n'est pas
  // une page de plus pour les moteurs de recherche.
  return {
    title: t("categoryPage.metaTitle", { category: tCategories(category) }),
    description: t(`sections.${category}.description`),
    alternates: getLocalizedAlternates(locale, createCatalogCategoryPath(category)),
  };
}

export default async function CatalogCategoryPage({
  params,
}: {
  params: Promise<{ category: string }>;
}) {
  const { category } = await params;
  if (!isCatalogCategorySlug(category)) notFound();

  const market = await getActiveMarketCountryCode();
  const [t, tCategories, tGuides, locale, items, families, marketOffers] = await Promise.all([
    getTranslations("Components"),
    getTranslations("Builder.categories.plural"),
    getTranslations("Guides"),
    getLocale(),
    loadCatalogCategoryItems(category),
    loadCatalogCategoryFamilies(category),
    loadBestMarketOffersSafely(market),
  ]);
  const isEmpty = items.kind === "stacks" ? items.stacks.length === 0 : items.components.length === 0;

  return (
    <main className="byfpv-builder-page px-5 py-8 sm:px-8">
      <section className="byfpv-builder-container flex flex-col gap-6">
        <header className="max-w-3xl">
          <nav aria-label={t("categoryPage.breadcrumbRoot")} className="text-sm text-[var(--byfpv-muted)]">
            <Link href="/components" className="font-semibold underline-offset-4 hover:text-[var(--byfpv-text)] hover:underline">
              {t("categoryPage.breadcrumbRoot")}
            </Link>
            <span aria-hidden="true"> › </span>
            <span aria-current="page">{tCategories(category)}</span>
          </nav>
          <h1 className="mt-5 text-4xl font-bold tracking-normal text-zinc-950 sm:text-5xl">{tCategories(category)}</h1>
          <p className="mt-4 text-lg leading-8 text-zinc-700">{t(`sections.${category}.description`)}</p>
          {category === "video-antenna" ? (
            <p className="mt-3">
              <GuideLink guideId={ANTENNA_CONNECTORS_GUIDE_ID} locale={locale} label={tGuides("antennaConnectorsLink")} />
            </p>
          ) : null}
        </header>

        <nav aria-label={t("categoryPage.categoriesNav")} className="-mx-5 overflow-x-auto px-5 [scrollbar-width:none] sm:-mx-8 sm:px-8">
          <ul className="flex gap-2 pb-1">
            {CATALOG_CATEGORY_SLUGS.map((slug) => (
              <li key={slug} className="shrink-0">
                <Link
                  href={createCatalogCategoryPath(slug)}
                  aria-current={slug === category ? "page" : undefined}
                  className={`inline-flex min-h-9 items-center rounded-full border px-3 text-xs font-semibold ${
                    slug === category
                      ? "border-[var(--byfpv-accent)] bg-[color:var(--byfpv-accent)]/15 text-[var(--byfpv-text)]"
                      : "border-[var(--byfpv-border)] text-[var(--byfpv-muted)] hover:border-[var(--byfpv-accent)] hover:text-[var(--byfpv-text)]"
                  }`}
                >
                  {tCategories(slug)}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        {isEmpty ? (
          <div className="rounded-xl border border-[var(--byfpv-border)] bg-[var(--byfpv-surface)] p-6">
            <h2 className="text-xl font-bold text-[var(--byfpv-text)]">{t(`sections.${category}.emptyTitle`)}</h2>
            <p className="mt-3 text-base leading-7 text-[var(--byfpv-muted)]">{t(`sections.${category}.emptyDescription`)}</p>
          </div>
        ) : (
          <CatalogCategoryListing items={items} marketOffers={marketOffers} families={families} />
        )}
      </section>
    </main>
  );
}
