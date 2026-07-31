import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getActiveMarketCountryCode } from "@/lib/market/market-server";
import { isProviderProductPublicationUiEnabled } from "@/server/provider-product-publication/provider-product-publication-ui-access";
import { getProviderProductReviewProduct } from "@/server/provider-product-review/provider-product-review";
import { ProviderProductReviewError } from "@/server/provider-product-review/provider-product-review-errors";
import { getProviderProductReviewRuntime } from "@/server/provider-product-review/provider-product-review-runtime";
import { ProviderProductReviewUiAccessError } from "@/server/provider-product-review/provider-product-review-ui-access";
import type { ReviewStatus } from "@/server/provider-product-review/provider-product-review-types";
import { changeProviderProductReviewStatusAction } from "../actions";
import {
  createReviewProductViewModel,
  getReviewCategoryOptions,
  getReviewFeedbackMessage,
  getReviewStatusLabel,
} from "../provider-product-review-ui";
import {
  ProviderProductHistoricalExtractionWarning,
  ProviderProductVariantResolutionSummary,
} from "../provider-product-variant-resolution-summary";
import {
  resolveProviderProductPublicationAvailability,
} from "./publication/provider-product-component-publication-page-routing";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Détail de revue fournisseur | ByFPV",
};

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

function formatDate(value: Date) {
  return new Intl.DateTimeFormat("fr-FR", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(value);
}

function StatusBadge({ status }: { status: ReviewStatus }) {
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
      {getReviewStatusLabel(status)}
    </span>
  );
}

function ReviewActionButton({
  status,
  currentStatus,
  children,
}: {
  status: ReviewStatus;
  currentStatus: ReviewStatus;
  children: React.ReactNode;
}) {
  const isCurrent = status === currentStatus;
  const disabled = isCurrent && status !== "approved";

  return (
    <button
      type="submit"
      name="nextStatus"
      value={status}
      disabled={disabled}
      className="inline-flex min-h-10 items-center justify-center rounded-md border border-zinc-950 px-4 py-2 text-sm font-semibold text-zinc-950 outline-none hover:bg-zinc-950 hover:text-white focus:ring-2 focus:ring-zinc-300 disabled:cursor-not-allowed disabled:border-zinc-200 disabled:bg-zinc-100 disabled:text-zinc-500"
    >
      {disabled ? `${children} (statut actuel)` : children}
    </button>
  );
}

