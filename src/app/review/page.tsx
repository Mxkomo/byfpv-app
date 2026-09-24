import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getReviewMarketCountryCode } from "@/lib/market/market-server";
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
import {
  ReviewBadge,
  ReviewEmptyState,
  ReviewPanel,
  ReviewProductMedia,
  ReviewStatusBadge,
} from "./review-ui-components";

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

export default async function ProviderProductReviewPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const filter = parseReviewStatusFilter(params.status);
  const feedbackMessage = getReviewFeedbackMessage(params.review);
  const activeMarket = await getReviewMarketCountryCode();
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
    <main className="px-4 py-8 sm:px-8 lg:py-10">
      <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-7">
        <header className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-end">
          <div className="max-w-4xl">
            <p className="text-sm font-bold uppercase tracking-[0.1em] text-[var(--byfpv-accent-text)]">
              Revue fournisseur
            </p>
            <h1 className="mt-3 text-3xl font-bold tracking-normal text-[var(--byfpv-text)] sm:text-4xl">
              Produits à revoir
            </h1>
            <p className="mt-3 max-w-3xl text-base leading-7 text-[var(--byfpv-muted)]">
              Examinez la classification, les sources structurées et les offres
              avant toute décision. Une approbation ne publie pas automatiquement
              le produit.
            </p>
          </div>
          <ReviewPanel as="aside" className="p-4 sm:p-5">
            <MarketSelector
              activeCountryCode={activeMarket}
              label="Marché examiné"
              returnTo="/review"
              description="Les offres et les prix affichés correspondent au marché sélectionné."
            />
          </ReviewPanel>
        </header>

        {feedbackMessage ? (
          <p
            className="rounded-xl border border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] p-4 text-sm font-semibold text-[var(--byfpv-text)]"
            role="status"
          >
            {feedbackMessage}
          </p>
        ) : null}

        <nav
          aria-label="Filtres de statut"
          className="flex max-w-full gap-2 overflow-x-auto rounded-xl bg-[var(--byfpv-surface)] p-1.5"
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
                className={`inline-flex min-h-10 shrink-0 items-center justify-center rounded-lg border px-4 py-2 text-sm font-semibold outline-none transition-colors focus:ring-2 focus:ring-[var(--byfpv-accent)] ${
                  isActive
                    ? "border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] text-[var(--byfpv-text)]"
                    : "border-transparent text-[var(--byfpv-muted)] hover:text-[var(--byfpv-text)]"
                }`}
              >
                {getReviewFilterLabel(candidate)}
              </Link>
            );
          })}
        </nav>

        <section aria-labelledby="review-queue-title" className="min-w-0">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
            <h2
              id="review-queue-title"
              className="text-2xl font-bold tracking-normal text-[var(--byfpv-text)]"
            >
              File de revue
            </h2>
            <p className="text-sm font-semibold text-[var(--byfpv-muted)]">
              {items.length} produit{items.length > 1 ? "s" : ""} affiché
              {items.length > 1 ? "s" : ""} · limite {REVIEW_QUEUE_LIMIT}
            </p>
          </div>

          {items.length === 0 ? (
            <div className="mt-5">
              <ReviewEmptyState>
                Aucun produit ne correspond à ce filtre.
              </ReviewEmptyState>
            </div>
          ) : (
            <div className="mt-5 grid gap-4 lg:grid-cols-2">
              {items.map((item) => (
                <ReviewPanel key={item.id} as="article" className="group">
                  <div className="grid min-w-0 gap-5 sm:grid-cols-[160px_minmax(0,1fr)]">
                    <ReviewProductMedia
                      imageUrl={item.primaryImageUrl}
                      title={item.title}
                      className="min-h-44 sm:min-h-52"
                    />
                    <div className="flex min-w-0 flex-col">
                      <div className="flex flex-wrap gap-2">
                        <ReviewStatusBadge status={item.reviewStatus} />
                        <ReviewBadge tone="accent">
                          {item.classificationCategory}
                        </ReviewBadge>
                        <ReviewBadge tone="neutral">{item.provider}</ReviewBadge>
                      </div>
                      <h3 className="mt-4 line-clamp-3 break-words text-xl font-bold leading-snug text-[var(--byfpv-text)]">
                        {item.title}
                      </h3>
                      <p className="mt-2 break-all text-xs text-[var(--byfpv-muted)]">
                        {item.externalProductId}
                      </p>

                      <dl className="mt-5 grid gap-x-4 gap-y-3 text-sm sm:grid-cols-2">
                        <div>
                          <dt className="text-xs font-semibold uppercase text-[var(--byfpv-muted)]">
                            Offre {item.marketOffer.marketLabel}
                          </dt>
                          <dd className="mt-1 text-lg font-bold text-[var(--byfpv-text)]">
                            {item.marketOffer.present
                              ? item.marketOffer.priceLabel
                              : "Aucune offre"}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-xs font-semibold uppercase text-[var(--byfpv-muted)]">
                            Confiance
                          </dt>
                          <dd className="mt-1 font-semibold text-[var(--byfpv-text)]">
                            {item.classificationConfidence} · {item.classificationScore}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-xs font-semibold uppercase text-[var(--byfpv-muted)]">
                            Source structurée
                          </dt>
                          <dd className="mt-1 font-semibold text-[var(--byfpv-text)]">
                            {item.structuredSourceLabel}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-xs font-semibold uppercase text-[var(--byfpv-muted)]">
                            Modifié
                          </dt>
                          <dd className="mt-1 font-semibold text-[var(--byfpv-text)]">
                            {item.updatedAtLabel}
                          </dd>
                        </div>
                      </dl>

                      <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
                        <Link
                          href={`/review/${item.id}`}
                          className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[var(--byfpv-accent)] px-4 py-2.5 text-sm font-bold text-[var(--byfpv-bg)] hover:brightness-110 focus:outline-none focus:ring-2 focus:ring-[var(--byfpv-accent)]"
                        >
                          Ouvrir la fiche
                        </Link>
                        {item.supplierUrl ? (
                          <a
                            href={item.supplierUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] px-4 py-2.5 text-sm font-bold text-[var(--byfpv-text)] hover:border-[var(--byfpv-accent)] focus:outline-none focus:ring-2 focus:ring-[var(--byfpv-accent)]"
                          >
                            Voir chez le fournisseur
                          </a>
                        ) : null}
                      </div>
                    </div>
                  </div>
                </ReviewPanel>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
