import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { cache } from "react";
import { isBuilderComponentRouteSlug } from "@/features/builder/builder-component-routes";
import {
  createBuilderPublicMarketOfferTargetKey,
  type BuilderPublicMarketOffer,
} from "@/features/builder/builder-public-market-offer";
import { formatComponentPrice } from "@/features/builder/format-component-price";
import {
  createActiveComponentSlugAliasRedirectPath,
  resolveActiveComponentSlugAlias,
} from "@/features/catalog/get-component-slug-alias";
import { getActiveMarketCountryCode } from "@/lib/market/market-server";
import {
  getAllComponentMarketOffers,
  loadBestBuilderPublicMarketOffers,
  type BuilderPublicComponentMarketOffer,
} from "@/server/builder-public-market-offers";
import { getBuilderPublicMarketOffersRuntime } from "@/server/builder-public-market-offers/builder-public-market-offers-runtime";
import {
  resolveBuilderComponentDetail,
  type BuilderComponentDetail,
} from "../../../builder-component-detail";
import { BuilderComparisonToggle } from "../../../builder-comparison-entrypoints";
import { BuilderPublicMarketOfferCard } from "../../../builder-public-market-offer-card";
import { BuilderPublicMarketOfferComparisonTable } from "../../../builder-public-market-offer-comparison-table";
import { loadBuilderCatalogs } from "../../../load-builder-catalogs";
import { ComponentCompatibilityPanel } from "./component-compatibility-panel";

function truncateDescription(description: string) {
  const text = description.replaceAll(/<[^>]*>/g, "").trim();

  if (text === "") {
    return "Fiche détaillée d’un composant du builder ByFPV.";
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
      permanentRedirect(redirectPath);
    }

    return {};
  }

  return {
    title: `${detail.brand} ${detail.model} — ${detail.categoryLabel} | ByFPV`,
    description: truncateDescription(detail.description),
  };
}

function ComponentImage({ detail }: { detail: BuilderComponentDetail }) {
  return (
    <div
      className="flex aspect-[16/9] w-full items-center justify-center rounded-md bg-zinc-100 bg-cover bg-center text-sm font-medium text-zinc-500"
      role={detail.imageUrl ? "img" : undefined}
      aria-label={
        detail.imageUrl
          ? `Image de ${detail.brand} ${detail.model}`
          : "Image à venir"
      }
      style={
        detail.imageUrl ? { backgroundImage: `url(${detail.imageUrl})` } : {}
      }
    >
      {detail.imageUrl ? (
        <span className="sr-only">
          Image de {detail.brand} {detail.model}
        </span>
      ) : (
        "Image à venir"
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
      permanentRedirect(redirectPath);
    }

    notFound();
  }

  const activeMarket = await getActiveMarketCountryCode();
  let offers: Record<string, BuilderPublicMarketOffer> = {};
  let allOffers: readonly BuilderPublicComponentMarketOffer[] = [];
  try {
    const runtime = getBuilderPublicMarketOffersRuntime();
    [offers, allOffers] = await Promise.all([
      loadBestBuilderPublicMarketOffers({
        repository: runtime.repository,
        market: activeMarket,
      }),
      getAllComponentMarketOffers({
        repository: runtime.repository,
        targetType: "component",
        targetId: detail.componentId,
        market: activeMarket,
      }),
    ]);
  } catch {
    // DATABASE_URL absent ou offres indisponibles — on continue sans offres
  }
  const marketOffer =
    offers[
      createBuilderPublicMarketOfferTargetKey(
        "component",
        detail.componentId,
      )
    ] ?? null;

  return (
    <main className="byfpv-builder-page px-6 py-10 sm:px-10">
      <section className="mx-auto flex max-w-6xl flex-col gap-8">
        <header className="max-w-3xl">
          <Link
            href={detail.selectionRoute}
            className="text-sm font-semibold text-zinc-700 underline-offset-4 hover:underline focus:outline-none focus:ring-2 focus:ring-zinc-300"
          >
            Retour à la sélection
          </Link>
          <BuilderComparisonToggle
            product={{
              category: detail.categorySlug,
              slug: detail.componentSlug,
              brand: detail.brand,
              model: detail.model,
            }}
          />
          <p className="mt-6 text-sm font-semibold uppercase text-zinc-500">
            {detail.categoryLabel}
          </p>
          <h1 className="mt-2 break-words text-4xl font-bold tracking-normal text-zinc-950 sm:text-5xl">
            {detail.brand} — {detail.model}
          </h1>
        </header>

        <section className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(280px,360px)]">
          <article className="min-w-0 rounded-md border border-zinc-200 bg-white p-5">
            <h2 className="text-2xl font-bold tracking-normal text-zinc-950">
              Identité
            </h2>
            <ComponentImage detail={detail} />
            <dl className="mt-5 grid gap-4 text-sm sm:grid-cols-2">
              <div className="min-w-0">
                <dt className="font-medium text-zinc-500">Marque</dt>
                <dd className="mt-1 break-words font-semibold text-zinc-950">
                  {detail.brand}
                </dd>
              </div>
              <div className="min-w-0">
                <dt className="font-medium text-zinc-500">Modèle</dt>
                <dd className="mt-1 break-words font-semibold text-zinc-950">
                  {detail.model}
                </dd>
              </div>
              <div className="min-w-0">
                <dt className="font-medium text-zinc-500">Catégorie</dt>
                <dd className="mt-1 break-words font-semibold text-zinc-950">
                  {detail.categoryLabel}
                </dd>
              </div>
            </dl>
          </article>

          <aside className="min-w-0 rounded-md border border-zinc-200 bg-zinc-50 p-5">
            <h2 className="text-2xl font-bold tracking-normal text-zinc-950">
              Données principales
            </h2>
            <dl className="mt-5 grid gap-4 text-sm">
              {detail.priceCents !== null ? (
                <div className="min-w-0">
                  <dt className="font-medium text-zinc-500">Prix</dt>
                  <dd className="mt-1 break-words font-semibold text-zinc-950">
                    {formatComponentPrice(detail.priceCents)}
                  </dd>
                </div>
              ) : null}
              {detail.formattedWeight !== null ? (
                <div className="min-w-0">
                  <dt className="font-medium text-zinc-500">Poids unitaire</dt>
                  <dd className="mt-1 break-words font-semibold text-zinc-950">
                    {detail.formattedWeight}
                  </dd>
                </div>
              ) : null}
              <div className="min-w-0">
                <dt className="font-medium text-zinc-500">Catégorie</dt>
                <dd className="mt-1 break-words font-semibold text-zinc-950">
                  {detail.categoryLabel}
                </dd>
              </div>
            </dl>
          </aside>
        </section>

        <section className="rounded-md border border-zinc-200 bg-white p-5">
          <h2 className="text-2xl font-bold tracking-normal text-zinc-950">
            Caractéristiques techniques
          </h2>
          <dl className="mt-5 grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
            {detail.specificationRows.map((row) => (
              <div key={row.key} className="min-w-0">
                <dt className="font-medium text-zinc-500">{row.label}</dt>
                <dd className="mt-1 break-words font-semibold text-zinc-950">
                  {row.value}
                </dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="rounded-md border border-zinc-200 bg-white p-5">
          <h2 className="text-2xl font-bold tracking-normal text-zinc-950">
            Meilleure offre publique
          </h2>
          <p className="mt-2 text-sm leading-6 text-zinc-600">
            Marché {activeMarket}. Le lien sortant est vérifié côté serveur.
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
