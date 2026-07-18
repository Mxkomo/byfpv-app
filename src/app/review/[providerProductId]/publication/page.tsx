import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createBuilderComponentDetailPath } from "@/app/builder/builder-component-detail";
import {
  canUseProviderProductWithdrawalUi,
  isProviderProductPublicationUiEnabled,
} from "@/server/provider-product-publication/provider-product-publication-ui-access";
import type { ProviderProductPublicationUiState } from "@/server/provider-product-publication/provider-product-publication-ui-state";
import {
  loadPropellerPublicationReadinessDraftWithSource,
  ProviderPublicationDraftError,
  ProviderPublicationReadinessError,
} from "@/server/provider-publication-readiness";
import { evaluatePropellerPublicationQuality } from "@/server/propeller-publication-quality";
import { getProviderProductReviewRuntime } from "@/server/provider-product-review/provider-product-review-runtime";
import { ProviderProductReviewUiAccessError } from "@/server/provider-product-review/provider-product-review-ui-access";
import { createPostgresMotorPublicationRepository } from "../../../../server/motor-publication/postgres-motor-publication-repository";
import {
  previewMotorPublicationDraftAction,
  previewPropellerPublicationDraftAction,
  withdrawPropellerPublicationAction,
} from "./actions";
import { MotorPublicationDraftForm } from "./motor-publication-draft-form";
import {
  loadMotorPublicationDraftViewModel,
  motorPublicationDraftLoadFailureFor,
  motorPublicationDraftLoadFailureMessageFor,
} from "./motor-publication-draft-action";
import { withdrawMotorPublicationAction } from "./motor-publication-withdrawal-action";
import { MotorPublicationWithdrawalForm } from "./motor-publication-withdrawal-form";
import {
  canRenderMotorPublicationWithdrawal,
  createIdleMotorPublicationWithdrawalActionState,
} from "./motor-publication-withdrawal-ui";
import { PublicationDraftForm } from "./publication-draft-form";
import { PublicationWithdrawalForm } from "./publication-withdrawal-form";
import {
  canRenderPropellerPublicationWithdrawal,
  createIdlePropellerPublicationDraftActionState,
  getPropellerPublicationPageMode,
} from "./provider-publication-draft-ui";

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
        {canRenderPropellerPublicationWithdrawal({
          withdrawalEnabled:
            withdrawalEnabled &&
            publicationState.publicComponentCategorySlug === "propeller",
          publicationState,
        }) ? (
          <PublicationWithdrawalForm
            action={withdrawPropellerPublicationAction.bind(
              null,
              providerProductId,
              href,
            )}
            initialState={{ status: "idle", message: null }}
          />
        ) : null}
        {canRenderMotorPublicationWithdrawal({
          publicationEnabled,
          withdrawalEnabled,
          publicationStatus: publicationState.publicationStatus,
          publicComponentId: publicationState.publicComponentId,
          publicComponentCategory: publicationState.publicComponentCategorySlug,
        }) ? (
          <MotorPublicationWithdrawalForm
            action={withdrawMotorPublicationAction.bind(
              null,
              providerProductId,
            )}
            initialState={createIdleMotorPublicationWithdrawalActionState()}
          />
        ) : null}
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

  const draftResult = await loadPropellerPublicationReadinessDraftWithSource({
    repository: runtime.publicationReadinessRepository,
    providerProductId,
  }).catch((error) => {
    if (
      error instanceof ProviderPublicationReadinessError &&
      error.code === "not-found"
    ) {
      notFound();
    }

    if (
      error instanceof ProviderPublicationDraftError &&
      error.code === "unsupported-category"
    ) {
      return null;
    }

    if (
      error instanceof ProviderPublicationDraftError &&
      error.code === "invalid-input"
    ) {
      return null;
    }

    throw error;
  });

  if (!draftResult) {
    if (!publicationEnabled) {
      return (
        <UnsupportedDraftMessage
          providerProductId={providerProductId}
          message="Publication fournisseur désactivée."
        />
      );
    }

    const motorPublicationRepository = createPostgresMotorPublicationRepository({
      config: { databaseUrl: runtime.databaseUrl },
      sql: runtime.sql,
    });
    const motorDraftResult = await loadMotorPublicationDraftViewModel({
      repository: motorPublicationRepository,
      providerProductId,
    }).then((result) => ({ kind: "draft" as const, result })).catch((error) => {
      const failure = motorPublicationDraftLoadFailureFor(error);

      if (failure === "not-found") {
        notFound();
      }

      return {
        kind: failure,
        message: motorPublicationDraftLoadFailureMessageFor(failure),
      } as const;
    });

    if (motorDraftResult.kind === "draft") {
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
                {"Aucune modification n'est enregistrée dans cette page. Le recalcul du brouillon ne publie aucun composant."}
              </p>
            </header>

            <MotorPublicationDraftForm
              initialState={{
                status: "idle",
                draft: motorDraftResult.result.draft,
                message: null,
                publication: null,
              }}
              action={previewMotorPublicationDraftAction.bind(
                null,
                providerProductId,
              )}
              publicationEnabled={publicationEnabled}
            />
          </section>
        </main>
      );
    }

    if (motorDraftResult.kind === "unavailable") {
      return (
        <UnsupportedDraftMessage
          providerProductId={providerProductId}
          message={motorDraftResult.message}
        />
      );
    }

    return (
      <UnsupportedDraftMessage
        providerProductId={providerProductId}
        message={motorDraftResult.message}
      />
    );
  }

  const qualityAssessment = evaluatePropellerPublicationQuality({
    providerTitle: draftResult.source.providerProduct.title,
    reviewedCategory: draftResult.source.providerProduct.reviewedCategory,
    draft: draftResult.draft,
    extraction: draftResult.source.extraction,
  });
  const initialState = createIdlePropellerPublicationDraftActionState(
    draftResult.draft,
    qualityAssessment,
  );
  const action = previewPropellerPublicationDraftAction.bind(
    null,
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
            Préparer la publication
          </h1>
          <p className="mt-4 text-base leading-7 text-zinc-700">
            {"Aucune modification n'est enregistrée dans cette page. Le recalcul du brouillon ne publie aucun composant."}
          </p>
        </header>

        <PublicationDraftForm
          initialState={initialState}
          action={action}
          publicationEnabled={publicationEnabled}
        />
      </section>
    </main>
  );
}
