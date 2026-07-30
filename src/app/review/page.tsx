import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getActiveMarketCountryCode } from "@/lib/market/market-server";
import { getProviderProductReviewQueue } from "@/server/provider-product-review/provider-product-review";
import { getProviderProductReviewRuntime } from "@/server/provider-product-review/provider-product-review-runtime";
import { ProviderProductReviewUiAccessError } from "@/server/provider-product-review/provider-product-review-ui-access";
import { MarketSelector } from "../market-selector";
import {
  createReviewQueueItemViewModel,
  getRepositoryReviewStatusFilter,
  getReviewFeedbackMessage,
  getReviewFilterLabel,
  parseReviewStatusFilter,
  REVIEW_QUEUE_LIMIT,
  type ProviderProductReviewStatusFilter,
} from "./provider-product-review-ui";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Revue fournisseur | ByFPV",
};

const FILTERS: ProviderProductReviewStatusFilter[] = [
  "all",
  "pending",
  "approved",
  "rejected",
];

function getRuntimeOrNotFound() {
  try {
    return getProviderProductReviewRuntime();
  } catch (error) {
    if (error instanceof ProviderProductReviewUiAccessError) {
      notFound();
    }

    throw error;
  }
}

function StatusBadge({ status, label }: { status: string; label: string }) {
  const styles =
    status === "approved"
      ? "border-emerald-200 bg-emerald-50 text-emerald-900"
      : status === "rejected"
        ? "border-red-200 bg-red-50 text-red-900"
        : "border-amber-200 bg-amber-50 text-amber-900";

  return (
    <span
      className={`inline-flex w-fit rounded-md border px-2.5 py-1 text-xs font-semibold ${styles}`}
    >
      {label}
    </span>
  );
}

