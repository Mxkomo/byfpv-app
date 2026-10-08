import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { Link, permanentRedirect } from "../../../../../../i18n/navigation";
import { notFound } from "next/navigation";
import { cache } from "react";
import { getLocalizedPathname } from "../../../../../../i18n/pathnames";
import { getLocalizedAlternates } from "../../../../../../i18n/alternates";
import { buildShareMetadata } from "../../../../../share-card/share-metadata";
import { isBuilderComponentRouteSlug } from "@/features/builder/builder-component-routes";
import {
  createBuilderPublicMarketOfferTargetKey,
} from "@/features/builder/builder-public-market-offer";
import { formatComponentPrice } from "@/features/builder/format-component-price";
import {
  createActiveComponentSlugAliasRedirectPath,
  resolveActiveComponentSlugAlias,
} from "@/features/catalog/get-component-slug-alias";
import { getActiveMarketCountryCode } from "@/lib/market/market-server";
import {
  loadAllTargetMarketOffersSafely,
  loadBestMarketOffersSafely,
} from "@/server/builder-public-market-offers";
import {
  resolveBuilderComponentDetail,
  type BuilderComponentDetail,
} from "../../../builder-component-detail";
import { BuilderComparisonToggle } from "../../../builder-comparison-entrypoints";
import { DigitalVtxSystemProprietaryWarning } from "../../digital-vtx-system-proprietary-warning";
import { ConfigureWithComponentButton } from "../../../configure-with-component-button";
import { BuilderPublicMarketOfferCard } from "../../../builder-public-market-offer-card";
import { BuilderPublicMarketOfferComparisonTable } from "../../../builder-public-market-offer-comparison-table";
import { loadBuilderCatalogs } from "../../../load-builder-catalogs";
import { ComponentCompatibilityPanel } from "./component-compatibility-panel";

function truncateDescription(description: string, fallback: string) {
  const text = description.replaceAll(/<[^>]*>/g, "").trim();

  if (text === "") {
    return fallback;
  }

  return text.length > 150 ? `${text.slice(0, 147)}...` : text;
}

const getDetail = cache(async (category: string, slug: string) => {
  const catalogs = await loadBuilderCatalogs();
  const detail = resolveBuilderComponentDetail(category, slug, catalogs);

  return { catalogs, detail };
});

const getAliasRedirectPath = cache(async (category: string, slug: string) => {
  const canonicalSlug = await resolveActiveComponentSlugAlias(category, slug);

  return createActiveComponentSlugAliasRedirectPath({
    categorySlug: category,
    requestedSlug: slug,
    canonicalSlug,
  });
});

export async function generateMetadata({
  params,
}: {
  params: Promise<{ category: string; slug: string }>;
}): Promise<Metadata> {
  const { category, slug } = await params;

  if (!isBuilderComponentRouteSlug(category) || slug.trim() === "") {
    return {};
  }

  const { detail } = await getDetail(category, slug);

  if (!detail) {
    const redirectPath = await getAliasRedirectPath(category, slug);

    if (redirectPath) {
      const locale = await getLocale();
      permanentRedirect({ href: redirectPath, locale });
    }

    return {};
  }

  const [tDetail, tSite, locale] = await Promise.all([
    getTranslations("Builder.detail"),
    getTranslations("SiteMeta"),
    getLocale(),
  ]);
  const description = truncateDescription(
    detail.description,
    tDetail("metaDescriptionFallback"),
  );

  return {
    title: `${detail.brand} ${detail.model} — ${detail.categoryLabel} | ByFPV`,
    alternates: getLocalizedAlternates(locale, `/builder/components/${category}/${slug}`),
    ...buildShareMetadata({
      title: `${detail.brand} ${detail.model} — ${detail.categoryLabel}`,
      description,
      path: getLocalizedPathname(locale, `/builder/components/${category}/${slug}`),
      ogLocale: tSite("ogLocale"),
      type: "website",
    }),
  };
}

async function ComponentImage({ detail }: { detail: BuilderComponentDetail }) {
  const t = await getTranslations("Common");
  const tCard = await getTranslations("CatalogComponentCard");
  const imageAlt = t("componentImageAlt", {
    brand: detail.brand,
    model: detail.model,
  });

  return (
    <div
      className="h-[120px] w-[120px] shrink-0 overflow-hidden rounded-xl border border-[var(--byfpv-border)] bg-[var(--byfpv-surface)] bg-contain bg-center bg-no-repeat"
      role={detail.imageUrl ? "img" : undefined}
      aria-label={detail.imageUrl ? imageAlt : undefined}
      style={
        detail.imageUrl ? { backgroundImage: `url(${detail.imageUrl})` } : {}
      }
    >
      {detail.imageUrl ? (
        <span className="sr-only">{imageAlt}</span>
      ) : (
        <span className="flex h-full items-center justify-center px-2 text-center text-xs font-medium leading-tight text-[var(--byfpv-muted)]">
          {tCard("imageComingSoon")}
        </span>
      )}
    </div>
  );
}

