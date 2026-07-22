import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createBuilderComponentDetailPath } from "@/app/builder/builder-component-detail";
import { createReviewMarketOfferViewModel } from "@/app/review/provider-product-review-ui";
import { getActiveMarketCountryCode } from "@/lib/market/market-server";
import {
  PROVIDER_PRODUCT_COMPONENT_PUBLICATION_INITIAL_STATE,
} from "@/server/provider-product-component-publication-action";
import {
  PROVIDER_PRODUCT_COMPONENT_PUBLICATION_WITHDRAWAL_INITIAL_STATE,
} from "@/server/provider-product-component-publication-withdrawal-action";
import {
  createPostgresProviderProductComponentPublicationEvaluationService,
} from "@/server/provider-product-component-publication-evaluation";
import {
  canUseProviderProductWithdrawalUi,
  isProviderProductPublicationUiEnabled,
} from "@/server/provider-product-publication/provider-product-publication-ui-access";
import type { ProviderProductPublicationUiState } from "@/server/provider-product-publication/provider-product-publication-ui-state";
import {
  getProviderProductReviewProduct,
} from "@/server/provider-product-review/provider-product-review";
import {
  ProviderProductReviewError,
} from "@/server/provider-product-review/provider-product-review-errors";
import { getProviderProductReviewRuntime } from "@/server/provider-product-review/provider-product-review-runtime";
import { ProviderProductReviewUiAccessError } from "@/server/provider-product-review/provider-product-review-ui-access";
import {
  canRenderPropellerPublicationWithdrawal,
  getPropellerPublicationPageMode,
} from "./provider-publication-draft-ui";
import {
  submitProviderProductComponentPublicationAction,
} from "./provider-product-component-publication-action";
import {
  resolveBatteryInitialPublicationEvaluationFailure,
  resolveEscInitialPublicationEvaluationFailure,
  resolveFlightControllerInitialPublicationEvaluationFailure,
  resolveFrameInitialPublicationEvaluationFailure,
  resolveMotorInitialPublicationEvaluationFailure,
  resolvePropellerInitialPublicationEvaluationFailure,
} from "./provider-product-component-publication-initial-evaluation-error";
import {
  canRenderGenericPublicationWithdrawal,
  canRenderFramePublicationWithdrawal,
  resolveProviderProductPublicationPageRoute,
} from "./provider-product-component-publication-page-routing";
import {
  submitProviderProductComponentPublicationWithdrawalAction,
} from "./provider-product-component-publication-withdrawal-action";
import {
  ProviderProductComponentPublicationWithdrawalForm,
} from "./provider-product-component-publication-withdrawal-form";
import { ProviderProductBatteryPublicationForm } from "./provider-product-battery-publication-form";
import {
  loadInitialBatteryPublicationEvaluation,
} from "./provider-product-battery-publication";
import { ProviderProductEscPublicationForm } from "./provider-product-esc-publication-form";
import {
  loadInitialEscPublicationEvaluation,
} from "./provider-product-esc-publication";
import { ProviderProductFlightControllerPublicationForm } from "./provider-product-flight-controller-publication-form";
import {
  loadInitialFlightControllerPublicationEvaluation,
} from "./provider-product-flight-controller-publication";
import { ProviderProductFramePublicationForm } from "./provider-product-frame-publication-form";
import {
  loadInitialFramePublicationEvaluation,
} from "./provider-product-frame-publication";
import { ProviderProductMotorPublicationForm } from "./provider-product-motor-publication-form";
import {
  loadInitialMotorPublicationEvaluation,
} from "./provider-product-motor-publication";
import { ProviderProductPropellerPublicationForm } from "./provider-product-propeller-publication-form";
import {
  loadInitialPropellerPublicationEvaluation,
} from "./provider-product-propeller-publication";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Préparer la publication | ByFPV",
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

function UnsupportedDraftMessage({
  providerProductId,
  message,
}: {
  providerProductId: string;
  message: string;
}) {
  return (
    <main className="min-h-screen px-6 py-10 sm:px-10">
      <section className="mx-auto flex max-w-4xl flex-col gap-6">
        <Link
          href={`/review/${providerProductId}`}
          className="text-sm font-semibold text-zinc-700 underline-offset-4 hover:underline focus:outline-none focus:ring-2 focus:ring-zinc-300"
        >
          Retour à la fiche review
        </Link>
        <div className="rounded-md border border-zinc-200 bg-white p-5">
          <p className="text-sm font-semibold uppercase text-zinc-500">
            Préparer la publication
          </p>
          <h1 className="mt-2 text-3xl font-bold tracking-normal text-zinc-950">
            Brouillon non disponible
          </h1>
          <p className="mt-4 text-sm font-semibold text-zinc-700">{message}</p>
        </div>
      </section>
    </main>
  );
}

