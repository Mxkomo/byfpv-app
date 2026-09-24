import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getReviewMarketCountryCode } from "@/lib/market/market-server";
import { isProviderProductPublicationUiEnabled } from "@/server/provider-product-publication/provider-product-publication-ui-access";
import { getProviderProductReviewProduct } from "@/server/provider-product-review/provider-product-review";
import { ProviderProductReviewError } from "@/server/provider-product-review/provider-product-review-errors";
import { getProviderProductReviewRuntime } from "@/server/provider-product-review/provider-product-review-runtime";
import { saveProviderProductMotorStructuredSpecSourceAction } from "@/server/provider-product-review/provider-product-motor-structured-spec-source-action";
import { saveProviderProductFrameStructuredSpecSourceAction } from "@/server/provider-product-review/provider-product-frame-structured-spec-source-action";
import { saveProviderProductFcEscStackStructuredSpecSourceAction } from "@/server/provider-product-review/provider-product-fc-esc-stack-structured-spec-source-action";
import { saveProviderProductBatteryStructuredSpecSourceAction } from "@/server/provider-product-review/provider-product-battery-structured-spec-source-action";
import { saveProviderProductFpvCameraStructuredSpecSourceAction } from "@/server/provider-product-review/provider-product-fpv-camera-structured-spec-source-action";
import { saveProviderProductVideoTransmitterStructuredSpecSourceAction } from "@/server/provider-product-review/provider-product-video-transmitter-structured-spec-source-action";
import { saveProviderProductVideoAntennaStructuredSpecSourceAction } from "@/server/provider-product-review/provider-product-video-antenna-structured-spec-source-action";
import { saveProviderProductDigitalVtxSystemStructuredSpecSourceAction } from "@/server/provider-product-review/provider-product-digital-vtx-system-structured-spec-source-action";
import { saveProviderProductRadioReceiverStructuredSpecSourceAction } from "@/server/provider-product-review/provider-product-radio-receiver-structured-spec-source-action";
import { saveProviderProductGpsModuleStructuredSpecSourceAction } from "@/server/provider-product-review/provider-product-gps-module-structured-spec-source-action";
import { saveProviderProductBuzzerStructuredSpecSourceAction } from "@/server/provider-product-review/provider-product-buzzer-structured-spec-source-action";
import { saveProviderProductPropellerStructuredSpecSourceAction } from "@/server/provider-product-review/provider-product-propeller-structured-spec-source-action";
import { saveProviderProductEscStructuredSpecSourceAction } from "@/server/provider-product-review/provider-product-esc-structured-spec-source-action";
import { saveProviderProductFlightControllerStructuredSpecSourceAction } from "@/server/provider-product-review/provider-product-flight-controller-structured-spec-source-action";
import { buildFieldDefinitions } from "@/server/generic-component-publication/generic-component-publication-config";
import { VIDEO_TRANSMITTER_PUBLICATION_CONFIG } from "@/server/generic-component-publication-configs/video-transmitter-config";
import { VIDEO_ANTENNA_PUBLICATION_CONFIG } from "@/server/generic-component-publication-configs/video-antenna-config";
import { DIGITAL_VTX_SYSTEM_PUBLICATION_CONFIG } from "@/server/generic-component-publication-configs/digital-vtx-system-config";
import { RADIO_RECEIVER_PUBLICATION_CONFIG } from "@/server/generic-component-publication-configs/radio-receiver-config";
import { GPS_MODULE_PUBLICATION_CONFIG } from "@/server/generic-component-publication-configs/gps-module-config";
import { BUZZER_PUBLICATION_CONFIG } from "@/server/generic-component-publication-configs/buzzer-config";
import {
  analyzeFrameReviewVariants,
  frameReviewDraftFromExtraction,
  getFrameReviewApprovalBlockers,
  parseFrameAutomaticExtraction,
} from "../../../server/provider-product-review/provider-product-frame-review-preparation";
import { fcEscStackReviewDraftFromExtraction } from "../../../server/provider-product-review/provider-product-fc-esc-stack-review-preparation";
import { ProviderProductReviewUiAccessError } from "@/server/provider-product-review/provider-product-review-ui-access";
import { evaluateMotorStructuredSourcePublicationReadiness } from "@/server/provider-publication-readiness/motor-structured-source-readiness";
import { extractProductSpecs } from "@/server/product-spec-extraction/product-spec-extractor";
import { motorStructuredSpecSourceDraftFromExtraction } from "@/server/provider-product-structured-spec-source/provider-product-structured-spec-source";
import type { ReviewStatus } from "@/server/provider-product-review/provider-product-review-types";
import {
  cancelProviderProductVariantResolutionAction,
  changeProviderProductReviewStatusAction,
  resolveProviderProductVariantAction,
} from "../actions";
import {
  createReviewProductViewModel,
  getReviewCategoryOptions,
  getReviewFeedbackMessage,
} from "../provider-product-review-ui";
import {
  ProviderProductHistoricalExtractionWarning,
  ProviderProductVariantResolutionSummary,
} from "../provider-product-variant-resolution-summary";
import { ProviderProductMotorPublicationReadiness } from "../provider-product-motor-publication-readiness";
import {
  ReviewBadge,
  ReviewEmptyState,
  ReviewMetric,
  ReviewPanel,
  ReviewProductMedia,
  ReviewSectionHeading,
  ReviewStatusBadge,
} from "../review-ui-components";
import { resolveProviderProductPublicationAvailability } from "./publication/provider-product-component-publication-page-routing";
import { ProviderProductMotorStructuredSpecSourceForm } from "./publication/provider-product-motor-structured-spec-source-form";
import { ProviderProductFrameStructuredSpecSourceForm } from "./publication/provider-product-frame-structured-spec-source-form";
import { ProviderProductFcEscStackStructuredSpecSourceForm } from "./publication/provider-product-fc-esc-stack-structured-spec-source-form";
import { ProviderProductBatteryStructuredSpecSourceForm } from "./publication/provider-product-battery-structured-spec-source-form";
import { ProviderProductFpvCameraStructuredSpecSourceForm } from "./publication/provider-product-fpv-camera-structured-spec-source-form";
import { ProviderProductPropellerStructuredSpecSourceForm } from "./publication/provider-product-propeller-structured-spec-source-form";
import { ProviderProductEscStructuredSpecSourceForm } from "./publication/provider-product-esc-structured-spec-source-form";
import { ProviderProductFlightControllerStructuredSpecSourceForm } from "./publication/provider-product-flight-controller-structured-spec-source-form";
import { GenericStructuredSpecSourceForm } from "./publication/generic-structured-spec-source-form";
import { FrameCommercialConfigurationResolutionForm } from "./frame-commercial-configuration-resolution-form";
import { saveFrameCommercialConfigurationResolutionAction } from "@/server/provider-product-review/provider-product-frame-commercial-configuration-resolution-action";
import {
  evaluateFrameCommercialConfigurationResolutionFreshness,
  unresolvedFrameVariantAmbiguities,
} from "../../../server/frame-commercial-configuration-resolution/frame-commercial-configuration-resolution";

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

