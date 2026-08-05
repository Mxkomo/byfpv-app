"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import {
  createBuilderPublicMarketOfferPath,
  createBuilderPublicMarketOfferTargetKey,
  getExactBuilderPublicMarketOfferPriceCents,
  type BuilderPublicMarketOffer,
} from "../../../features/builder/builder-public-market-offer";
import {
  formatBuilderWeight,
  formatBuilderWeightSummary,
  getBuilderResult,
  applyBuilderPublicMarketOfferPrices,
  type BuilderResultComponentLine,
} from "../../../features/builder/builder-result";
import { formatComponentPrice } from "../../../features/builder/format-component-price";
import { createBuilderComponentDetailPath } from "../builder-component-detail";
import { getCatalogComponentForRoute } from "../builder-selection-adapters";
import { useBuilderSelection } from "../builder-selection-provider";
import {
  canShareBuilderSelection,
  createBuilderSharePath,
  getBuilderResultPathWithoutShareParam,
  resolveBuilderResultSelection,
} from "../builder-selection-share";
import type { BuilderCatalogs } from "../load-builder-catalogs";
import { useSanitizedBuilderSelection } from "../use-sanitized-builder-selection";
import { useBuilderShareCopy } from "../use-builder-share-copy";
import { useSavedBuilderConfigurations } from "../saved-builder-configurations-provider";
import { getSavedBuilderConfigurationNameValidationError } from "../saved-builder-configurations";

function formatNullablePrice(priceCents: number | null) {
  return priceCents === null ? "Prix inconnu" : formatComponentPrice(priceCents);
}

function resolveResultLineOffer({
  line,
  catalogs,
  marketOffers,
}: {
  line: BuilderResultComponentLine;
  catalogs: BuilderCatalogs;
  marketOffers: Record<string, BuilderPublicMarketOffer>;
}) {
  if (line.slug === "fc-esc-stack") {
    const stack = catalogs.fcEscStacks.find(
      (candidate) => candidate.slug === line.componentSlug,
    );
    return stack
      ? (marketOffers[
          createBuilderPublicMarketOfferTargetKey("bundle", stack.id)
        ] ?? null)
      : null;
  }

  const component = getCatalogComponentForRoute(line.slug, catalogs).find(
    (candidate) => candidate.slug === line.componentSlug,
  );
  return component
    ? (marketOffers[
        createBuilderPublicMarketOfferTargetKey("component", component.id)
      ] ?? null)
    : null;
}

export function ResultLineCard({
  line,
  offer,
}: {
  line: BuilderResultComponentLine;
  offer: BuilderPublicMarketOffer | null;
}) {
  const detailPath =
    line.slug === "fc-esc-stack"
      ? `/builder/components/fc-esc-stack/${encodeURIComponent(line.componentSlug)}`
      : createBuilderComponentDetailPath(line.slug, line.componentSlug);
  const offerPath = createBuilderPublicMarketOfferPath(offer);
  const exactOfferPrice = getExactBuilderPublicMarketOfferPriceCents(offer);
  const publicUnitPrice = exactOfferPrice ?? line.unitPriceCents;
  const listingPrice = offer?.scope === "listing" ? offer.priceCents : null;

  return (
    <article className="min-w-0 rounded-md border border-zinc-200 bg-white p-5">
      <header>
        <p className="text-sm font-semibold text-zinc-500">{line.category}</p>
        <h3 className="mt-1 break-words text-lg font-bold tracking-normal text-zinc-950">
          {line.brand} — {line.model}
        </h3>
      </header>
      <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
        <div>
          <dt className="font-medium text-zinc-500">Quantité</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {line.quantity}
          </dd>
        </div>
        {offer?.scope === "listing" ? (
          <div>
            <dt className="font-medium text-zinc-500">Prix de l’annonce</dt>
            <dd className="mt-1 font-semibold text-zinc-950">
              {formatNullablePrice(listingPrice)}
            </dd>
            <p className="mt-1 text-xs leading-5 text-zinc-500">
              Information fournisseur non incluse comme prix exact de cette
              variante.
            </p>
          </div>
        ) : null}
        <div>
          <dt className="font-medium text-zinc-500">Prix unitaire</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {formatNullablePrice(publicUnitPrice)}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">Sous-total prix</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {formatNullablePrice(line.subtotalPriceCents)}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">Poids unitaire</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {formatBuilderWeight(line.unitWeightGrams)}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-zinc-500">Sous-total poids</dt>
          <dd className="mt-1 font-semibold text-zinc-950">
            {formatBuilderWeight(line.subtotalWeightGrams)}
          </dd>
        </div>
      </dl>
      {detailPath ? (
        <Link
          href={detailPath}
          className="mt-4 inline-flex min-h-10 items-center justify-center rounded-md border border-zinc-300 px-4 py-2 text-sm font-semibold text-zinc-800 outline-none transition-colors hover:border-zinc-950 hover:text-zinc-950 focus:ring-2 focus:ring-zinc-300"
        >
          Voir la fiche
        </Link>
      ) : null}
      {offerPath ? (
        <Link
          href={offerPath}
          target="_blank"
          rel="sponsored noopener noreferrer"
          className="ml-0 mt-3 inline-flex min-h-10 items-center justify-center rounded-md bg-[var(--byfpv-accent)] px-4 py-2 text-sm font-semibold text-[var(--byfpv-bg)] outline-none transition-opacity hover:opacity-90 focus:ring-2 focus:ring-[var(--byfpv-accent)] sm:ml-3"
        >
          Voir l’offre
        </Link>
      ) : (
        <p className="mt-3 text-sm font-medium text-zinc-500">
          Aucune offre disponible pour ce marché.
        </p>
      )}
    </article>
  );
}