function ExistingPublicationState({
  providerProductId,
  publicationState,
  publicationEnabled,
  withdrawalEnabled,
}: {
  providerProductId: string;
  publicationState: Exclude<ProviderProductPublicationUiState, { kind: "none" }>;
  publicationEnabled: boolean;
  withdrawalEnabled: boolean;
}) {
  const href =
    publicationState.publicationStatus === "published" &&
    publicationState.publicComponentSlug &&
    publicationState.publicComponentCategorySlug
      ? createBuilderComponentDetailPath(
          publicationState.publicComponentCategorySlug,
          publicationState.publicComponentSlug,
        )
      : null;
  const title =
    publicationState.publicationStatus === "published"
      ? "Composant publié"
      : publicationState.publicationStatus === "withdrawn"
        ? "Publication retirée"
        : publicationState.publicComponentId
          ? "Liaison existante"
          : "Publication préparée";
  const message =
    publicationState.publicationStatus === "published"
      ? "Ce produit fournisseur est déjà publié. Cette page ne propose pas une deuxième création."
      : publicationState.publicationStatus === "withdrawn"
        ? "Cette publication a été retirée et ne peut pas être republiée depuis cette interface."
        : publicationState.publicComponentId
          ? "Une liaison avec un composant public existe déjà. Cette interface ne crée pas de deuxième composant."
          : "Une publication non publiée existe sans composant lié. Le formulaire peut encore être utilisé.";

  if (
    publicationState.publicationStatus === "unpublished" &&
    !publicationState.publicComponentId
  ) {
    return null;
  }

  const framePublicComponentSlug =
    publicationState.publicComponentSlug;
  const frameWithdrawalVisible =
    href !== null &&
    framePublicComponentSlug !== null &&
    canRenderFramePublicationWithdrawal({
      publicationEnabled,
      withdrawalEnabled,
      publicationStatus: publicationState.publicationStatus,
      publicComponentId: publicationState.publicComponentId,
      publicComponentCategory:
        publicationState.publicComponentCategorySlug,
    });
  const motorWithdrawalVisible =
    canRenderGenericPublicationWithdrawal({
      category: "motor",
      publicationEnabled,
      withdrawalEnabled,
      publicationStatus: publicationState.publicationStatus,
      publicComponentId: publicationState.publicComponentId,
      publicComponentCategory:
        publicationState.publicComponentCategorySlug,
    });
  const batteryWithdrawalVisible =
    canRenderGenericPublicationWithdrawal({
      category: "battery",
      publicationEnabled,
      withdrawalEnabled,
      publicationStatus: publicationState.publicationStatus,
      publicComponentId: publicationState.publicComponentId,
      publicComponentCategory:
        publicationState.publicComponentCategorySlug,
    });
  const escWithdrawalVisible =
    canRenderGenericPublicationWithdrawal({
      category: "esc",
      publicationEnabled,
      withdrawalEnabled,
      publicationStatus: publicationState.publicationStatus,
      publicComponentId: publicationState.publicComponentId,
      publicComponentCategory:
        publicationState.publicComponentCategorySlug,
    });
  const flightControllerWithdrawalVisible =
    canRenderGenericPublicationWithdrawal({
      category: "flight-controller",
      publicationEnabled,
      withdrawalEnabled,
      publicationStatus: publicationState.publicationStatus,
      publicComponentId: publicationState.publicComponentId,
      publicComponentCategory:
        publicationState.publicComponentCategorySlug,
    });
  const propellerWithdrawalVisible =
    canRenderPropellerPublicationWithdrawal({
      withdrawalEnabled:
        withdrawalEnabled &&
        publicationState.publicComponentCategorySlug === "propeller",
      publicationState,
    });
  const genericWithdrawalCategory = frameWithdrawalVisible
    ? "frame"
    : motorWithdrawalVisible
      ? "motor"
      : propellerWithdrawalVisible
        ? "propeller"
        : batteryWithdrawalVisible
          ? "battery"
          : escWithdrawalVisible
            ? "esc"
            : flightControllerWithdrawalVisible
              ? "flight-controller"
              : null;

  return (
    <main className="min-h-screen px-6 py-10 sm:px-10">
      <section className="mx-auto flex max-w-4xl flex-col gap-6">
        <Link
          href={`/review/${providerProductId}`}
          className="text-sm font-semibold text-zinc-700 underline-offset-4 hover:underline focus:outline-none focus:ring-2 focus:ring-zinc-300"
        >
          Retour à la fiche review
        </Link>
        {genericWithdrawalCategory ? (
          <ProviderProductComponentPublicationWithdrawalForm
            action={submitProviderProductComponentPublicationWithdrawalAction.bind(
              null,
              genericWithdrawalCategory,
              providerProductId,
              href,
            )}
            category={genericWithdrawalCategory}
            publicComponentSlug={publicationState.publicComponentSlug}
            publicComponentHref={href}
            initialState={
              PROVIDER_PRODUCT_COMPONENT_PUBLICATION_WITHDRAWAL_INITIAL_STATE
            }
          />
        ) : (
          <div className="rounded-md border border-zinc-200 bg-white p-5">
            <p className="text-sm font-semibold uppercase text-zinc-500">
              Publication fournisseur
            </p>
            <h1 className="mt-2 text-3xl font-bold tracking-normal text-zinc-950">
              {title}
            </h1>
            <p className="mt-4 text-sm font-semibold text-zinc-700">{message}</p>
            {publicationState.publicComponentSlug ? (
              <p className="mt-4 text-sm font-semibold text-zinc-700">
                Slug public : {publicationState.publicComponentSlug}
              </p>
            ) : null}
            {href ? (
              <Link
                href={href}
                className="mt-5 inline-flex min-h-10 items-center justify-center rounded-md border border-zinc-950 bg-zinc-950 px-4 py-2 text-sm font-semibold text-white outline-none hover:bg-white hover:text-zinc-950 focus:ring-2 focus:ring-zinc-300"
              >
                Voir le composant public
              </Link>
            ) : null}
          </div>
        )}
      </section>
    </main>
  );
}

