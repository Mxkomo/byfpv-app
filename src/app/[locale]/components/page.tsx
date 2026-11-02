import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { getLocalizedAlternates } from "../../../i18n/alternates";
import { Link } from "../../../i18n/navigation";
import { CATALOG_CATEGORY_SLUGS, createCatalogCategoryPath } from "./catalog-categories";
import {
  countCatalogProducts,
  loadCatalogCategoryFamilies,
  loadCatalogCategoryItems,
} from "./load-catalog-category";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Components");

  return {
    title: t("metaTitle"),
    description: t("metaDescription"),
    alternates: getLocalizedAlternates(await getLocale(), "/components"),
  };
}

/** Accueil du catalogue : une tuile par catégorie, avec son nombre de
 * produits (une famille compte pour un) ; la liste filtrable est sur
 * /components/<catégorie>. */
export default async function ComponentsPage() {
  const [t, tCategories] = await Promise.all([
    getTranslations("Components"),
    getTranslations("Builder.categories.plural"),
  ]);
  const categories = await Promise.all(
    CATALOG_CATEGORY_SLUGS.map(async (category) => {
      const [items, families] = await Promise.all([
        loadCatalogCategoryItems(category),
        loadCatalogCategoryFamilies(category),
      ]);
      return { category, productCount: countCatalogProducts(items, families) };
    }),
  );

  return (
    <main className="byfpv-builder-page px-5 py-8 sm:px-8">
      <section className="byfpv-builder-container flex flex-col gap-10">
        <Link href="/" className="text-sm font-medium text-zinc-600">
          {t("backToHome")}
        </Link>

        <header className="max-w-3xl">
          <p className="mb-4 text-sm font-semibold uppercase text-zinc-500">{t("kicker")}</p>
          <h1 className="text-4xl font-bold tracking-normal text-zinc-950 sm:text-5xl">{t("title")}</h1>
          <p className="mt-5 text-lg leading-8 text-zinc-700">{t("description")}</p>
        </header>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--byfpv-border)] bg-[var(--byfpv-surface)] p-5">
          <p className="text-sm text-[var(--byfpv-muted)]">{t("suggestBanner.text")}</p>
          <Link
            href="/suggest"
            className="shrink-0 text-sm font-semibold !text-[var(--byfpv-accent-text)] underline-offset-4 hover:underline"
          >
            {t("suggestBanner.cta")}
          </Link>
        </div>

        <nav aria-label={t("categoriesLabel")}>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {categories.map(({ category, productCount }) => (
              <li key={category}>
                <Link
                  href={createCatalogCategoryPath(category)}
                  className="flex h-full flex-col gap-2 rounded-xl border border-[var(--byfpv-border)] bg-[var(--byfpv-surface)] p-5 transition-colors hover:border-[var(--byfpv-accent)]"
                >
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="text-lg font-bold text-[var(--byfpv-text)]">{tCategories(category)}</span>
                    <span className="shrink-0 text-sm font-semibold text-[var(--byfpv-accent-text)]">
                      {t("productCount", { count: productCount })}
                    </span>
                  </span>
                  <span className="text-sm leading-6 text-[var(--byfpv-muted)]">{t(`sections.${category}.description`)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </section>
    </main>
  );
}
