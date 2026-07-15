import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  loadPropellerPublicationReadinessDraft,
  ProviderPublicationDraftError,
  ProviderPublicationReadinessError,
} from "@/server/provider-publication-readiness";
import { getProviderProductReviewRuntime } from "@/server/provider-product-review/provider-product-review-runtime";
import { ProviderProductReviewUiAccessError } from "@/server/provider-product-review/provider-product-review-ui-access";
import { previewPropellerPublicationDraftAction } from "./actions";
import { PublicationDraftForm } from "./publication-draft-form";
import {
  createIdlePropellerPublicationDraftActionState,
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

export default async function ProviderPublicationDraftPage({
  params,
}: {
  params: Promise<{ providerProductId: string }>;
}) {
  const { providerProductId } = await params;
  const runtime = getRuntimeOrNotFound();
  const draft = await loadPropellerPublicationReadinessDraft({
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

  if (!draft) {
    return (
      <UnsupportedDraftMessage
        providerProductId={providerProductId}
        message="Cette page supporte uniquement les produits approuvés avec la catégorie validée hélice."
      />
    );
  }

  const initialState = createIdlePropellerPublicationDraftActionState(draft);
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

        <PublicationDraftForm initialState={initialState} action={action} />
      </section>
    </main>
  );
}
