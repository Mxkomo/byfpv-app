"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { formatBuilderWeight, getBuilderResult } from "@/features/builder/builder-result";
import { formatComponentPrice } from "@/features/builder/format-component-price";
import { useBuilderSelection } from "../builder-selection-provider";
import {
  canShareBuilderSelection,
  createBuilderSharePath,
} from "../builder-selection-share";
import { getBuilderSelectionProgress } from "../builder-dashboard-state";
import type { BuilderCatalogs } from "../load-builder-catalogs";
import {
  getSavedBuilderConfigurationNameValidationError,
  resolveSavedBuilderConfiguration,
  type SavedBuilderConfiguration,
} from "../saved-builder-configurations";
import { useSavedBuilderConfigurations } from "../saved-builder-configurations-provider";
import { useBuilderShareCopy } from "../use-builder-share-copy";
import { shareSavedBuilderConfiguration } from "../cloud-saved-builds-actions";

function formatDate(value: string) {
  return new Intl.DateTimeFormat("fr-FR", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function getResultStatusLabel(result: ReturnType<typeof getBuilderResult>) {
  if (result.status === "compatible") return "compatible";
  if (result.status === "incompatible") return "incompatible";
  return "incomplète";
}

function RenameForm({
  initialName,
  onCancel,
  onSubmit,
}: {
  initialName: string;
  onCancel: () => void;
  onSubmit: (name: string) => string | null;
}) {
  const [name, setName] = useState(initialName);
  const [error, setError] = useState("");
  const errorId = useId();

  return (
    <div className="mt-4 rounded-md border border-zinc-200 p-4">
      <label className="text-sm font-semibold text-zinc-700">
        Nouveau nom
        <input
          value={name}
          onChange={(event) => {
            setName(event.target.value);
            if (error) setError("");
          }}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          className="mt-2 min-h-11 w-full rounded-md border border-zinc-300 px-3 py-2 text-base text-zinc-950 outline-none focus:border-zinc-950 focus:ring-2 focus:ring-zinc-300"
        />
      </label>
      {error ? (
        <p
          id={errorId}
          role="alert"
          className="mt-2 text-sm font-semibold text-zinc-800"
        >
          {error}
        </p>
      ) : null}
      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
        <button
          type="button"
          onClick={() => {
            const validationError =
              getSavedBuilderConfigurationNameValidationError(name);

            if (validationError) {
              setError(validationError);
              return;
            }

            const result = onSubmit(name);
            if (result) setError(result);
          }}
          className="inline-flex min-h-10 items-center justify-center rounded-md border border-zinc-950 px-4 py-2 text-sm font-semibold text-zinc-950 outline-none hover:bg-zinc-950 hover:text-white focus:ring-2 focus:ring-zinc-300"
        >
          Enregistrer le nom
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="inline-flex min-h-10 items-center justify-center rounded-md border border-zinc-300 px-4 py-2 text-sm font-semibold text-zinc-800 outline-none focus:ring-2 focus:ring-zinc-300"
        >
          Annuler
        </button>
      </div>
    </div>
  );
}

function SavedBuildCard({
  build,
  catalogs,
  isSignedIn,
}: {
  build: SavedBuilderConfiguration;
  catalogs: BuilderCatalogs;
  isSignedIn: boolean;
}) {
  const router = useRouter();
  const { setSelection } = useBuilderSelection();
  const { renameBuild, deleteBuild, duplicateBuild } =
    useSavedBuilderConfigurations();
  const { copyStatus, manualShareUrl, copyShareUrl } = useBuilderShareCopy();
  const [isRenaming, setIsRenaming] = useState(false);
  const [duplicateStatus, setDuplicateStatus] = useState("");
  const [shareStatus, setShareStatus] = useState<
    "idle" | "pending" | "shared" | "error"
  >("idle");
  const [shareError, setShareError] = useState("");
  const resolution = resolveSavedBuilderConfiguration(build, catalogs);
  const result = getBuilderResult(resolution.sanitizedSelection, catalogs);
  const progress = getBuilderSelectionProgress(resolution.sanitizedSelection);
  const sharePath = createBuilderSharePath(resolution.sanitizedSelection);
  const canUse =
    !resolution.isUnavailable && resolution.withdrawnStack === null;
  const priceLabel =
    result.price.totalCents === null
      ? `Prix partiel : ${formatComponentPrice(result.price.knownSubtotalCents)}`
      : formatComponentPrice(result.price.totalCents);

  const handleLoad = () => {
    if (!canUse) return;
    if (window.confirm("Remplacer la configuration actuellement sélectionnée ?")) {
      setSelection(resolution.sanitizedSelection);
      router.push("/builder");
    }
  };

  const handleDelete = () => {
    if (
      window.confirm("Supprimer définitivement cette configuration enregistrée ?")
    ) {
      deleteBuild(build.id);
    }
  };

  const handleCopy = async () => {
    if (sharePath) {
      await copyShareUrl(sharePath);
    }
  };

  const handleDuplicate = () => {
    const result = duplicateBuild(build.id);
    setDuplicateStatus(result.ok ? "" : result.error);
  };

  const handleShare = async () => {
    setShareStatus("pending");
    setShareError("");

    const result = await shareSavedBuilderConfiguration({
      id: build.id,
      name: build.name,
      selection: build.selection,
    });

    if (!result.ok) {
      setShareStatus("error");
      setShareError(result.error);
      return;
    }

    setShareStatus("shared");
    await copyShareUrl(`/build/${build.id}`);
  };

  return (
    <article className="min-w-0 rounded-md border border-zinc-200 bg-white p-5 shadow-sm">
      <header>
        <h2 className="break-words text-2xl font-bold tracking-normal text-zinc-950">
          {build.name}
        </h2>
        <p className="mt-2 text-sm text-zinc-600">
          Modifiée le {formatDate(build.updatedAt)}
        </p>
      </header>
      <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
        <div>
          <dt className="font-medium text-zinc-500">Progression</dt>
          <dd className="font-semibold text-zinc-950">{progress.label}</dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">Statut</dt>
          <dd className="font-semibold text-zinc-950">
            {resolution.withdrawnStack
              ? "Stack retirée"
              : resolution.isUnavailable
                ? "indisponible"
                : getResultStatusLabel(result)}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">Prix</dt>
          <dd className="font-semibold text-zinc-950">{priceLabel}</dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">Poids</dt>
          <dd className="font-semibold text-zinc-950">
            {formatBuilderWeight(result.weight.totalGrams)}
          </dd>
        </div>
      </dl>
      {resolution.isPartiallySanitized ? (
        <p className="mt-4 text-sm font-semibold leading-6 text-zinc-800">
          Certains composants ne sont plus disponibles ou compatibles.
        </p>
      ) : null}
      {resolution.withdrawnStack ? (
        <p
          className="mt-4 rounded-md border border-amber-500/40 bg-[var(--byfpv-surface-raised)] p-3 text-sm font-semibold leading-6 text-amber-300"
          role="status"
        >
          Stack retirée — {resolution.withdrawnStack.bundleModel}. Cette
          configuration reste consultable, mais la stack ne peut plus être
          chargée comme nouvelle sélection.
        </p>
      ) : null}
      <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        <button
          type="button"
          disabled={!canUse}
          onClick={handleLoad}
          className="inline-flex min-h-10 items-center justify-center rounded-md border border-zinc-950 px-4 py-2 text-sm font-semibold text-zinc-950 outline-none hover:bg-zinc-950 hover:text-white focus:ring-2 focus:ring-zinc-300 disabled:cursor-not-allowed disabled:border-zinc-200 disabled:bg-zinc-100 disabled:text-zinc-500"
        >
          Charger dans le builder
        </button>
        {sharePath ? (
          <Link
            href={sharePath}
            className="inline-flex min-h-10 items-center justify-center rounded-md border border-zinc-300 px-4 py-2 text-sm font-semibold text-zinc-800 outline-none focus:ring-2 focus:ring-zinc-300"
          >
            Voir le résultat
          </Link>
        ) : (
          <button type="button" disabled className="inline-flex min-h-10 items-center justify-center rounded-md border border-zinc-200 bg-zinc-100 px-4 py-2 text-sm font-semibold text-zinc-500">
            Voir le résultat
          </button>
        )}
        <button
          type="button"
          disabled={!canUse || !canShareBuilderSelection(resolution.sanitizedSelection)}
          onClick={handleCopy}
          className="inline-flex min-h-10 items-center justify-center rounded-md border border-zinc-300 px-4 py-2 text-sm font-semibold text-zinc-800 outline-none focus:ring-2 focus:ring-zinc-300 disabled:cursor-not-allowed disabled:border-zinc-200 disabled:bg-zinc-100 disabled:text-zinc-500"
        >
          Copier le lien
        </button>
        <button
          type="button"
          disabled={!isSignedIn || shareStatus === "pending"}
          onClick={handleShare}
          title={
            isSignedIn
              ? undefined
              : "Connecte-toi pour partager cette configuration."
          }
          className="inline-flex min-h-10 items-center justify-center rounded-md border border-zinc-300 px-4 py-2 text-sm font-semibold text-zinc-800 outline-none focus:ring-2 focus:ring-zinc-300 disabled:cursor-not-allowed disabled:border-zinc-200 disabled:bg-zinc-100 disabled:text-zinc-500"
        >
          Partager
        </button>
        <button
          type="button"
          onClick={() => setIsRenaming(true)}
          className="inline-flex min-h-10 items-center justify-center rounded-md border border-zinc-300 px-4 py-2 text-sm font-semibold text-zinc-800 outline-none focus:ring-2 focus:ring-zinc-300"
        >
          Renommer
        </button>
        <button
          type="button"
          onClick={handleDuplicate}
          className="inline-flex min-h-10 items-center justify-center rounded-md border border-zinc-300 px-4 py-2 text-sm font-semibold text-zinc-800 outline-none focus:ring-2 focus:ring-zinc-300"
        >
          Dupliquer
        </button>
        <button
          type="button"
          onClick={handleDelete}
          className="inline-flex min-h-10 items-center justify-center rounded-md border border-zinc-300 px-4 py-2 text-sm font-semibold text-zinc-800 outline-none focus:ring-2 focus:ring-zinc-300"
        >
          Supprimer
        </button>
      </div>
      <p aria-live="polite" className="mt-3 text-sm font-semibold text-zinc-800">
        {copyStatus === "copied" ? "Lien copié." : null}
        {copyStatus === "manual" ? "Copiez manuellement ce lien." : null}
      </p>
      {duplicateStatus ? (
        <p role="alert" className="mt-3 text-sm font-semibold text-zinc-800">
          {duplicateStatus}
        </p>
      ) : null}
      {shareStatus === "shared" ? (
        <p aria-live="polite" className="mt-3 text-sm font-semibold text-zinc-800">
          Configuration partagée publiquement. Lien copié.
        </p>
      ) : null}
      {shareStatus === "error" ? (
        <p role="alert" className="mt-3 text-sm font-semibold text-zinc-800">
          {shareError}
        </p>
      ) : null}
      {copyStatus === "manual" ? (
        <input
          readOnly
          value={manualShareUrl}
          onFocus={(event) => event.currentTarget.select()}
          className="mt-2 min-h-11 w-full rounded-md border border-zinc-300 px-3 py-2 text-sm text-zinc-950 outline-none focus:ring-2 focus:ring-zinc-300"
          aria-label="Lien à copier manuellement"
        />
      ) : null}
      {isRenaming ? (
        <RenameForm
          initialName={build.name}
          onCancel={() => setIsRenaming(false)}
          onSubmit={(name) => {
            const result = renameBuild(build.id, name);
            if (!result.ok) return result.error;
            setIsRenaming(false);
            return null;
          }}
        />
      ) : null}
    </article>
  );
}

export function SavedBuilderConfigurationsPage({
  catalogs,
  isSignedIn,
}: {
  catalogs: BuilderCatalogs;
  isSignedIn: boolean;
}) {
  const { builds, isHydrated } = useSavedBuilderConfigurations();

  if (!isHydrated) {
    return (
      <main className="byfpv-builder-page px-5 py-8 sm:px-8">
        <section className="mx-auto max-w-6xl">
          <h1 className="text-4xl font-bold tracking-normal text-zinc-950 sm:text-5xl">
            Configurations enregistrées
          </h1>
          <p
            aria-live="polite"
            className="mt-6 rounded-md border border-zinc-200 bg-zinc-50 p-5 text-sm font-semibold leading-6 text-zinc-700"
          >
            Restauration des configurations enregistrées…
          </p>
        </section>
      </main>
    );
  }

  return (
    <main className="byfpv-builder-page px-5 py-8 sm:px-8">
      <section className="byfpv-builder-container flex flex-col gap-8">
        <header className="max-w-3xl">
          <Link
            href="/builder"
            className="text-sm font-semibold text-zinc-700 underline-offset-4 hover:underline focus:outline-none focus:ring-2 focus:ring-zinc-300"
          >
            Retour au builder
          </Link>
          <h1 className="mt-6 text-4xl font-bold tracking-normal text-zinc-950 sm:text-5xl">
            Configurations enregistrées
          </h1>
        </header>
        {builds.length === 0 ? (
          <p className="rounded-md border border-zinc-200 bg-white p-5 text-sm font-semibold text-zinc-700">
            Aucune configuration enregistrée.
          </p>
        ) : (
          <div className="grid gap-5 lg:grid-cols-2">
            {builds.map((build) => (
              <SavedBuildCard
                key={build.id}
                build={build}
                catalogs={catalogs}
                isSignedIn={isSignedIn}
              />
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