export default async function ProviderProductReviewPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const filter = parseReviewStatusFilter(params.status);
  const feedbackMessage = getReviewFeedbackMessage(params.review);
  const activeMarket = await getActiveMarketCountryCode();
  const runtime = getRuntimeOrNotFound();
  const queue = await getProviderProductReviewQueue({
    repository: runtime.repository,
    status: getRepositoryReviewStatusFilter(filter),
    limit: REVIEW_QUEUE_LIMIT,
    marketCountryCode: activeMarket,
  });
  const items = queue.map((item) =>
    createReviewQueueItemViewModel(item, activeMarket),
  );

  return (
    <main className="min-h-screen px-6 py-10 sm:px-10">
      <section className="mx-auto flex max-w-6xl flex-col gap-8">
        <header className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(280px,360px)]">
          <div className="max-w-3xl">
            <p className="text-sm font-semibold uppercase text-zinc-500">
              Revue fournisseur
            </p>
            <h1 className="mt-2 text-4xl font-bold tracking-normal text-zinc-950 sm:text-5xl">
              Produits à revoir
            </h1>
            <p className="mt-4 text-base leading-7 text-zinc-700">
              Interface locale interne. Les produits approuvés restent privés et
              ne sont pas publiés dans le catalogue.
            </p>
          </div>
          <aside className="rounded-md border border-zinc-200 bg-zinc-50 p-4">
            <MarketSelector
              activeCountryCode={activeMarket}
              label="Marché examiné"
              returnTo="/review"
              description="Le marché sélectionné prépare le contexte des futures offres localisées. Les prix actuels ne sont pas encore spécifiques au pays."
            />
          </aside>
        </header>

        {feedbackMessage ? (
          <p
            className="rounded-md border border-zinc-200 bg-zinc-50 p-4 text-sm font-semibold text-zinc-800"
            role="status"
          >
            {feedbackMessage}
          </p>
        ) : null}

        <nav
          aria-label="Filtres de statut"
          className="flex flex-col gap-2 sm:flex-row sm:flex-wrap"
        >
          {FILTERS.map((candidate) => {
            const href =
              candidate === "all" ? "/review" : `/review?status=${candidate}`;
            const isActive = candidate === filter;

            return (
              <Link
                key={candidate}
                href={href}
                aria-current={isActive ? "page" : undefined}
                className={`inline-flex min-h-10 items-center justify-center rounded-md border px-4 py-2 text-sm font-semibold outline-none focus:ring-2 focus:ring-zinc-300 ${
                  isActive
                    ? "border-zinc-950 bg-zinc-950 text-white"
                    : "border-zinc-300 bg-white text-zinc-800 hover:bg-zinc-100"
                }`}
              >
                {getReviewFilterLabel(candidate)}
              </Link>
            );
          })}
        </nav>

        <section aria-labelledby="review-queue-title" className="flex flex-col gap-4">
          <div className="flex flex-col gap-1">
            <h2
              id="review-queue-title"
              className="text-2xl font-bold tracking-normal text-zinc-950"
            >
              File de revue
            </h2>
            <p className="text-sm font-semibold text-zinc-600">
              {items.length} produit{items.length > 1 ? "s" : ""} affiché
              {items.length > 1 ? "s" : ""} sur une limite de {REVIEW_QUEUE_LIMIT}.
            </p>
          </div>

          {items.length === 0 ? (
            <p className="rounded-md border border-zinc-200 bg-white p-5 text-sm font-semibold text-zinc-700">
              Aucun produit ne correspond à ce filtre.
            </p>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {items.map((item) => (
                <article
                  key={item.id}
                  className="min-w-0 rounded-md border border-zinc-200 bg-white p-5 shadow-sm"
                >
                  <div className="flex flex-col gap-4 sm:flex-row">
                    <div className="h-28 w-full shrink-0 overflow-hidden rounded-md border border-zinc-200 bg-zinc-50 sm:w-32">
                      {item.primaryImageUrl ? (
                        <div
                          role="img"
                          aria-label={`Image du produit ${item.title}`}
                          className="h-full w-full bg-cover bg-center"
                          style={{
                            backgroundImage: `url(${item.primaryImageUrl})`,
                          }}
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center px-3 text-center text-xs font-semibold text-zinc-500">
                          Aucune image
                        </div>
                      )}
                    </div>
                    <div className="flex min-w-0 flex-1 flex-col gap-3">
                    <StatusBadge
                      status={item.reviewStatus}
                      label={item.reviewStatusLabel}
                    />
                    <h3 className="break-words text-xl font-bold tracking-normal text-zinc-950">
                      {item.title}
                    </h3>
                    <dl className="grid gap-3 text-sm sm:grid-cols-2">
                      <div className="min-w-0">
                        <dt className="font-medium text-zinc-500">
                          ID fournisseur
                        </dt>
                        <dd className="mt-1 break-words font-semibold text-zinc-950">
                          {item.externalProductId}
                        </dd>
                      </div>
                      <div className="min-w-0">
                        <dt className="font-medium text-zinc-500">
                          Classification
                        </dt>
                        <dd className="mt-1 break-words font-semibold text-zinc-950">
                          {item.classificationCategory}
                        </dd>
                      </div>
                      <div className="min-w-0">
                        <dt className="font-medium text-zinc-500">
                          Catégorie validée
                        </dt>
                        <dd className="mt-1 break-words font-semibold text-zinc-950">
                          {item.reviewedCategoryLabel}
                        </dd>
                      </div>
                      <div className="min-w-0">
                        <dt className="font-medium text-zinc-500">
                          Offre marché
                        </dt>
                        <dd className="mt-1 break-words font-semibold text-zinc-950">
                          {item.marketOffer.marketLabel}
                          <br />
                          {item.marketOffer.present
                            ? item.marketOffer.priceLabel
                            : "Aucune offre observée"}
                        </dd>
                      </div>
                      <div className="min-w-0">
                        <dt className="font-medium text-zinc-500">
                          Prix fournisseur global historique
                        </dt>
                        <dd className="mt-1 break-words font-semibold text-zinc-950">
                          {item.historicalPriceLabel}
                        </dd>
                      </div>
                      <div className="min-w-0">
                        <dt className="font-medium text-zinc-500">Confiance</dt>
                        <dd className="mt-1 break-words font-semibold text-zinc-950">
                          {item.classificationConfidence}
                        </dd>
                      </div>
                      <div className="min-w-0">
                        <dt className="font-medium text-zinc-500">Score</dt>
                        <dd className="mt-1 break-words font-semibold text-zinc-950">
                          {item.classificationScore}
                        </dd>
                      </div>
                      <div className="min-w-0">
                        <dt className="font-medium text-zinc-500">
                          Source structurée
                        </dt>
                        <dd className="mt-1 break-words font-semibold text-zinc-950">
                          {item.structuredSourceLabel}
                        </dd>
                      </div>
                      <div className="min-w-0">
                        <dt className="font-medium text-zinc-500">
                          Publication
                        </dt>
                        <dd className="mt-1 break-words font-semibold text-zinc-950">
                          {item.publicationLabel}
                        </dd>
                      </div>
                      <div className="min-w-0">
                        <dt className="font-medium text-zinc-500">
                          Dernière modification
                        </dt>
                        <dd className="mt-1 break-words font-semibold text-zinc-950">
                          {item.updatedAtLabel}
                        </dd>
                      </div>
                    </dl>
                    <p className="text-sm font-semibold text-zinc-700">
                      Disponibilité marché :{" "}
                      {item.marketOffer.availabilityLabel}
                    </p>
                    <p className="text-sm font-semibold text-zinc-700">
                      {item.hasSpecExtraction
                        ? `Specs ${item.specExtractorVersion} disponibles`
                        : "Aucune extraction spec-rules-v2 disponible"}
                    </p>
                    <Link
                      href={`/review/${item.id}`}
                      className="inline-flex min-h-10 w-fit items-center justify-center rounded-md border border-zinc-950 px-4 py-2 text-sm font-semibold text-zinc-950 outline-none hover:bg-zinc-950 hover:text-white focus:ring-2 focus:ring-zinc-300"
                    >
                      Voir le détail du produit
                    </Link>
                    {item.supplierUrl ? (
                      <a
                        href={item.supplierUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-fit text-sm font-semibold text-zinc-700 underline-offset-4 hover:underline focus:outline-none focus:ring-2 focus:ring-zinc-300"
                      >
                        Voir chez le fournisseur
                      </a>
                    ) : null}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </section>
    </main>
  );
}