export function BuilderResultPage({
  catalogs,
  marketOffers = {},
}: {
  catalogs: BuilderCatalogs;
  marketOffers?: Record<string, BuilderPublicMarketOffer>;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { setSelection } = useBuilderSelection();
  const { saveBuild, isHydrated: areSavedBuildsHydrated } =
    useSavedBuilderConfigurations();
  const { selection: localSelection, isReady } =
    useSanitizedBuilderSelection(catalogs);
  const { copyStatus, manualShareUrl, copyShareUrl } = useBuilderShareCopy();
  const [saveName, setSaveName] = useState("");
  const [saveStatus, setSaveStatus] = useState("");

  if (!isReady) {
    return (
      <main className="byfpv-builder-page px-5 py-8 sm:px-8">
        <section className="byfpv-builder-container flex flex-col gap-8">
          <header className="max-w-3xl">
            <Link
              href="/builder"
              className="text-sm font-semibold text-zinc-700 underline-offset-4 hover:underline focus:outline-none focus:ring-2 focus:ring-zinc-300"
            >
              Retour à la configuration
            </Link>
            <h1 className="mt-6 text-4xl font-bold tracking-normal text-zinc-950 sm:text-5xl">
              Résultat
            </h1>
            <p
              aria-live="polite"
              className="mt-6 rounded-md border border-zinc-200 bg-zinc-50 p-5 text-sm font-semibold leading-6 text-zinc-700"
            >
              Restauration de la configuration…
            </p>
          </header>
        </section>
      </main>
    );
  }

  const sharedResolution = resolveBuilderResultSelection({
    localSelection,
    searchParams: new URLSearchParams(searchParams.toString()),
    catalogs,
  });
  const selection = sharedResolution.displayedSelection;
  const baseResult = getBuilderResult(selection, catalogs);
  const resultLineOffers = baseResult.lines.map((line) =>
    resolveResultLineOffer({ line, catalogs, marketOffers }),
  );
  const result = applyBuilderPublicMarketOfferPrices({
    result: baseResult,
    offers: resultLineOffers,
  });
  const availableOfferCount = resultLineOffers.filter((offer) =>
    Boolean(createBuilderPublicMarketOfferPath(offer)),
  ).length;
  const offerCoverageLabel =
    availableOfferCount === result.lines.length && result.lines.length > 0
      ? "Toutes les offres sont disponibles."
      : availableOfferCount === 0
        ? "Aucune offre n’est disponible."
        : "Certaines offres sont indisponibles.";
  const sharePath = createBuilderSharePath(selection);
  const canShare = canShareBuilderSelection(selection) && sharePath !== null;
  const statusLabel =
    result.status === "incomplete"
      ? "Configuration incomplète"
      : result.status === "compatible"
        ? "Compatible"
        : result.status === "missing-data"
          ? "Compatibilité partielle — données manquantes"
          : "Incompatible";

  const handleCopyShareLink = async () => {
    if (!sharePath) {
      return;
    }

    await copyShareUrl(sharePath);
  };

  const handleImportSharedSelection = () => {
    if (sharedResolution.kind !== "shared") {
      return;
    }

    setSelection(sharedResolution.sharedSelection);
    router.push("/builder");
  };

  const handleSaveBuild = () => {
    if (!areSavedBuildsHydrated) {
      setSaveStatus("Restauration des configurations enregistrées…");
      return;
    }

    const validationError =
      getSavedBuilderConfigurationNameValidationError(saveName);

    if (validationError) {
      setSaveStatus(validationError);
      return;
    }

    const result = saveBuild(saveName, selection);

    if (result.ok) {
      setSaveName("");
      setSaveStatus("Configuration enregistrée.");
      return;
    }

    setSaveStatus(result.error);
  };

  return (
    <main className="byfpv-builder-page px-5 py-8 sm:px-8">
      <section className="byfpv-builder-container flex flex-col gap-8">
        <header className="max-w-3xl">
          <Link
            href="/builder"
            className="text-sm font-semibold text-zinc-700 underline-offset-4 hover:underline focus:outline-none focus:ring-2 focus:ring-zinc-300"
          >
            Retour à la configuration
          </Link>
          <h1 className="mt-6 text-4xl font-bold tracking-normal text-zinc-950 sm:text-5xl">
            Résultat
          </h1>
          <p className="mt-5 text-lg leading-8 text-zinc-700">
            Estimation pour un quadricoptère : quatre moteurs et quatre
            hélices.
          </p>
        </header>

        {sharedResolution.kind === "invalid" ? (
          <section
            role="alert"
            className="rounded-md border border-zinc-300 bg-white p-5 text-sm font-semibold leading-6 text-zinc-800"
          >
            Ce lien de configuration est invalide ou n’est plus pris en charge.
          </section>
        ) : null}

        {sharedResolution.kind === "shared" ? (
          <section className="rounded-md border border-zinc-200 bg-zinc-50 p-5">
            <h2 className="text-2xl font-bold tracking-normal text-zinc-950">
              Configuration partagée
            </h2>
            <p className="mt-3 text-sm leading-6 text-zinc-700">
              Cette configuration est prévisualisée sans modifier celle
              enregistrée sur cet appareil.
            </p>
            {sharedResolution.isSanitizedSharedSelection ? (
              <p className="mt-3 text-sm font-semibold leading-6 text-zinc-800">
                Certains composants partagés ne sont plus disponibles ou
                compatibles.
              </p>
            ) : null}
            {sharedResolution.withdrawnStack ? (
              <p
                className="mt-3 rounded-md border border-amber-500/40 bg-[var(--byfpv-surface-raised)] p-3 text-sm font-semibold leading-6 text-amber-300"
                role="status"
              >
                Stack retirée — {sharedResolution.withdrawnStack.bundleModel}.
                Le snapshot historique reste lisible, mais ne peut plus être
                importé dans une nouvelle configuration.
              </p>
            ) : null}
            <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center">
              <button
                type="button"
                disabled={sharedResolution.withdrawnStack !== null}
                onClick={handleImportSharedSelection}
                className="inline-flex min-h-10 items-center justify-center rounded-md border border-zinc-950 px-4 py-2 text-sm font-semibold text-zinc-950 outline-none transition-colors hover:bg-zinc-950 hover:text-white focus:ring-2 focus:ring-zinc-300 disabled:cursor-not-allowed disabled:border-zinc-200 disabled:bg-zinc-100 disabled:text-zinc-500"
              >
                Utiliser cette configuration
              </button>
              <Link
                href={getBuilderResultPathWithoutShareParam()}
                className="inline-flex min-h-10 items-center justify-center rounded-md border border-zinc-300 px-4 py-2 text-sm font-semibold text-zinc-800 outline-none transition-colors hover:border-zinc-950 hover:text-zinc-950 focus:ring-2 focus:ring-zinc-300"
              >
                Voir ma configuration enregistrée
              </Link>
            </div>
          </section>
        ) : null}

        <section className="rounded-md border border-zinc-200 bg-white p-5">
          <h2 className="text-2xl font-bold tracking-normal text-zinc-950">
            Partage
          </h2>
          <p className="mt-3 text-sm leading-6 text-zinc-700">
            Génère un lien de prévisualisation pour cette configuration sans
            modifier la configuration enregistrée d’un autre appareil.
          </p>
          <button
            type="button"
            disabled={!canShare}
            onClick={handleCopyShareLink}
            className="mt-5 inline-flex min-h-10 items-center justify-center rounded-md border border-zinc-950 px-4 py-2 text-sm font-semibold text-zinc-950 outline-none transition-colors hover:bg-zinc-950 hover:text-white focus:ring-2 focus:ring-zinc-300 disabled:cursor-not-allowed disabled:border-zinc-200 disabled:bg-zinc-100 disabled:text-zinc-500"
          >
            Copier le lien de partage
          </button>
          <p aria-live="polite" className="mt-3 text-sm font-semibold text-zinc-800">
            {copyStatus === "copied" ? "Lien copié." : null}
            {copyStatus === "manual" ? "Copiez manuellement ce lien." : null}
          </p>
          {copyStatus === "manual" ? (
            <input
              readOnly
              value={manualShareUrl}
              onFocus={(event) => event.currentTarget.select()}
              className="mt-3 min-h-12 w-full rounded-md border border-zinc-300 px-4 py-2 text-sm text-zinc-950 outline-none focus:border-zinc-950 focus:ring-2 focus:ring-zinc-300"
              aria-label="Lien de partage à copier manuellement"
            />
          ) : null}
        </section>

        <section className="rounded-md border border-zinc-200 bg-white p-5">
          <h2 className="text-2xl font-bold tracking-normal text-zinc-950">
            Enregistrer cette configuration
          </h2>
          {!areSavedBuildsHydrated ? (
            <p
              aria-live="polite"
              className="mt-3 text-sm font-semibold leading-6 text-zinc-700"
            >
              Restauration des configurations enregistrées…
            </p>
          ) : null}
          <div className="mt-4 max-w-xl">
            <label
              htmlFor="saved-build-name"
              className="text-sm font-semibold text-zinc-700"
            >
              Nom de la configuration
            </label>
            <input
              id="saved-build-name"
              value={saveName}
              disabled={!areSavedBuildsHydrated}
              aria-invalid={saveStatus.startsWith("Le nom") ? true : undefined}
              aria-describedby={
                saveStatus.startsWith("Le nom") ? "saved-build-name-status" : undefined
              }
              onChange={(event) => {
                setSaveName(event.target.value);
                if (saveStatus) setSaveStatus("");
              }}
              className="mt-2 min-h-12 w-full rounded-md border border-zinc-300 px-4 py-2 text-base text-zinc-950 outline-none focus:border-zinc-950 focus:ring-2 focus:ring-zinc-300"
            />
          </div>
          <button
            type="button"
            disabled={!areSavedBuildsHydrated || !canShareBuilderSelection(selection)}
            onClick={handleSaveBuild}
            className="mt-4 inline-flex min-h-10 items-center justify-center rounded-md border border-zinc-950 px-4 py-2 text-sm font-semibold text-zinc-950 outline-none transition-colors hover:bg-zinc-950 hover:text-white focus:ring-2 focus:ring-zinc-300 disabled:cursor-not-allowed disabled:border-zinc-200 disabled:bg-zinc-100 disabled:text-zinc-500"
          >
            Enregistrer
          </button>
          <p
            id="saved-build-name-status"
            role={saveStatus.startsWith("Le nom") ? "alert" : undefined}
            aria-live="polite"
            className="mt-3 text-sm font-semibold text-zinc-800"
          >
            {saveStatus}
          </p>
          <Link
            href="/builder/saved"
            className="mt-3 inline-flex text-sm font-semibold text-zinc-700 underline-offset-4 hover:underline focus:outline-none focus:ring-2 focus:ring-zinc-300"
          >
            Voir les configurations enregistrées
          </Link>
        </section>

        {result.status === "incomplete" ? (
          <section className="rounded-md border border-zinc-200 bg-white p-5">
            <h2 className="text-2xl font-bold tracking-normal text-zinc-950">
              Configuration incomplète
            </h2>
            <p className="mt-3 text-sm leading-6 text-zinc-700">
              Termine les sélections suivantes avant de lire un verdict global.
            </p>
            <ul className="mt-4 list-disc space-y-2 pl-5 text-sm leading-6 text-zinc-700">
              {result.missingComponents.map((component) => (
                <li key={component}>{component}</li>
              ))}
            </ul>
          </section>
        ) : (
          <>
            <section className="grid gap-4 lg:grid-cols-3">
              <article className="min-w-0 rounded-md border border-zinc-200 bg-white p-5">
                <h2 className="text-xl font-bold tracking-normal text-zinc-950">
                  Compatibilité
                </h2>
                <p className="mt-3 text-sm font-semibold text-zinc-800">
                  {statusLabel}
                </p>
              </article>
              <article className="min-w-0 rounded-md border border-zinc-200 bg-white p-5">
                <h2 className="text-xl font-bold tracking-normal text-zinc-950">
                  Poids total
                </h2>
                <p className="mt-3 text-sm font-semibold text-zinc-800">
                  {formatBuilderWeightSummary(result.weight)}
                </p>
              </article>
              <article className="min-w-0 rounded-md border border-zinc-200 bg-white p-5">
                <h2 className="text-xl font-bold tracking-normal text-zinc-950">
                  {result.price.totalCents === null
                    ? "Prix total"
                    : result.price.isExact
                      ? "Prix total exact"
                      : "Prix total informatif"}
                </h2>
                <p className="mt-3 text-sm font-semibold text-zinc-800">
                  {formatNullablePrice(result.price.totalCents)}
                </p>
                {result.price.totalCents !== null && !result.price.isExact ? (
                  <p className="mt-2 text-sm leading-6 text-zinc-600">
                    Basé sur les prix d’annonce fournisseur, pas sur le prix
                    exact de la variante commandée
                    {result.price.exactSubtotalCents > 0
                      ? ` (dont ${formatComponentPrice(result.price.exactSubtotalCents)} au prix exact)`
                      : ""}
                    .
                  </p>
                ) : null}
                {result.price.unavailableCategories.length > 0 ? (
                  <p className="mt-2 text-sm leading-6 text-zinc-600">
                    Exclu du total, aucune offre disponible :{" "}
                    {result.price.unavailableCategories.join(", ")}.
                  </p>
                ) : null}
              </article>
            </section>

            <section>
              <h2 className="text-2xl font-bold tracking-normal text-zinc-950">
                Contrôles de compatibilité
              </h2>
              <div className="mt-4 grid gap-4 md:grid-cols-2">
                {result.compatibilityChecks.map((check) => (
                  <article
                    key={check.id}
                    className="min-w-0 rounded-md border border-zinc-200 bg-white p-5"
                  >
                    <h3 className="break-words text-lg font-bold tracking-normal text-zinc-950">
                      {check.label}
                    </h3>
                    <p
                      className={`mt-2 inline-flex rounded-md px-2 py-1 text-sm font-semibold ${
                        check.compatibilityStatus === "compatible"
                          ? "bg-[var(--byfpv-surface-raised)] text-[var(--byfpv-success)]"
                          : check.compatibilityStatus === "missing-data"
                            ? "bg-[var(--byfpv-surface-raised)] text-amber-400"
                            : "bg-[var(--byfpv-surface-raised)] text-[var(--byfpv-danger)]"
                      }`}
                    >
                      {check.compatibilityStatus === "compatible"
                        ? "Compatible"
                        : check.compatibilityStatus === "missing-data"
                          ? "Compatibilité partielle — données manquantes"
                          : "Incompatible"}
                    </p>
                    {check.reasons.length > 0 ? (
                      <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-6 text-zinc-700">
                        {check.reasons.map((reason) => (
                          <li key={reason} className="break-words">
                            {reason}
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </article>
                ))}
              </div>
            </section>

            <section>
              <h2 className="text-2xl font-bold tracking-normal text-zinc-950">
                Détail des composants
              </h2>
              <p className="mt-2 text-sm font-semibold text-zinc-700">
                {offerCoverageLabel}
              </p>
              <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {result.lines.map((line, index) => (
                  <ResultLineCard
                    key={line.slug}
                    line={line}
                    offer={resultLineOffers[index] ?? null}
                  />
                ))}
              </div>
            </section>
          </>
        )}
      </section>
    </main>
  );
}