export default async function ProviderPublicationDraftPage({
  params,
}: {
  params: Promise<{ providerProductId: string }>;
}) {
  const { providerProductId } = await params;
  const runtime = getRuntimeOrNotFound();
  const publicationState =
    await runtime.publicationReadModel.getPublicationUiState({
      providerProductId,
    });
  const publicationEnabled = isProviderProductPublicationUiEnabled(process.env);
  const withdrawalEnabled = canUseProviderProductWithdrawalUi(process.env);

  const pageMode = getPropellerPublicationPageMode(publicationState);

  if (publicationState.kind === "publication" && pageMode !== "form") {
    return (
      <ExistingPublicationState
        providerProductId={providerProductId}
        publicationState={publicationState}
        publicationEnabled={publicationEnabled}
        withdrawalEnabled={withdrawalEnabled}
      />
    );
  }

  const activeMarket = await getActiveMarketCountryCode();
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
  const pageRoute = resolveProviderProductPublicationPageRoute(
    product.reviewedCategory,
  );
  const reviewMarketOffer = createReviewMarketOfferViewModel({
    marketOffer: product.marketOffer,
    activeMarket,
  });
  const publicationMarketOffer = {
    marketLabel: reviewMarketOffer.marketLabel,
    formattedPrice: product.marketOffer?.price
      ? reviewMarketOffer.priceLabel
      : "Prix indisponible",
    affiliateHref: reviewMarketOffer.purchaseUrl,
    affiliateDisplayValue: reviewMarketOffer.affiliateUrl,
    availabilityLabel: reviewMarketOffer.availabilityLabel,
  };

  switch (pageRoute) {
    case "generic-battery": {
      if (!publicationEnabled) {
        return (
          <UnsupportedDraftMessage
            providerProductId={providerProductId}
            message="Publication fournisseur désactivée."
          />
        );
      }

      const evaluationService =
        createPostgresProviderProductComponentPublicationEvaluationService({
          config: { databaseUrl: runtime.databaseUrl },
          sql: runtime.sql,
        });
      const initialEvaluation =
        await loadInitialBatteryPublicationEvaluation({
          providerProductId,
          evaluationService,
        }).catch((error) => {
          const failure =
            resolveBatteryInitialPublicationEvaluationFailure(error);

          if (failure === "not-found") {
            notFound();
          }

          return null;
        });

      if (!initialEvaluation) {
        return (
          <UnsupportedDraftMessage
            providerProductId={providerProductId}
            message="Le brouillon batterie est temporairement indisponible."
          />
        );
      }

      const { evaluation } = initialEvaluation;
      const action =
        submitProviderProductComponentPublicationAction.bind(
          null,
          "battery",
          providerProductId,
        );

      return (
        <main className="min-h-screen px-6 py-10 sm:px-10">
          <section className="mx-auto flex max-w-6xl flex-col gap-8">
            <header className="max-w-4xl">
              <Link
                href={`/review/${providerProductId}`}
                className="text-sm font-semibold text-zinc-700 underline-offset-4 hover:underline focus:outline-none focus:ring-2 focus:ring-zinc-300"
              >
                Retour à la fiche review
              </Link>
              <p className="mt-6 text-sm font-semibold uppercase text-zinc-500">
                Brouillon non enregistré
              </p>
              <h1 className="mt-2 text-4xl font-bold tracking-normal text-zinc-950 sm:text-5xl">
                Préparer la publication batterie
              </h1>
              <p className="mt-4 text-base leading-7 text-zinc-700">
                La preview recalcule le brouillon et la qualité depuis les
                données fournisseur. Seule une publication explicitement
                confirmée écrit dans le catalogue.
              </p>
            </header>

            <ProviderProductBatteryPublicationForm
              action={action}
              initialState={
                PROVIDER_PRODUCT_COMPONENT_PUBLICATION_INITIAL_STATE
              }
              initialEvaluation={evaluation}
              marketOffer={publicationMarketOffer}
            />
          </section>
        </main>
      );
    }
    case "generic-esc": {
      if (!publicationEnabled) {
        return (
          <UnsupportedDraftMessage
            providerProductId={providerProductId}
            message="Publication fournisseur désactivée."
          />
        );
      }

      const evaluationService =
        createPostgresProviderProductComponentPublicationEvaluationService({
          config: { databaseUrl: runtime.databaseUrl },
          sql: runtime.sql,
        });
      const initialEvaluation =
        await loadInitialEscPublicationEvaluation({
          providerProductId,
          evaluationService,
        }).catch((error) => {
          const failure =
            resolveEscInitialPublicationEvaluationFailure(error);

          if (failure === "not-found") {
            notFound();
          }

          return null;
        });

      if (!initialEvaluation) {
        return (
          <UnsupportedDraftMessage
            providerProductId={providerProductId}
            message="Le brouillon ESC est temporairement indisponible."
          />
        );
      }

      const { evaluation } = initialEvaluation;
      const action =
        submitProviderProductComponentPublicationAction.bind(
          null,
          "esc",
          providerProductId,
        );

      return (
        <main className="min-h-screen px-6 py-10 sm:px-10">
          <section className="mx-auto flex max-w-6xl flex-col gap-8">
            <header className="max-w-4xl">
              <Link
                href={`/review/${providerProductId}`}
                className="text-sm font-semibold text-zinc-700 underline-offset-4 hover:underline focus:outline-none focus:ring-2 focus:ring-zinc-300"
              >
                Retour à la fiche review
              </Link>
              <p className="mt-6 text-sm font-semibold uppercase text-zinc-500">
                Brouillon non enregistré
              </p>
              <h1 className="mt-2 text-4xl font-bold tracking-normal text-zinc-950 sm:text-5xl">
                Préparer la publication ESC
              </h1>
              <p className="mt-4 text-base leading-7 text-zinc-700">
                La preview recalcule le brouillon et la qualité depuis les
                données fournisseur. Seule une publication explicitement
                confirmée écrit dans le catalogue.
              </p>
            </header>

            <ProviderProductEscPublicationForm
              action={action}
              initialState={
                PROVIDER_PRODUCT_COMPONENT_PUBLICATION_INITIAL_STATE
              }
              initialEvaluation={evaluation}
              marketOffer={publicationMarketOffer}
            />
          </section>
        </main>
      );
    }
    case "generic-flight-controller": {
      if (!publicationEnabled) {
        return (
          <UnsupportedDraftMessage
            providerProductId={providerProductId}
            message="Publication fournisseur désactivée."
          />
        );
      }

      const evaluationService =
        createPostgresProviderProductComponentPublicationEvaluationService({
          config: { databaseUrl: runtime.databaseUrl },
          sql: runtime.sql,
        });
      const initialEvaluation =
        await loadInitialFlightControllerPublicationEvaluation({
          providerProductId,
          evaluationService,
        }).catch((error) => {
          const failure =
            resolveFlightControllerInitialPublicationEvaluationFailure(error);

          if (failure === "not-found") {
            notFound();
          }

          return null;
        });

      if (!initialEvaluation) {
        return (
          <UnsupportedDraftMessage
            providerProductId={providerProductId}
            message="Le brouillon contrôleur de vol est temporairement indisponible."
          />
        );
      }

      const { evaluation } = initialEvaluation;
      const action =
        submitProviderProductComponentPublicationAction.bind(
          null,
          "flight-controller",
          providerProductId,
        );

      return (
        <main className="min-h-screen px-6 py-10 sm:px-10">
          <section className="mx-auto flex max-w-6xl flex-col gap-8">
            <header className="max-w-4xl">
              <Link
                href={`/review/${providerProductId}`}
                className="text-sm font-semibold text-zinc-700 underline-offset-4 hover:underline focus:outline-none focus:ring-2 focus:ring-zinc-300"
              >
                Retour à la fiche review
              </Link>
              <p className="mt-6 text-sm font-semibold uppercase text-zinc-500">
                Brouillon non enregistré
              </p>
              <h1 className="mt-2 text-4xl font-bold tracking-normal text-zinc-950 sm:text-5xl">
                Préparer la publication du contrôleur de vol
              </h1>
              <p className="mt-4 text-base leading-7 text-zinc-700">
                La preview recalcule le brouillon et la qualité depuis les
                données fournisseur. Seule une publication explicitement
                confirmée écrit dans le catalogue.
              </p>
            </header>

            <ProviderProductFlightControllerPublicationForm
              action={action}
              initialState={
                PROVIDER_PRODUCT_COMPONENT_PUBLICATION_INITIAL_STATE
              }
              initialEvaluation={evaluation}
              marketOffer={publicationMarketOffer}
            />
          </section>
        </main>
      );
    }
    case "generic-frame": {
      if (!publicationEnabled) {
        return (
          <UnsupportedDraftMessage
            providerProductId={providerProductId}
            message="Publication fournisseur désactivée."
          />
        );
      }

      const evaluationService =
        createPostgresProviderProductComponentPublicationEvaluationService({
          config: { databaseUrl: runtime.databaseUrl },
          sql: runtime.sql,
        });
      const initialEvaluation =
        await loadInitialFramePublicationEvaluation({
          providerProductId,
          evaluationService,
        }).catch((error) => {
          const failure =
            resolveFrameInitialPublicationEvaluationFailure(error);

          if (failure === "not-found") {
            notFound();
          }

          return null;
        });

      if (!initialEvaluation) {
        return (
          <UnsupportedDraftMessage
            providerProductId={providerProductId}
            message="Le brouillon frame est temporairement indisponible."
          />
        );
      }

      const { evaluation } = initialEvaluation;
      const action =
        submitProviderProductComponentPublicationAction.bind(
          null,
          "frame",
          providerProductId,
        );

      return (
        <main className="min-h-screen px-6 py-10 sm:px-10">
          <section className="mx-auto flex max-w-6xl flex-col gap-8">
            <header className="max-w-4xl">
              <Link
                href={`/review/${providerProductId}`}
                className="text-sm font-semibold text-zinc-700 underline-offset-4 hover:underline focus:outline-none focus:ring-2 focus:ring-zinc-300"
              >
                Retour à la fiche review
              </Link>
              <p className="mt-6 text-sm font-semibold uppercase text-zinc-500">
                Brouillon non enregistré
              </p>
              <h1 className="mt-2 text-4xl font-bold tracking-normal text-zinc-950 sm:text-5xl">
                Préparer la publication frame
              </h1>
              <p className="mt-4 text-base leading-7 text-zinc-700">
                La preview recalcule le brouillon et la qualité depuis les
                données fournisseur. Seule une publication explicitement
                confirmée écrit dans le catalogue.
              </p>
            </header>

            <ProviderProductFramePublicationForm
              action={action}
              initialState={
                PROVIDER_PRODUCT_COMPONENT_PUBLICATION_INITIAL_STATE
              }
              initialEvaluation={evaluation}
              marketOffer={publicationMarketOffer}
            />
          </section>
        </main>
      );
    }
    case "generic-motor": {
      if (!publicationEnabled) {
        return (
          <UnsupportedDraftMessage
            providerProductId={providerProductId}
            message="Publication fournisseur désactivée."
          />
        );
      }

      const evaluationService =
        createPostgresProviderProductComponentPublicationEvaluationService({
          config: { databaseUrl: runtime.databaseUrl },
          sql: runtime.sql,
        });
      const initialEvaluation =
        await loadInitialMotorPublicationEvaluation({
          providerProductId,
          evaluationService,
        }).catch((error) => {
          const failure =
            resolveMotorInitialPublicationEvaluationFailure(error);

          if (failure === "not-found") {
            notFound();
          }

          return null;
        });

      if (!initialEvaluation) {
        return (
          <UnsupportedDraftMessage
            providerProductId={providerProductId}
            message="Le brouillon moteur est temporairement indisponible."
          />
        );
      }

      const { evaluation } = initialEvaluation;
      const action =
        submitProviderProductComponentPublicationAction.bind(
          null,
          "motor",
          providerProductId,
        );

      return (
        <main className="min-h-screen px-6 py-10 sm:px-10">
          <section className="mx-auto flex max-w-6xl flex-col gap-8">
            <header className="max-w-4xl">
              <Link
                href={`/review/${providerProductId}`}
                className="text-sm font-semibold text-zinc-700 underline-offset-4 hover:underline focus:outline-none focus:ring-2 focus:ring-zinc-300"
              >
                Retour à la fiche review
              </Link>
              <p className="mt-6 text-sm font-semibold uppercase text-zinc-500">
                Brouillon non enregistré
              </p>
              <h1 className="mt-2 text-4xl font-bold tracking-normal text-zinc-950 sm:text-5xl">
                Préparer la publication moteur
              </h1>
              <p className="mt-4 text-base leading-7 text-zinc-700">
                La preview recalcule le brouillon et la qualité depuis les
                données fournisseur. Seule une publication explicitement
                confirmée écrit dans le catalogue.
              </p>
            </header>

            <ProviderProductMotorPublicationForm
              action={action}
              initialState={
                PROVIDER_PRODUCT_COMPONENT_PUBLICATION_INITIAL_STATE
              }
              initialEvaluation={evaluation}
              marketOffer={publicationMarketOffer}
            />
          </section>
        </main>
      );
    }
    case "generic-propeller": {
      if (!publicationEnabled) {
        return (
          <UnsupportedDraftMessage
            providerProductId={providerProductId}
            message="Publication fournisseur désactivée."
          />
        );
      }

      const evaluationService =
        createPostgresProviderProductComponentPublicationEvaluationService({
          config: { databaseUrl: runtime.databaseUrl },
          sql: runtime.sql,
        });
      const initialEvaluation =
        await loadInitialPropellerPublicationEvaluation({
          providerProductId,
          evaluationService,
        }).catch((error) => {
          const failure =
            resolvePropellerInitialPublicationEvaluationFailure(error);

          if (failure === "not-found") {
            notFound();
          }

          return null;
        });

      if (!initialEvaluation) {
        return (
          <UnsupportedDraftMessage
            providerProductId={providerProductId}
            message="Le brouillon hélice est temporairement indisponible."
          />
        );
      }

      const { evaluation } = initialEvaluation;
      const action =
        submitProviderProductComponentPublicationAction.bind(
          null,
          "propeller",
          providerProductId,
        );

      return (
        <main className="min-h-screen px-6 py-10 sm:px-10">
          <section className="mx-auto flex max-w-6xl flex-col gap-8">
            <header className="max-w-4xl">
              <Link
                href={`/review/${providerProductId}`}
                className="text-sm font-semibold text-zinc-700 underline-offset-4 hover:underline focus:outline-none focus:ring-2 focus:ring-zinc-300"
              >
                Retour à la fiche review
              </Link>
              <p className="mt-6 text-sm font-semibold uppercase text-zinc-500">
                Brouillon non enregistré
              </p>
              <h1 className="mt-2 text-4xl font-bold tracking-normal text-zinc-950 sm:text-5xl">
                Préparer la publication hélice
              </h1>
              <p className="mt-4 text-base leading-7 text-zinc-700">
                La preview recalcule le brouillon et la qualité depuis les
                données fournisseur. Seule une publication explicitement
                confirmée écrit dans le catalogue.
              </p>
            </header>

            <ProviderProductPropellerPublicationForm
              action={action}
              initialState={
                PROVIDER_PRODUCT_COMPONENT_PUBLICATION_INITIAL_STATE
              }
              initialEvaluation={evaluation}
              marketOffer={publicationMarketOffer}
            />
          </section>
        </main>
      );
    }
    default:
      return (
        <UnsupportedDraftMessage
          providerProductId={providerProductId}
          message="Cette catégorie ne dispose pas encore d'un parcours de publication."
        />
      );
  }
}
