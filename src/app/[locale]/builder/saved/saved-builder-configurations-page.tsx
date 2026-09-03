"use client";

import { Link } from "../../../../i18n/navigation";
import { useRouter } from "../../../../i18n/navigation";
import { useId, useState } from "react";
import {
  applyBuilderPublicMarketOfferPrices,
  formatBuilderWeightSummary,
  getBuilderResult,
} from "@/features/builder/builder-result";
import { formatComponentPrice } from "@/features/builder/format-component-price";
import type { BuilderPublicMarketOffer } from "@/features/builder/builder-public-market-offer";
import { useBuilderSelection } from "../builder-selection-provider";
import { resolveBuilderResultLineOffer } from "../builder-selection-adapters";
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

const PANEL_CLASSNAME =
  "rounded-md border border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] p-5";
const SECONDARY_BUTTON_CLASSNAME =
  "inline-flex min-h-10 items-center justify-center rounded-md border border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] px-4 py-2 text-sm font-semibold !text-[var(--byfpv-text)] transition-colors hover:border-[var(--byfpv-accent)] hover:!text-[var(--byfpv-accent)] disabled:cursor-not-allowed disabled:!text-[var(--byfpv-muted)] disabled:opacity-50 disabled:hover:border-[var(--byfpv-border)] disabled:hover:!text-[var(--byfpv-muted)]";
const DESTRUCTIVE_BUTTON_CLASSNAME =
  "inline-flex min-h-10 items-center justify-center rounded-md border border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] px-4 py-2 text-sm font-semibold text-[var(--byfpv-danger)] transition-colors hover:border-[var(--byfpv-danger)]";
const INPUT_CLASSNAME =
  "w-full rounded-md !border-[#444444] !bg-[#333333] !text-white px-3 py-2 outline-none focus:border-[var(--byfpv-accent)]";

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
    <div className={`mt-4 ${PANEL_CLASSNAME}`}>
      <label className="text-sm font-semibold text-[var(--byfpv-muted)]">
        Nouveau nom
        <input
          value={name}
          onChange={(event) => {
            setName(event.target.value);
            if (error) setError("");
          }}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          className={`mt-2 min-h-11 text-base ${INPUT_CLASSNAME}`}
        />
      </label>
      {error ? (
        <p id={errorId} role="alert" className="mt-2 text-sm font-semibold text-[var(--byfpv-danger)]">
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
          className="byfpv-accent-button inline-flex min-h-10 items-center justify-center px-4 text-sm"
        >
          Enregistrer le nom
        </button>
        <button type="button" onClick={onCancel} className={SECONDARY_BUTTON_CLASSNAME}>
          Annuler
        </button>
      </div>
    </div>
  );
}