export default async function ProviderProductReviewDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ providerProductId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ providerProductId }, query] = await Promise.all([
    params,
    searchParams,
  ]);
  const activeMarket = await getActiveMarketCountryCode();
  const runtime = getRuntimeOrNotFound();
  const feedbackMessage = getReviewFeedbackMessage(query.review);
  const product = await getProviderProductReviewProduct({
    repository: runtime.repository,
    providerProductId,
    marketCountryCode: activeMarket,
  }).catch((error) => {
    if (
      error instanceof ProviderProductReviewError &&
      error.code === "not-found"
    ) {
      notFound();
    }

    throw error;
  });
  const viewModel = createReviewProductViewModel(product, activeMarket);
  const categoryOptions = getReviewCategoryOptions();
  const publicationEnabled =
    isProviderProductPublicationUiEnabled(process.env);
  const publicationAvailability =
    resolveProviderProductPublicationAvailability({
      reviewStatus: product.reviewStatus,
      reviewedCategory: product.reviewedCategory,
      structuredSource: product.structuredSpecSource,
    });
  const canPreparePublication =
    publicationEnabled && publicationAvailability.kind === "ready";
  const publicationStatusMessage = !publicationEnabled
    ? "Publication fournisseur désactivée."
    : product.publication?.status === "published"
      ? "Publication déjà active"
      : product.publication?.status === "withdrawn"
        ? "Publication retirée"
        : publicationAvailability.kind === "ready"
          ? null
          : publicationAvailability.message;

  return (
    <main className="min-h-screen px-6 py-10 sm:px-10">
      <section className="mx-auto flex max-w-6xl flex-col gap-8">
        <header className="max-w-3xl">
          <Link
            href="/review"
            className="text-sm font-semibold text-zinc-700 underline-offset-4 hover:underline focus:outline-none focus:ring-2 focus:ring-zinc-300"
          >
            Retour à la file de revue
          </Link>
          <p className="mt-6 text-sm font-semibold uppercase text-zinc-500">
            Produit fournisseur
          </p>
          <h1 className="mt-2 break-words text-4xl font-bold tracking-normal text-zinc-950 sm:text-5xl">
            {viewModel.title}
          </h1>
          <div className="mt-4">
            <StatusBadge status={product.reviewStatus} />
          </div>
          {canPreparePublication ? (
            <Link
              href={`/review/${providerProductId}/publication`}
              className="mt-4 inline-flex min-h-10 items-center justify-center rounded-md border border-zinc-950 bg-zinc-950 px-4 py-2 text-sm font-semibold text-white outline-none hover:bg-white hover:text-zinc-950 focus:ring-2 focus:ring-zinc-300"
            >
              Préparer la publication
            </Link>
          ) : publicationStatusMessage ? (
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <p
                role="status"
                className="text-sm font-semibold text-zinc-700"
              >
                {publicationStatusMessage}
              </p>
              {product.publication ? (
                <Link
                  href={`/review/${providerProductId}/publication`}
                  className="inline-flex min-h-10 items-center justify-center rounded-md border border-zinc-950 px-4 py-2 text-sm font-semibold text-zinc-950 outline-none hover:bg-zinc-950 hover:text-white focus:ring-2 focus:ring-zinc-300"
                >
                  Voir la publication
                </Link>
              ) : null}
            </div>
          ) : null}
        </header>

        {feedbackMessage ? (
          <p
            className="rounded-md border border-zinc-200 bg-zinc-50 p-4 text-sm font-semibold text-zinc-800"
            role="status"
          >
            {feedbackMessage}
          </p>
        ) : null}

        <section className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(280px,360px)]">
          <article className="min-w-0 rounded-md border border-zinc-200 bg-white p-5">
            <h2 className="text-2xl font-bold tracking-normal text-zinc-950">
              Identité
            </h2>
            <dl className="mt-5 grid gap-4 text-sm sm:grid-cols-2">
              <div className="min-w-0">
                <dt className="font-medium text-zinc-500">Provider</dt>
                <dd className="mt-1 break-words font-semibold text-zinc-950">
                  {viewModel.provider}
                </dd>
              </div>
              <div className="min-w-0">
                <dt className="font-medium text-zinc-500">External product id</dt>
                <dd className="mt-1 break-words font-semibold text-zinc-950">
                  {viewModel.externalProductId}
                </dd>
              </div>
              <div className="min-w-0">
                <dt className="font-medium text-zinc-500">Statut courant</dt>
                <dd className="mt-1 break-words font-semibold text-zinc-950">
                  {viewModel.reviewStatusLabel}
                </dd>
              </div>
              <div className="min-w-0">
                <dt className="font-medium text-zinc-500">Catégorie validée</dt>
                <dd className="mt-1 break-words font-semibold text-zinc-950">
                  {viewModel.reviewedCategoryLabel}
                </dd>
              </div>
              <div className="min-w-0">
                <dt className="font-medium text-zinc-500">
                  Prix fournisseur global historique
                </dt>
                <dd className="mt-1 break-words font-semibold text-zinc-950">
                  {viewModel.historicalPriceLabel}
                </dd>
              </div>
              <div className="min-w-0 sm:col-span-2">
                <dt className="font-medium text-zinc-500">Lien fournisseur</dt>
                <dd className="mt-1 break-words font-semibold text-zinc-950">
                  {viewModel.supplierUrl ? (
                    <a
                      href={viewModel.supplierUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-zinc-800 underline-offset-4 hover:underline focus:outline-none focus:ring-2 focus:ring-zinc-300"
                    >
                      Voir le produit chez le fournisseur
                    </a>
                  ) : (
                    "Non disponible"
                  )}
                </dd>
              </div>
            </dl>
            <ProviderProductVariantResolutionSummary
              visible={viewModel.hasMotorVariantResolution}
              statusLabel={viewModel.variantResolutionLabel}
              candidateLabels={viewModel.variantCandidateLabels}
            />
          </article>

          <aside className="min-w-0 rounded-md border border-zinc-200 bg-zinc-50 p-5">
            <h2 className="text-2xl font-bold tracking-normal text-zinc-950">
              Action de revue
            </h2>
            <form
              action={changeProviderProductReviewStatusAction}
              className="mt-5 flex flex-col gap-4"
            >
              <input
                type="hidden"
                name="providerProductId"
                value={product.id}
              />
              <label
                htmlFor="reviewed-category"
                className="text-sm font-semibold text-zinc-700"
              >
                Catégorie validée
              </label>
              <select
                id="reviewed-category"
                name="reviewedCategory"
                defaultValue={viewModel.categorySelectValue}
                className="min-h-10 w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-950 outline-none focus:ring-2 focus:ring-zinc-300"
              >
                <option value="">Sélectionner une catégorie</option>
                {categoryOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              <label
                htmlFor="review-note"
                className="text-sm font-semibold text-zinc-700"
              >
                Note optionnelle
              </label>
              <textarea
                id="review-note"
                name="note"
                rows={4}
                maxLength={2000}
                className="min-h-28 w-full rounded-md border border-zinc-300 px-3 py-2 text-sm text-zinc-950 outline-none focus:ring-2 focus:ring-zinc-300"
              />
              <div className="flex flex-col gap-2">
                <ReviewActionButton
                  status="approved"
                  currentStatus={product.reviewStatus}
                >
                  Approuver
                </ReviewActionButton>
                <ReviewActionButton
                  status="rejected"
                  currentStatus={product.reviewStatus}
                >
                  Rejeter
                </ReviewActionButton>
                <ReviewActionButton
                  status="pending"
                  currentStatus={product.reviewStatus}
                >
                  Remettre en attente
                </ReviewActionButton>
              </div>
            </form>
          </aside>
        </section>

        <section className="rounded-md border border-zinc-200 bg-white p-5">
          <h2 className="text-2xl font-bold tracking-normal text-zinc-950">
            Offre du marché
          </h2>
          {viewModel.marketOffer.present ? (
            <dl className="mt-5 grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
              <div className="min-w-0">
                <dt className="font-medium text-zinc-500">Marché</dt>
                <dd className="mt-1 break-words font-semibold text-zinc-950">
                  {viewModel.marketOffer.marketLabel}
                </dd>
              </div>
              <div className="min-w-0">
                <dt className="font-medium text-zinc-500">Prix observé</dt>
                <dd className="mt-1 break-words font-semibold text-zinc-950">
                  {viewModel.marketOffer.priceLabel}
                </dd>
              </div>
              <div className="min-w-0">
                <dt className="font-medium text-zinc-500">Disponibilité</dt>
                <dd className="mt-1 break-words font-semibold text-zinc-950">
                  {viewModel.marketOffer.availabilityLabel}
                </dd>
              </div>
              <div className="min-w-0">
                <dt className="font-medium text-zinc-500">
                  Dernière observation
                </dt>
                <dd className="mt-1 break-words font-semibold text-zinc-950">
                  {viewModel.marketOffer.observedAtLabel}
                </dd>
              </div>
              <div className="min-w-0 sm:col-span-2">
                <dt className="font-medium text-zinc-500">Lien marché</dt>
                <dd className="mt-1 break-words font-semibold text-zinc-950">
                  {viewModel.marketOffer.purchaseUrl ? (
                    <a
                      href={viewModel.marketOffer.purchaseUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-zinc-800 underline-offset-4 hover:underline focus:outline-none focus:ring-2 focus:ring-zinc-300"
                    >
                      Ouvrir le lien observé pour ce marché
                    </a>
                  ) : (
                    "Aucun lien observé pour ce marché"
                  )}
                </dd>
              </div>
            </dl>
          ) : (
            <p className="mt-5 rounded-md border border-zinc-200 bg-zinc-50 p-4 text-sm font-semibold text-zinc-700">
              {viewModel.marketOffer.absentLabel}
            </p>
          )}
        </section>

        <section className="rounded-md border border-zinc-200 bg-white p-5">
          <h2 className="text-2xl font-bold tracking-normal text-zinc-950">
            Photos du produit
          </h2>
          {viewModel.imageUrls.length > 0 ? (
            <div className="mt-5 grid gap-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
              <div
                role="img"
                aria-label={`Image principale du produit ${viewModel.title}`}
                className="min-h-72 rounded-md border border-zinc-200 bg-zinc-50 bg-contain bg-center bg-no-repeat"
                style={{ backgroundImage: `url(${viewModel.imageUrls[0]})` }}
              />
              <div className="grid grid-cols-2 gap-3">
                {viewModel.imageUrls.slice(1).map((imageUrl, index) => (
                  <div
                    key={imageUrl}
                    role="img"
                    aria-label={`Image ${index + 2} du produit ${viewModel.title}`}
                    className="min-h-32 rounded-md border border-zinc-200 bg-zinc-50 bg-cover bg-center"
                    style={{ backgroundImage: `url(${imageUrl})` }}
                  />
                ))}
              </div>
            </div>
          ) : (
            <p className="mt-5 rounded-md border border-zinc-200 bg-zinc-50 p-4 text-sm font-semibold text-zinc-700">
              Aucune image disponible.
            </p>
          )}
        </section>

        <section className="grid gap-5 lg:grid-cols-2">
          <article className="min-w-0 rounded-md border border-zinc-200 bg-white p-5">
            <h2 className="text-2xl font-bold tracking-normal text-zinc-950">
              Classification
            </h2>
            <dl className="mt-5 grid gap-4 text-sm sm:grid-cols-2">
              <div className="min-w-0">
                <dt className="font-medium text-zinc-500">Catégorie</dt>
                <dd className="mt-1 break-words font-semibold text-zinc-950">
                  {viewModel.classificationCategory}
                </dd>
              </div>
              <div className="min-w-0">
                <dt className="font-medium text-zinc-500">Confiance</dt>
                <dd className="mt-1 break-words font-semibold text-zinc-950">
                  {viewModel.classificationConfidence}
                </dd>
              </div>
              <div className="min-w-0">
                <dt className="font-medium text-zinc-500">Score</dt>
                <dd className="mt-1 break-words font-semibold text-zinc-950">
                  {viewModel.classificationScore}
                </dd>
              </div>
              <div className="min-w-0">
                <dt className="font-medium text-zinc-500">Version</dt>
                <dd className="mt-1 break-words font-semibold text-zinc-950">
                  {viewModel.classificationVersion}
                </dd>
              </div>
            </dl>
          </article>

          <article className="min-w-0 rounded-md border border-zinc-200 bg-white p-5">
            <h2 className="text-2xl font-bold tracking-normal text-zinc-950">
              Specs extraites
            </h2>
            {viewModel.specExtraction ? (
              <div className="mt-5 flex flex-col gap-4">
                <ProviderProductHistoricalExtractionWarning
                  visible={viewModel.isMotorExtractionHistoricalOnly}
                />
                <dl className="grid gap-4 text-sm sm:grid-cols-2">
                  <div className="min-w-0">
                    <dt className="font-medium text-zinc-500">Catégorie</dt>
                    <dd className="mt-1 break-words font-semibold text-zinc-950">
                      {viewModel.specExtraction.category}
                    </dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="font-medium text-zinc-500">Version</dt>
                    <dd className="mt-1 break-words font-semibold text-zinc-950">
                      {viewModel.specExtraction.extractorVersion}
                    </dd>
                  </div>
                  <div className="min-w-0 sm:col-span-2">
                    <dt className="font-medium text-zinc-500">Extraite le</dt>
                    <dd className="mt-1 break-words font-semibold text-zinc-950">
                      {formatDate(viewModel.specExtraction.extractedAt)}
                    </dd>
                  </div>
                </dl>
                {viewModel.specExtraction.rows.length > 0 ? (
                  <dl className="grid gap-4 text-sm">
                    {viewModel.specExtraction.rows.map((row) => (
                      <div
                        key={row.key}
                        className="rounded-md border border-zinc-100 bg-zinc-50 p-3"
                      >
                        <dt className="font-medium text-zinc-500">{row.key}</dt>
                        <dd className="mt-1 break-words font-semibold text-zinc-950">
                          {row.value}
                        </dd>
                        {row.confidence || row.evidence ? (
                          <dd className="mt-1 text-xs font-semibold text-zinc-600">
                            {row.confidence
                              ? `Confiance : ${row.confidence}`
                              : null}
                            {row.confidence && row.evidence ? " · " : null}
                            {row.evidence ? `Evidence : ${row.evidence}` : null}
                          </dd>
                        ) : null}
                      </div>
                    ))}
                  </dl>
                ) : (
                  <p className="text-sm font-semibold text-zinc-700">
                    Aucune valeur de specs exploitable.
                  </p>
                )}
              </div>
            ) : (
              <p className="mt-5 text-sm font-semibold text-zinc-700">
                Aucune extraction spec-rules-v2 disponible.
              </p>
            )}
          </article>
        </section>

        <section className="rounded-md border border-zinc-200 bg-white p-5">
          <h2 className="text-2xl font-bold tracking-normal text-zinc-950">
            Historique de revue
          </h2>
          {viewModel.history.length === 0 ? (
            <p className="mt-5 text-sm font-semibold text-zinc-700">
              Aucune décision de revue enregistrée.
            </p>
          ) : (
            <ol className="mt-5 flex flex-col gap-4">
              {viewModel.history.map((event) => (
                <li
                  key={event.id}
                  className="rounded-md border border-zinc-100 bg-zinc-50 p-4"
                >
                  <p className="text-sm font-bold text-zinc-950">
                    {event.transition}
                  </p>
                  <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
                    <div className="min-w-0">
                      <dt className="font-medium text-zinc-500">Note</dt>
                      <dd className="mt-1 break-words font-semibold text-zinc-950">
                        {event.note ?? "Non disponible"}
                      </dd>
                    </div>
                    <div className="min-w-0">
                      <dt className="font-medium text-zinc-500">
                        Classification
                      </dt>
                      <dd className="mt-1 break-words font-semibold text-zinc-950">
                        {event.classificationCategory}
                      </dd>
                    </div>
                    <div className="min-w-0">
                      <dt className="font-medium text-zinc-500">
                        Catégorie validée précédente
                      </dt>
                      <dd className="mt-1 break-words font-semibold text-zinc-950">
                        {event.previousReviewedCategory}
                      </dd>
                    </div>
                    <div className="min-w-0">
                      <dt className="font-medium text-zinc-500">
                        Catégorie validée suivante
                      </dt>
                      <dd className="mt-1 break-words font-semibold text-zinc-950">
                        {event.nextReviewedCategory}
                      </dd>
                    </div>
                    <div className="min-w-0">
                      <dt className="font-medium text-zinc-500">
                        Version classification
                      </dt>
                      <dd className="mt-1 break-words font-semibold text-zinc-950">
                        {event.classificationVersion}
                      </dd>
                    </div>
                    <div className="min-w-0">
                      <dt className="font-medium text-zinc-500">
                        Version specs
                      </dt>
                      <dd className="mt-1 break-words font-semibold text-zinc-950">
                        {event.specExtractorVersion}
                      </dd>
                    </div>
                    <div className="min-w-0 sm:col-span-2">
                      <dt className="font-medium text-zinc-500">Date</dt>
                      <dd className="mt-1 break-words font-semibold text-zinc-950">
                        {formatDate(event.createdAt)}
                      </dd>
                    </div>
                  </dl>
                </li>
              ))}
            </ol>
          )}
        </section>
      </section>
    </main>
  );
}