function ReviewActionButton({
  status,
  currentStatus,
  blocked = false,
  children,
}: {
  status: ReviewStatus;
  currentStatus: ReviewStatus;
  blocked?: boolean;
  children: React.ReactNode;
}) {
  const isCurrent = status === currentStatus;
  const disabled = blocked || (isCurrent && status !== "approved");
  const styles =
    status === "approved"
      ? "border-[var(--byfpv-success)] bg-[var(--byfpv-success)] text-[var(--byfpv-bg)] hover:brightness-110"
      : status === "rejected"
        ? "border-[var(--byfpv-danger)] bg-transparent text-[var(--byfpv-danger)] hover:bg-[color:var(--byfpv-danger)]/10"
        : "border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] text-[var(--byfpv-text)] hover:border-[var(--byfpv-muted)]";

  return (
    <button
      type="submit"
      name="nextStatus"
      value={status}
      disabled={disabled}
      className={`inline-flex min-h-11 w-full items-center justify-center rounded-xl border px-4 py-2.5 text-sm font-bold outline-none transition-colors focus:ring-2 focus:ring-[var(--byfpv-accent)] disabled:cursor-not-allowed disabled:border-[var(--byfpv-border)] disabled:bg-[var(--byfpv-surface-raised)] disabled:text-[var(--byfpv-muted)] disabled:opacity-70 ${styles}`}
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
  const activeMarket = await getReviewMarketCountryCode();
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
  const motorStructuredSource =
    product.classification.category === "motor"
      ? await runtime.structuredSpecSourceRepository.getSource(
          providerProductId,
          "motor",
        )
      : null;
  const motorPublicationReadiness = motorStructuredSource
    ? evaluateMotorStructuredSourcePublicationReadiness({
        specifications: motorStructuredSource.specs,
        automaticSuggestions: motorStructuredSpecSourceDraftFromExtraction(
          extractProductSpecs({
            category: "motor",
            title: product.title,
          }).specs,
        ),
        variantResolutionStatus: product.variantResolution?.status ?? null,
        resolvedCandidate:
          product.variantResolution?.resolvedCandidate ?? null,
        reviewStatus: product.reviewStatus,
        reviewedCategory: product.reviewedCategory,
      })
    : null;
  const frameStructuredSource =
    product.classification.category === "frame"
      ? await runtime.structuredSpecSourceRepository.getSource(
          providerProductId,
          "frame",
        )
      : null;
  const automaticFrameExtraction =
    product.automaticSpecExtraction?.category === "frame"
      ? parseFrameAutomaticExtraction(product.automaticSpecExtraction.specs)
      : null;
  const frameVariantAnalysis =
    product.classification.category === "frame"
      ? analyzeFrameReviewVariants({
          title: product.title,
          classification: product.classification,
        })
      : null;
  const frameCommercialConfigurationResolution = frameVariantAnalysis
    ? await runtime.frameCommercialConfigurationResolutionRepository.getCurrentResolution(
        providerProductId,
      )
    : null;
  const frameCommercialConfigurationResolutionFreshness = frameVariantAnalysis
    ? evaluateFrameCommercialConfigurationResolutionFreshness({
        providerProductId,
        sourceSnapshotId: product.sourceSnapshotId ?? null,
        analysis: frameVariantAnalysis,
        resolution: frameCommercialConfigurationResolution,
      })
    : null;
  const unresolvedFrameAmbiguities = frameVariantAnalysis
    ? unresolvedFrameVariantAmbiguities({
        analysis: frameVariantAnalysis,
        resolutionFresh:
          frameCommercialConfigurationResolutionFreshness?.fresh ?? false,
      })
    : [];
  const frameReviewApprovalBlockers = frameVariantAnalysis
      ? getFrameReviewApprovalBlockers({
        providerProductId,
        classificationCategory: product.classification.category,
        productSourceSnapshotId: product.sourceSnapshotId ?? null,
        structuredSource: frameStructuredSource,
        canonicalExtraction: product.specExtraction,
        publicationExists: product.publication?.status === "published",
        variantAnalysis: frameVariantAnalysis,
        commercialResolution: frameCommercialConfigurationResolution,
      })
    : [];
  const fcEscStackStructuredSource =
    product.classification.category === "fc-esc-stack"
      ? await runtime.structuredSpecSourceRepository.getSource(
          providerProductId,
          "fc-esc-stack",
        )
      : null;
  const batteryStructuredSource =
    product.classification.category === "battery"
      ? await runtime.structuredSpecSourceRepository.getSource(
          providerProductId,
          "battery",
        )
      : null;
  const fpvCameraStructuredSource =
    product.classification.category === "fpv-camera"
      ? await runtime.structuredSpecSourceRepository.getSource(
          providerProductId,
          "fpv-camera",
        )
      : null;
  const videoTransmitterStructuredSource =
    product.classification.category === "video-transmitter"
      ? await runtime.structuredSpecSourceRepository.getSource(
          providerProductId,
          "video-transmitter",
        )
      : null;
  const videoAntennaStructuredSource =
    product.classification.category === "video-antenna"
      ? await runtime.structuredSpecSourceRepository.getSource(
          providerProductId,
          "video-antenna",
        )
      : null;
  const digitalVtxSystemStructuredSource =
    product.classification.category === "digital-vtx-system"
      ? await runtime.structuredSpecSourceRepository.getSource(
          providerProductId,
          "digital-vtx-system",
        )
      : null;
  const radioReceiverStructuredSource =
    product.classification.category === "radio-receiver"
      ? await runtime.structuredSpecSourceRepository.getSource(
          providerProductId,
          "radio-receiver",
        )
      : null;
  const gpsModuleStructuredSource =
    product.classification.category === "gps-module"
      ? await runtime.structuredSpecSourceRepository.getSource(
          providerProductId,
          "gps-module",
        )
      : null;
  const buzzerStructuredSource =
    product.classification.category === "buzzer"
      ? await runtime.structuredSpecSourceRepository.getSource(
          providerProductId,
          "buzzer",
        )
      : null;
  const escStructuredSource =
    product.classification.category === "esc"
      ? await runtime.structuredSpecSourceRepository.getSource(
          providerProductId,
          "esc",
        )
      : null;
  const flightControllerStructuredSource =
    product.classification.category === "flight-controller"
      ? await runtime.structuredSpecSourceRepository.getSource(
          providerProductId,
          "flight-controller",
        )
      : null;
  const propellerStructuredSource =
    product.classification.category === "propeller"
      ? await runtime.structuredSpecSourceRepository.getSource(
          providerProductId,
          "propeller",
        )
      : null;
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
    publicationEnabled &&
    publicationAvailability.kind === "ready" &&
    (product.classification.category !== "motor" ||
      motorPublicationReadiness?.status ===
        "ready-for-publication-preparation");
  const publicationStatusMessage = !publicationEnabled
    ? "Publication fournisseur désactivée."
    : product.publication?.status === "published"
      ? "Publication déjà active"
      : product.publication?.status === "withdrawn"
        ? "Publication retirée"
        : publicationAvailability.kind === "ready"
          ? motorPublicationReadiness?.status === "blocked"
            ? "La préparation technique Motor est incomplète."
            : null
          : publicationAvailability.message;
  const currentPrice = viewModel.marketOffer.present
    ? viewModel.marketOffer.priceLabel
    : viewModel.priceLabel;
  const supplierLinkLabel =
    viewModel.provider === "aliexpress"
      ? "Voir sur AliExpress"
      : "Voir chez le fournisseur";

  return (
    <main className="px-4 py-8 sm:px-8 lg:py-10">
      <div className="mx-auto flex w-full max-w-[1400px] flex-col gap-7">
        <header>
          <Link
            href="/review"
            className="inline-flex min-h-10 items-center text-sm font-semibold text-[var(--byfpv-muted)] underline-offset-4 hover:text-[var(--byfpv-text)] hover:underline focus:outline-none focus:ring-2 focus:ring-[var(--byfpv-accent)]"
          >
            ← Retour à la file de revue
          </Link>
          <div className="mt-5 flex flex-wrap gap-2">
            <ReviewBadge tone="neutral">Produit fournisseur</ReviewBadge>
            <ReviewStatusBadge status={product.reviewStatus} />
            <ReviewBadge tone="accent">
              {viewModel.classificationCategory}
            </ReviewBadge>
            <ReviewBadge tone="neutral">{viewModel.provider}</ReviewBadge>
            {viewModel.variantResolutionLabel === "Ambiguë" ? (
              <ReviewBadge tone="warning">Ambiguë</ReviewBadge>
            ) : null}
          </div>
          <div className="mt-4 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="min-w-0 max-w-5xl">
              <h1 className="break-words text-3xl font-bold leading-tight tracking-normal text-[var(--byfpv-text)] sm:text-4xl">
                {viewModel.title}
              </h1>
              <p className="mt-3 text-sm text-[var(--byfpv-muted)] sm:text-base">
                {viewModel.provider} · {viewModel.externalProductId}
              </p>
            </div>
            <div className="shrink-0 lg:text-right">
              <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[var(--byfpv-muted)]">
                {viewModel.marketOffer.scope === "listing"
                  ? "Prix de l’annonce"
                  : "Prix actuel"}
              </p>
              <p className="mt-1 text-3xl font-bold text-[var(--byfpv-text)]">
                {currentPrice}
              </p>
            </div>
          </div>
        </header>

        {feedbackMessage ? (
          <p
            className="rounded-xl border border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] p-4 text-sm font-semibold text-[var(--byfpv-text)]"
            role="status"
          >
            {feedbackMessage}
          </p>
        ) : null}

        <div className="grid min-w-0 gap-6 lg:grid-cols-[minmax(0,7fr)_minmax(300px,3fr)] lg:items-start">
          <div className="contents lg:flex lg:min-w-0 lg:flex-col lg:gap-6">
            <ReviewPanel className="order-1">
              <ReviewSectionHeading
                title="Résumé produit"
                description="Identité fournisseur, média et état technique courant."
              />
              <div className="mt-5 grid min-w-0 gap-5 md:grid-cols-[minmax(240px,0.8fr)_minmax(0,1.2fr)]">
                <ReviewProductMedia
                  imageUrl={viewModel.primaryImageUrl}
                  title={viewModel.title}
                />
                <div className="min-w-0">
                  <dl className="grid gap-3 sm:grid-cols-2">
                    <ReviewMetric label="Provider" value={viewModel.provider} />
                    <ReviewMetric
                      label="External product id"
                      value={viewModel.externalProductId}
                    />
                    <ReviewMetric
                      label="Classification"
                      value={viewModel.classificationCategory}
                    />
                    <ReviewMetric
                      label="Catégorie validée"
                      value={viewModel.reviewedCategoryLabel}
                    />
                    <ReviewMetric
                      label="Marché"
                      value={viewModel.marketOffer.marketLabel}
                    />
                    <ReviewMetric
                      label="Prix"
                      value={currentPrice}
                      emphasized
                    />
                  </dl>
                  <ProviderProductVariantResolutionSummary
                    visible={viewModel.hasMotorVariantResolution}
                    statusLabel={viewModel.variantResolutionLabel}
                    candidates={viewModel.variantCandidates}
                    providerProductId={providerProductId}
                    candidateSelectionEnabled={
                      viewModel.variantCandidateSelectionEnabled
                    }
                    resolveAction={resolveProviderProductVariantAction}
                    cancelAction={cancelProviderProductVariantResolutionAction}
                  />
                </div>
              </div>
              {viewModel.imageUrls.length > 1 ? (
                <div
                  aria-label="Photos supplémentaires"
                  className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4"
                >
                  {viewModel.imageUrls.slice(1).map((imageUrl, index) => (
                    <div
                      key={imageUrl}
                      role="img"
                      aria-label={`Image ${index + 2} du produit ${viewModel.title}`}
                      className="min-h-32 rounded-xl border border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] bg-contain bg-center bg-no-repeat"
                      style={{ backgroundImage: `url(${imageUrl})` }}
                    />
                  ))}
                </div>
              ) : null}
            </ReviewPanel>

            <div className="order-3 grid min-w-0 gap-6 lg:grid-cols-2">
              <ReviewPanel>
                <ReviewSectionHeading title="Classification" />
                <dl className="mt-5 grid gap-3 sm:grid-cols-3 lg:grid-cols-2">
                  <ReviewMetric
                    label="Catégorie"
                    value={viewModel.classificationCategory}
                  />
                  <ReviewMetric
                    label="Confiance"
                    value={viewModel.classificationConfidence}
                  />
                  <ReviewMetric
                    label="Score"
                    value={viewModel.classificationScore}
                  />
                  <ReviewMetric
                    label="Version"
                    value={viewModel.classificationVersion}
                  />
                </dl>
              </ReviewPanel>

              <ReviewPanel>
                <ReviewSectionHeading title="Offre du marché" />
                {viewModel.marketOffer.present ? (
                  <div className="mt-5">
                    <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[var(--byfpv-muted)]">
                      {viewModel.marketOffer.marketLabel} · {viewModel.marketOffer.scopeLabel}
                    </p>
                    <p className="mt-2 text-3xl font-bold text-[var(--byfpv-text)]">
                      {viewModel.marketOffer.priceLabel}
                    </p>
                    <dl className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-1 2xl:grid-cols-2">
                      <ReviewMetric
                        label="Disponibilité"
                        value={viewModel.marketOffer.availabilityLabel}
                      />
                      <ReviewMetric
                        label="Dernière observation"
                        value={viewModel.marketOffer.observedAtLabel}
                      />
                    </dl>
                    {viewModel.marketOffer.purchaseUrl ? (
                      <a
                        href={viewModel.marketOffer.purchaseUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-4 inline-flex min-h-11 w-full items-center justify-center rounded-xl border border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] px-4 py-2.5 text-sm font-bold text-[var(--byfpv-text)] hover:border-[var(--byfpv-accent)] hover:text-[var(--byfpv-accent-text)] focus:outline-none focus:ring-2 focus:ring-[var(--byfpv-accent)]"
                      >
                        {supplierLinkLabel}
                      </a>
                    ) : (
                      <p className="mt-4 text-sm text-[var(--byfpv-muted)]">
                        Aucun lien observé pour ce marché
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="mt-5">
                    <ReviewEmptyState>
                      {viewModel.marketOffer.absentLabel}
                    </ReviewEmptyState>
                  </div>
                )}
              </ReviewPanel>
            </div>

            <ReviewPanel className="order-3">
              <ReviewSectionHeading
                title="Préparation technique"
                description="La complétude technique, la résolution de variante et l’approbation Review restent trois contrôles distincts."
              />
              {motorPublicationReadiness && motorStructuredSource ? (
                <div className="mt-5 flex flex-col gap-5">
                  <ProviderProductMotorPublicationReadiness
                    readiness={motorPublicationReadiness}
                    revision={motorStructuredSource.revision}
                  />

                  <ProviderProductMotorStructuredSpecSourceForm
                    action={saveProviderProductMotorStructuredSpecSourceAction}
                    providerProductId={providerProductId}
                    initialDraft={motorStructuredSource.specs}
                  />
                </div>
              ) : product.classification.category === "frame" &&
                automaticFrameExtraction &&
                frameVariantAnalysis &&
                product.sourceSnapshotId &&
                product.automaticSpecExtraction ? (
                <div className="mt-5 flex flex-col gap-5">
                  {frameVariantAnalysis.detectedCommercialConfigurations
                    .length > 1 ? (
                    <FrameCommercialConfigurationResolutionForm
                      action={saveFrameCommercialConfigurationResolutionAction}
                      providerProductId={providerProductId}
                      sourceSnapshotId={product.sourceSnapshotId}
                      detectedConfigurations={
                        frameVariantAnalysis.detectedCommercialConfigurations
                      }
                      currentResolution={
                        frameCommercialConfigurationResolution
                          ? {
                              selectedConfiguration:
                                frameCommercialConfigurationResolution.selectedConfiguration,
                              revision:
                                frameCommercialConfigurationResolution.revision,
                              sourceSnapshotId:
                                frameCommercialConfigurationResolution.sourceSnapshotId,
                            }
                          : null
                      }
                      resolutionFresh={
                        frameCommercialConfigurationResolutionFreshness?.fresh ??
                        false
                      }
                    />
                  ) : null}
                  <div
                    role={
                      unresolvedFrameAmbiguities.length > 0
                        ? "alert"
                        : undefined
                    }
                    className="rounded-xl border border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] p-4 text-sm text-[var(--byfpv-text)]"
                  >
                    {unresolvedFrameAmbiguities.length > 0
                      ? frameVariantAnalysis.detectedCommercialConfigurations
                          .length > 1
                        ? `Publication bloquée : l’annonce contient plusieurs configurations commerciales de châssis (${frameVariantAnalysis.detectedCommercialConfigurations
                            .map((configuration) =>
                              configuration === "dc" ? "DC" : "Wide X",
                            )
                            .join(", ")}).`
                        : "Publication bloquée : plusieurs variantes techniques sont détectées."
                      : "Aucune ambiguïté technique explicite n’est détectée dans les données fournisseur disponibles."}
                  </div>
                  <ProviderProductFrameStructuredSpecSourceForm
                    action={saveProviderProductFrameStructuredSpecSourceAction}
                    providerProductId={providerProductId}
                    initialDraft={
                      frameStructuredSource?.specs ??
                      frameReviewDraftFromExtraction(automaticFrameExtraction)
                    }
                    automaticExtraction={automaticFrameExtraction}
                    sourceSnapshotId={product.sourceSnapshotId}
                    automaticExtractionId={product.automaticSpecExtraction.id}
                    structuredSourceRevision={
                      frameStructuredSource?.revision ?? null
                    }
                    variantAmbiguities={unresolvedFrameAmbiguities}
                    detectedCommercialConfigurations={
                      frameVariantAnalysis.detectedCommercialConfigurations
                    }
                  />
                </div>
              ) : product.classification.category === "fc-esc-stack" ? (
                <div className="mt-5">
                  <ProviderProductFcEscStackStructuredSpecSourceForm
                    action={saveProviderProductFcEscStackStructuredSpecSourceAction}
                    providerProductId={providerProductId}
                    initialDraft={
                      fcEscStackStructuredSource?.specs ??
                      fcEscStackReviewDraftFromExtraction(
                        product.automaticSpecExtraction?.category ===
                          "fc-esc-stack"
                          ? product.automaticSpecExtraction.specs
                          : null,
                      )
                    }
                  />
                </div>
              ) : product.classification.category === "battery" ? (
                <div className="mt-5">
                  <ProviderProductBatteryStructuredSpecSourceForm
                    action={saveProviderProductBatteryStructuredSpecSourceAction}
                    providerProductId={providerProductId}
                    initialDraft={batteryStructuredSource?.specs ?? null}
                  />
                </div>
              ) : product.classification.category === "fpv-camera" ? (
                <div className="mt-5">
                  <ProviderProductFpvCameraStructuredSpecSourceForm
                    action={saveProviderProductFpvCameraStructuredSpecSourceAction}
                    providerProductId={providerProductId}
                    initialDraft={fpvCameraStructuredSource?.specs ?? null}
                  />
                </div>
              ) : product.classification.category === "video-transmitter" ? (
                <div className="mt-5">
                  <GenericStructuredSpecSourceForm
                    action={saveProviderProductVideoTransmitterStructuredSpecSourceAction}
                    providerProductId={providerProductId}
                    categoryDisplayName={
                      VIDEO_TRANSMITTER_PUBLICATION_CONFIG.categoryDisplayName
                    }
                    fields={buildFieldDefinitions(
                      VIDEO_TRANSMITTER_PUBLICATION_CONFIG,
                    )}
                    initialDraft={videoTransmitterStructuredSource?.specs ?? null}
                  />
                </div>
              ) : product.classification.category === "video-antenna" ? (
                <div className="mt-5">
                  <GenericStructuredSpecSourceForm
                    action={saveProviderProductVideoAntennaStructuredSpecSourceAction}
                    providerProductId={providerProductId}
                    categoryDisplayName={
                      VIDEO_ANTENNA_PUBLICATION_CONFIG.categoryDisplayName
                    }
                    fields={buildFieldDefinitions(
                      VIDEO_ANTENNA_PUBLICATION_CONFIG,
                    )}
                    initialDraft={videoAntennaStructuredSource?.specs ?? null}
                  />
                </div>
              ) : product.classification.category === "digital-vtx-system" ? (
                <div className="mt-5">
                  <GenericStructuredSpecSourceForm
                    action={saveProviderProductDigitalVtxSystemStructuredSpecSourceAction}
                    providerProductId={providerProductId}
                    categoryDisplayName={
                      DIGITAL_VTX_SYSTEM_PUBLICATION_CONFIG.categoryDisplayName
                    }
                    fields={buildFieldDefinitions(
                      DIGITAL_VTX_SYSTEM_PUBLICATION_CONFIG,
                    )}
                    initialDraft={digitalVtxSystemStructuredSource?.specs ?? null}
                  />
                </div>
              ) : product.classification.category === "radio-receiver" ? (
                <div className="mt-5">
                  <GenericStructuredSpecSourceForm
                    action={saveProviderProductRadioReceiverStructuredSpecSourceAction}
                    providerProductId={providerProductId}
                    categoryDisplayName={
                      RADIO_RECEIVER_PUBLICATION_CONFIG.categoryDisplayName
                    }
                    fields={buildFieldDefinitions(
                      RADIO_RECEIVER_PUBLICATION_CONFIG,
                    )}
                    initialDraft={radioReceiverStructuredSource?.specs ?? null}
                  />
                </div>
              ) : product.classification.category === "gps-module" ? (
                <div className="mt-5">
                  <GenericStructuredSpecSourceForm
                    action={saveProviderProductGpsModuleStructuredSpecSourceAction}
                    providerProductId={providerProductId}
                    categoryDisplayName={
                      GPS_MODULE_PUBLICATION_CONFIG.categoryDisplayName
                    }
                    fields={buildFieldDefinitions(
                      GPS_MODULE_PUBLICATION_CONFIG,
                    )}
                    initialDraft={gpsModuleStructuredSource?.specs ?? null}
                  />
                </div>
              ) : product.classification.category === "buzzer" ? (
                <div className="mt-5">
                  <GenericStructuredSpecSourceForm
                    action={saveProviderProductBuzzerStructuredSpecSourceAction}
                    providerProductId={providerProductId}
                    categoryDisplayName={
                      BUZZER_PUBLICATION_CONFIG.categoryDisplayName
                    }
                    fields={buildFieldDefinitions(BUZZER_PUBLICATION_CONFIG)}
                    initialDraft={buzzerStructuredSource?.specs ?? null}
                  />
                </div>
              ) : product.classification.category === "propeller" ? (
                <div className="mt-5">
                  <ProviderProductPropellerStructuredSpecSourceForm
                    action={saveProviderProductPropellerStructuredSpecSourceAction}
                    providerProductId={providerProductId}
                    initialDraft={propellerStructuredSource?.specs ?? null}
                  />
                </div>
              ) : product.classification.category === "esc" ? (
                <div className="mt-5">
                  <ProviderProductEscStructuredSpecSourceForm
                    action={saveProviderProductEscStructuredSpecSourceAction}
                    providerProductId={providerProductId}
                    initialDraft={escStructuredSource?.specs ?? null}
                  />
                </div>
              ) : product.classification.category === "flight-controller" ? (
                <div className="mt-5">
                  <ProviderProductFlightControllerStructuredSpecSourceForm
                    action={saveProviderProductFlightControllerStructuredSpecSourceAction}
                    providerProductId={providerProductId}
                    initialDraft={flightControllerStructuredSource?.specs ?? null}
                  />
                </div>
              ) : product.classification.category === "motor" ? (
                <div className="mt-5">
                  <ReviewEmptyState>
                    Aucune source structurée Motor n’est disponible.
                  </ReviewEmptyState>
                </div>
              ) : (
                <div className="mt-5">
                  <ReviewEmptyState>
                    La préparation technique n’est pas disponible pour cette catégorie.
                  </ReviewEmptyState>
                </div>
              )}
            </ReviewPanel>

            <ReviewPanel className="order-3">
              <ReviewSectionHeading
                title="Specs extraites"
                description="Valeurs issues de la source structurée actuellement affichée par Review."
              />
              {viewModel.specExtraction ? (
                <div className="mt-5 flex flex-col gap-5">
                  <ProviderProductHistoricalExtractionWarning
                    visible={viewModel.isMotorExtractionHistoricalOnly}
                  />
                  <dl className="grid gap-3 sm:grid-cols-3">
                    <ReviewMetric
                      label="Catégorie"
                      value={viewModel.specExtraction.category}
                    />
                    <ReviewMetric
                      label="Version"
                      value={viewModel.specExtraction.extractorVersion}
                    />
                    <ReviewMetric
                      label="Extraite le"
                      value={formatDate(viewModel.specExtraction.extractedAt)}
                    />
                  </dl>
                  {viewModel.specExtraction.rows.length > 0 ? (
                    <dl className="grid gap-3 md:grid-cols-2 2xl:grid-cols-3">
                      {viewModel.specExtraction.rows.map((row) => (
                        <div
                          key={row.key}
                          className={`min-w-0 rounded-xl border border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] p-4 ${
                            viewModel.isMotorExtractionHistoricalOnly
                              ? "opacity-75"
                              : ""
                          }`}
                        >
                          <dt className="text-xs font-semibold uppercase tracking-[0.08em] text-[var(--byfpv-muted)]">
                            {row.key}
                          </dt>
                          <dd className="mt-2 break-words text-lg font-bold text-[var(--byfpv-text)]">
                            {row.value}
                          </dd>
                          <dd className="mt-3 space-y-1 text-xs leading-5 text-[var(--byfpv-muted)]">
                            <span className="block">
                              Confiance : {row.confidence ?? "Non renseignée"}
                            </span>
                            <span className="block break-words">
                              Évidence : {row.evidence ?? "Non renseignée"}
                            </span>
                          </dd>
                        </div>
                      ))}
                    </dl>
                  ) : (
                    <ReviewEmptyState>
                      Aucune valeur de specs exploitable.
                    </ReviewEmptyState>
                  )}
                </div>
              ) : (
                <div className="mt-5">
                  <ReviewEmptyState>
                    Aucune extraction spec-rules-v2 disponible.
                  </ReviewEmptyState>
                </div>
              )}
            </ReviewPanel>

            <ReviewPanel className="order-3">
              <ReviewSectionHeading title="Historique de revue" />
              {viewModel.history.length === 0 ? (
                <div className="mt-5">
                  <ReviewEmptyState>
                    Aucune décision de revue enregistrée.
                  </ReviewEmptyState>
                </div>
              ) : (
                <ol className="relative mt-6 ml-2 flex flex-col gap-5 border-l border-[var(--byfpv-border)] pl-6">
                  {viewModel.history.map((event) => (
                    <li
                      key={event.id}
                      className="relative rounded-xl bg-[var(--byfpv-surface-raised)] p-4"
                    >
                      <span
                        aria-hidden="true"
                        className="absolute top-5 -left-[1.86rem] size-3 rounded-full border-2 border-[var(--byfpv-surface)] bg-[var(--byfpv-accent)]"
                      />
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-sm font-bold text-[var(--byfpv-text)]">
                          {event.transition}
                        </h3>
                        <time className="text-xs font-semibold text-[var(--byfpv-muted)]">
                          {formatDate(event.createdAt)}
                        </time>
                      </div>
                      <p className="mt-3 text-sm text-[var(--byfpv-text)]">
                        {event.note ?? "Aucune note"}
                      </p>
                      <dl className="mt-4 grid gap-2 text-xs sm:grid-cols-2">
                        <ReviewMetric
                          label="Classification"
                          value={event.classificationCategory}
                        />
                        <ReviewMetric
                          label="Catégorie validée"
                          value={`${event.previousReviewedCategory} → ${event.nextReviewedCategory}`}
                        />
                        <ReviewMetric
                          label="Version classification"
                          value={event.classificationVersion}
                        />
                        <ReviewMetric
                          label="Version specs"
                          value={event.specExtractorVersion}
                        />
                      </dl>
                    </li>
                  ))}
                </ol>
              )}
            </ReviewPanel>
          </div>

          <aside className="order-2 min-w-0 lg:order-none lg:sticky lg:top-6">
            <ReviewPanel as="section" className="border-[var(--byfpv-accent)]">
              <ReviewSectionHeading
                title="Action de revue"
                description="Validez la catégorie et enregistrez une décision explicite."
              />
              <form
                action={changeProviderProductReviewStatusAction}
                className="mt-5 flex flex-col gap-3"
              >
                <input
                  type="hidden"
                  name="providerProductId"
                  value={product.id}
                />
                <label
                  htmlFor="reviewed-category"
                  className="text-sm font-semibold text-[var(--byfpv-text)]"
                >
                  Catégorie validée
                </label>
                <select
                  id="reviewed-category"
                  name="reviewedCategory"
                  defaultValue={viewModel.categorySelectValue}
                  className="min-h-11 w-full rounded-xl border border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] px-3 py-2 text-sm text-[var(--byfpv-text)] outline-none focus:ring-2 focus:ring-[var(--byfpv-accent)]"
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
                  className="mt-2 text-sm font-semibold text-[var(--byfpv-text)]"
                >
                  Note optionnelle
                </label>
                <textarea
                  id="review-note"
                  name="note"
                  rows={4}
                  maxLength={2000}
                  className="min-h-28 w-full resize-y rounded-xl border border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] px-3 py-2 text-sm text-[var(--byfpv-text)] outline-none focus:ring-2 focus:ring-[var(--byfpv-accent)]"
                />
                <div className="mt-2 flex flex-col gap-2.5">
                  <ReviewActionButton
                    status="approved"
                    currentStatus={product.reviewStatus}
                    blocked={frameReviewApprovalBlockers.length > 0}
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
                {frameReviewApprovalBlockers.length > 0 ? (
                  <div
                    role="alert"
                    className="rounded-xl border border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] p-4 text-sm text-[var(--byfpv-muted)]"
                  >
                    <p className="font-semibold text-[var(--byfpv-text)]">
                      Approbation Frame bloquée
                    </p>
                    <ul className="mt-2 list-disc space-y-1 pl-5">
                      {frameReviewApprovalBlockers.map((blocker) => (
                        <li key={blocker}>{blocker}</li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </form>

              <div className="my-5 h-px bg-[var(--byfpv-border)]" />
              {canPreparePublication ? (
                <Link
                  href={`/review/${providerProductId}/publication`}
                  className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-[var(--byfpv-accent)] px-4 py-2.5 text-sm font-bold text-[var(--byfpv-bg)] hover:brightness-110 focus:outline-none focus:ring-2 focus:ring-[var(--byfpv-accent)]"
                >
                  Préparer la publication
                </Link>
              ) : publicationStatusMessage ? (
                <div className="space-y-3">
                  <p role="status" className="text-sm font-semibold text-[var(--byfpv-muted)]">
                    {publicationStatusMessage}
                  </p>
                  {product.publication ? (
                    <Link
                      href={`/review/${providerProductId}/publication`}
                      className="inline-flex min-h-11 w-full items-center justify-center rounded-xl border border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] px-4 py-2.5 text-sm font-bold text-[var(--byfpv-text)] hover:border-[var(--byfpv-accent)] focus:outline-none focus:ring-2 focus:ring-[var(--byfpv-accent)]"
                    >
                      Voir la publication
                    </Link>
                  ) : null}
                </div>
              ) : null}
            </ReviewPanel>
          </aside>
        </div>
      </div>
    </main>
  );
}