function SavedBuildCard({
  build,
  catalogs,
  marketOffers,
  isSignedIn,
}: {
  build: SavedBuilderConfiguration;
  catalogs: BuilderCatalogs;
  marketOffers: Record<string, BuilderPublicMarketOffer>;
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
  const baseResult = getBuilderResult(resolution.sanitizedSelection, catalogs);
  const resultLineOffers = baseResult.lines.map((line) =>
    resolveBuilderResultLineOffer({ line, catalogs, marketOffers }),
  );
  const result = applyBuilderPublicMarketOfferPrices({
    result: baseResult,
    offers: resultLineOffers,
  });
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
    <article className={`min-w-0 shadow-sm ${PANEL_CLASSNAME}`}>
      <header>
        <h2 className="break-words text-2xl font-bold tracking-normal text-[var(--byfpv-text)]">
          {build.name}
        </h2>
        <p className="mt-2 text-sm text-[var(--byfpv-muted)]">
          Modifiée le {formatDate(build.updatedAt)}
        </p>
      </header>
      <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
        <div>
          <dt className="font-medium text-[var(--byfpv-muted)]">Progression</dt>
          <dd className="font-semibold text-[var(--byfpv-text)]">{progress.label}</dd>
        </div>
        <div>
          <dt className="font-medium text-[var(--byfpv-muted)]">Statut</dt>
          <dd className="font-semibold text-[var(--byfpv-text)]">
            {resolution.withdrawnStack
              ? "Stack retirée"
              : resolution.isUnavailable
                ? "indisponible"
                : getResultStatusLabel(result)}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-[var(--byfpv-muted)]">Prix</dt>
          <dd className="font-semibold text-[var(--byfpv-text)]">{priceLabel}</dd>
        </div>
        <div>
          <dt className="font-medium text-[var(--byfpv-muted)]">Poids</dt>
          <dd className="font-semibold text-[var(--byfpv-text)]">
            {formatBuilderWeightSummary(result.weight)}
          </dd>
        </div>
      </dl>
      {resolution.isPartiallySanitized ? (
        <p className="mt-4 text-sm font-semibold leading-6 text-[var(--byfpv-text)]">
          Certains composants ne sont plus disponibles ou compatibles.
        </p>
      ) : null}
      {resolution.withdrawnStack ? (
        <p
          className="mt-4 rounded-md border border-amber-500/40 bg-[var(--byfpv-surface)] p-3 text-sm font-semibold leading-6 text-amber-300"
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
          className="byfpv-accent-button inline-flex min-h-10 items-center justify-center px-4 text-sm"
        >
          Charger dans le builder
        </button>
        {sharePath ? (
          <Link href={sharePath} className={SECONDARY_BUTTON_CLASSNAME}>
            Voir le résultat
          </Link>
        ) : (
          <button type="button" disabled className={SECONDARY_BUTTON_CLASSNAME}>
            Voir le résultat
          </button>
        )}
        <div className="flex flex-col gap-1">
          <button
            type="button"
            disabled={!canUse || !canShareBuilderSelection(resolution.sanitizedSelection)}
            onClick={handleCopy}
            className={SECONDARY_BUTTON_CLASSNAME}
          >
            Copier le lien actuel
          </button>
          <p className="max-w-[220px] text-xs leading-5 text-[var(--byfpv-muted)]">
            Lien privé, visible uniquement sur cet appareil.
          </p>
        </div>
        <div className="flex flex-col gap-1">
          <button
            type="button"
            disabled={!isSignedIn || shareStatus === "pending"}
            onClick={handleShare}
            title={
              isSignedIn
                ? undefined
                : "Connecte-toi pour partager cette configuration."
            }
            className={SECONDARY_BUTTON_CLASSNAME}
          >
            Créer un lien public
          </button>
          <p className="max-w-[220px] text-xs leading-5 text-[var(--byfpv-muted)]">
            Accessible à tous via une URL permanente.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setIsRenaming(true)}
          className={SECONDARY_BUTTON_CLASSNAME}
        >
          Renommer
        </button>
        <button type="button" onClick={handleDuplicate} className={SECONDARY_BUTTON_CLASSNAME}>
          Dupliquer
        </button>
        <button type="button" onClick={handleDelete} className={DESTRUCTIVE_BUTTON_CLASSNAME}>
          Supprimer
        </button>
      </div>
      <p aria-live="polite" className="mt-3 text-sm font-semibold text-[var(--byfpv-text)]">
        {copyStatus === "copied" ? "Lien copié." : null}
        {copyStatus === "manual" ? "Copiez manuellement ce lien." : null}
      </p>
      {duplicateStatus ? (
        <p role="alert" className="mt-3 text-sm font-semibold text-[var(--byfpv-text)]">
          {duplicateStatus}
        </p>
      ) : null}
      {shareStatus === "shared" ? (
        <p aria-live="polite" className="mt-3 text-sm font-semibold text-[var(--byfpv-text)]">
          Configuration partagée publiquement. Lien copié.
        </p>
      ) : null}
      {shareStatus === "error" ? (
        <p role="alert" className="mt-3 text-sm font-semibold text-[var(--byfpv-danger)]">
          {shareError}
        </p>
      ) : null}
      {copyStatus === "manual" ? (
        <input
          readOnly
          value={manualShareUrl}
          onFocus={(event) => event.currentTarget.select()}
          className={`mt-2 min-h-11 text-sm ${INPUT_CLASSNAME}`}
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
  marketOffers,
  isSignedIn,
  username,
}: {
  catalogs: BuilderCatalogs;
  marketOffers: Record<string, BuilderPublicMarketOffer>;
  isSignedIn: boolean;
  username: string | null;
}) {
  const { builds, isHydrated } = useSavedBuilderConfigurations();

  if (!isHydrated) {
    return (
      <main className="byfpv-builder-page px-5 py-8 sm:px-8">
        <section className="mx-auto max-w-6xl">
          <h1 className="text-4xl font-bold tracking-normal text-[var(--byfpv-text)] sm:text-5xl">
            Configurations enregistrées
          </h1>
          <p aria-live="polite" className={`mt-6 text-sm font-semibold leading-6 text-[var(--byfpv-muted)] ${PANEL_CLASSNAME}`}>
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
            className="inline-flex items-center gap-1.5 text-sm font-semibold !text-[var(--byfpv-text)] underline-offset-4 hover:!text-[var(--byfpv-accent)] hover:underline"
          >
            <span aria-hidden="true">←</span> Retour au builder
          </Link>
          <h1 className="mt-6 text-4xl font-bold tracking-normal text-[var(--byfpv-text)] sm:text-5xl">
            Configurations enregistrées
          </h1>
          {username ? (
            <p className="mt-2 text-sm font-semibold text-[var(--byfpv-muted)]">
              Bonjour {username}
            </p>
          ) : null}
        </header>
        {builds.length === 0 ? (
          <p className={`text-sm font-semibold text-[var(--byfpv-muted)] ${PANEL_CLASSNAME}`}>
            Aucune configuration enregistrée.
          </p>
        ) : (
          <div className="grid gap-5 lg:grid-cols-2">
            {builds.map((build) => (
              <SavedBuildCard
                key={build.id}
                build={build}
                catalogs={catalogs}
                marketOffers={marketOffers}
                isSignedIn={isSignedIn}
              />
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