export default async function BuilderComponentDetailPage({
  params,
}: {
  params: Promise<{ category: string; slug: string }>;
}) {
  const { category, slug } = await params;

  if (!isBuilderComponentRouteSlug(category) || slug.trim() === "") {
    notFound();
  }

  const { catalogs, detail } = await getDetail(category, slug);

  if (!detail) {
    const redirectPath = await getAliasRedirectPath(category, slug);

    if (redirectPath) {
      const locale = await getLocale();
      permanentRedirect({ href: redirectPath, locale });
    }

    notFound();
  }

  const tCategories = await getTranslations("Builder.categories");
  const tSpecs = await getTranslations("Builder.specs");
  const tSpecValue = await getTranslations("SpecValue");
  const tDetail = await getTranslations("Builder.detail");
  const activeMarket = await getActiveMarketCountryCode();
  const [offers, allOffers] = await Promise.all([
    loadBestMarketOffersSafely(activeMarket),
    loadAllTargetMarketOffersSafely({
      targetType: "component",
      targetId: detail.componentId,
      market: activeMarket,
    }),
  ]);
  const marketOffer =
    offers[
      createBuilderPublicMarketOfferTargetKey(
        "component",
        detail.componentId,
      )
    ] ?? null;
  const headerPriceCents = marketOffer?.priceCents ?? detail.priceCents;
  const locale = await getLocale();
  const digitalVtxSystemBrand =
    detail.categorySlug === "digital-vtx-system"
      ? catalogs.digitalVtxSystems.find(
          (system) => system.id === detail.componentId,
        )?.specifications.system_brand ?? detail.brand
      : null;

  return (
    <main className="byfpv-builder-page px-6 py-10 sm:px-10">
      <section className="mx-auto flex max-w-6xl flex-col gap-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-4">
            <Link
              href={detail.selectionRoute}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--byfpv-text)] underline-offset-4 hover:text-[var(--byfpv-accent-text)] hover:underline focus:outline-none focus:ring-2 focus:ring-[var(--byfpv-accent)]"
            >
              <span aria-hidden="true">←</span> {tDetail("backToSelection")}
            </Link>
            {detail.categorySlug === "frame" ? (
              <ConfigureWithComponentButton
                target={{ kind: "frame", componentId: detail.componentId }}
              />
            ) : (
              <Link
                href={detail.selectionRoute}
                className="byfpv-accent-button inline-flex min-h-9 items-center justify-center px-4 text-sm"
              >
                {tDetail("configureWithComponent")}
              </Link>
            )}
          </div>
          {detail.categorySlug === "digital-vtx-system" ? null : (
            <BuilderComparisonToggle
              product={{
                category: detail.categorySlug,
                slug: detail.componentSlug,
                brand: detail.brand,
                model: detail.model,
              }}
            />
          )}
        </div>

        {digitalVtxSystemBrand !== null ? (
          <DigitalVtxSystemProprietaryWarning systemBrand={digitalVtxSystemBrand} />
        ) : null}

        <header className="flex flex-col gap-5 rounded-xl border border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] p-5 sm:flex-row sm:items-center">
          <ComponentImage detail={detail} />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold uppercase tracking-wide text-[var(--byfpv-muted)]">
              {detail.brand}
            </p>
            <h1 className="mt-1 break-words text-3xl font-bold text-[var(--byfpv-text)] sm:text-4xl">
              {detail.model}
            </h1>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center rounded-md bg-[var(--byfpv-surface)] px-2.5 py-1 text-xs font-semibold uppercase tracking-wide text-[var(--byfpv-muted)]">
                {tCategories(detail.displayCategorySlug)}
              </span>
              {headerPriceCents !== null ? (
                <span className="text-2xl font-bold text-[var(--byfpv-accent-text)]">
                  {formatComponentPrice(headerPriceCents, locale)}
                </span>
              ) : (
                <span className="text-sm font-semibold text-[var(--byfpv-muted)]">
                  {tDetail("priceUnavailable")}
                </span>
              )}
            </div>
          </div>
        </header>

        <section className="rounded-xl border border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] p-5">
          <h2 className="text-2xl font-bold tracking-normal text-[var(--byfpv-text)]">
            {tDetail("technicalSpecs")}
          </h2>
          <dl className="mt-5 grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
            {detail.specificationRows.map((row) => (
              <div key={row.key} className="min-w-0">
                <dt className="font-medium text-[var(--byfpv-muted)]">
                  {row.groupKey
                    ? `${tSpecs(`group.${row.groupKey}`)} — ${tSpecs(row.labelKey)}`
                    : tSpecs(row.labelKey)}
                </dt>
                <dd className="mt-1 break-words font-bold text-[var(--byfpv-text)]">
                  {row.notSpecified
                    ? tSpecValue("notSpecified")
                    : row.booleanValue === undefined
                      ? row.value
                      : tSpecValue(row.booleanValue ? "yes" : "no")}
                  {row.provenance?.provenance === "unsourced" ? (
                    <span
                      className="ml-2 rounded border border-amber-300/50 px-1.5 py-0.5 text-xs font-semibold text-amber-300"
                      title={row.provenance.justification ?? undefined}
                    >
                      {tSpecValue("unverified")}
                    </span>
                  ) : row.provenance?.provenance === "erratum" ? (
                    <a
                      href={row.provenance.proofUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="ml-2 rounded border border-sky-300/50 px-1.5 py-0.5 text-xs font-semibold text-sky-300 hover:underline"
                      title={`« ${row.provenance.proofQuote} »`}
                    >
                      {tSpecValue("documentedErratum")}
                    </a>
                  ) : null}
                </dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="rounded-xl border border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] p-5">
          <h2 className="text-2xl font-bold tracking-normal text-[var(--byfpv-text)]">
            {tDetail("bestPublicOffer")}
          </h2>
          <p className="mt-2 text-sm leading-6 text-[var(--byfpv-muted)]">
            {tDetail("marketNotice", { market: activeMarket })}
          </p>
          <div className="mt-5">
            <BuilderPublicMarketOfferCard offer={marketOffer} />
          </div>
        </section>

        <BuilderPublicMarketOfferComparisonTable offers={allOffers} />

        <ComponentCompatibilityPanel detail={detail} catalogs={catalogs} />
      </section>
    </main>
  );
}
