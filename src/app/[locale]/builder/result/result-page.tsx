"use client";

import { Link } from "../../../../i18n/navigation";
import { useSearchParams } from "next/navigation";
import { useRouter } from "../../../../i18n/navigation";
import { useState } from "react";
import {
  createBuilderPublicMarketOfferPath,
  getExactBuilderPublicMarketOfferPriceCents,
  type BuilderPublicMarketOffer,
} from "../../../../features/builder/builder-public-market-offer";
import {
  formatBuilderWeight,
  formatBuilderWeightSummary,
  getBuilderResult,
  applyBuilderPublicMarketOfferPrices,
  type BuilderResultComponentLine,
} from "../../../../features/builder/builder-result";
import { formatComponentPrice } from "../../../../features/builder/format-component-price";
import { createBuilderComponentDetailPath } from "../builder-component-detail";
import { resolveBuilderResultLineOffer } from "../builder-selection-adapters";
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

const SECONDARY_BUTTON_CLASSNAME =
  "inline-flex min-h-10 items-center justify-center rounded-md border border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] px-4 py-2 text-sm font-semibold !text-[var(--byfpv-text)] transition-colors hover:border-[var(--byfpv-accent)] hover:!text-[var(--byfpv-accent)] disabled:cursor-not-allowed disabled:!text-[var(--byfpv-muted)] disabled:opacity-50 disabled:hover:border-[var(--byfpv-border)] disabled:hover:!text-[var(--byfpv-muted)]";
const PANEL_CLASSNAME =
  "rounded-md border border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] p-5";

function formatNullablePrice(priceCents: number | null) {
  return priceCents === null ? "Prix inconnu" : formatComponentPrice(priceCents);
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
    <article className={`min-w-0 ${PANEL_CLASSNAME}`}>
      <header>
        <p className="text-sm font-semibold text-[var(--byfpv-muted)]">
          {line.category}
        </p>
        <h3 className="mt-1 break-words text-lg font-bold tracking-normal text-[var(--byfpv-text)]">
          {line.brand} — {line.model}
        </h3>
      </header>
      <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
        <div>
          <dt className="font-medium text-[var(--byfpv-muted)]">Quantité</dt>
          <dd className="mt-1 font-semibold text-[var(--byfpv-text)]">
            {line.quantity}
          </dd>
        </div>
        {offer?.scope === "listing" ? (
          <div>
            <dt className="font-medium text-[var(--byfpv-muted)]">
              Prix de l’annonce
            </dt>
            <dd className="mt-1 font-semibold text-[var(--byfpv-text)]">
              {formatNullablePrice(listingPrice)}
            </dd>
            <p className="mt-1 text-xs leading-5 text-[var(--byfpv-muted)]">
              Information fournisseur non incluse comme prix exact de cette
              variante.
            </p>
          </div>
        ) : null}
        <div>
          <dt className="font-medium text-[var(--byfpv-muted)]">Prix unitaire</dt>
          <dd className="mt-1 font-semibold text-[var(--byfpv-text)]">
            {formatNullablePrice(publicUnitPrice)}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-[var(--byfpv-muted)]">Sous-total prix</dt>
          <dd className="mt-1 font-semibold text-[var(--byfpv-text)]">
            {formatNullablePrice(line.subtotalPriceCents)}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-[var(--byfpv-muted)]">Poids unitaire</dt>
          <dd className="mt-1 font-semibold text-[var(--byfpv-text)]">
            {formatBuilderWeight(line.unitWeightGrams)}
          </dd>
        </div>
        <div>
          <dt className="font-medium text-[var(--byfpv-muted)]">
            Sous-total poids
          </dt>
          <dd className="mt-1 font-semibold text-[var(--byfpv-text)]">
            {formatBuilderWeight(line.subtotalWeightGrams)}
          </dd>
        </div>
      </dl>
      {detailPath ? (
        <Link href={detailPath} className={`mt-4 ${SECONDARY_BUTTON_CLASSNAME}`}>
          Voir la fiche
        </Link>
      ) : null}
      {offerPath ? (
        <Link
          href={offerPath}
          target="_blank"
          rel="sponsored noopener noreferrer"
          className="byfpv-accent-button ml-0 mt-3 inline-flex min-h-10 items-center justify-center px-4 text-sm sm:ml-3"
        >
          Voir l’offre
        </Link>
      ) : (
        <p className="mt-3 text-sm font-medium text-[var(--byfpv-muted)]">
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
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--byfpv-text)] underline-offset-4 hover:text-[var(--byfpv-accent)] hover:underline"
            >
              <span aria-hidden="true">←</span> Retour à la configuration
            </Link>
            <h1 className="mt-6 text-4xl font-bold tracking-normal text-[var(--byfpv-text)] sm:text-5xl">
              Résultat
            </h1>
            <p aria-live="polite" className={`mt-6 text-sm font-semibold leading-6 text-[var(--byfpv-muted)] ${PANEL_CLASSNAME}`}>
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
    resolveBuilderResultLineOffer({ line, catalogs, marketOffers }),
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
            className="inline-flex items-center gap-1.5 text-sm font-semibold !text-[var(--byfpv-text)] underline-offset-4 hover:!text-[var(--byfpv-accent)] hover:underline"
          >
            <span aria-hidden="true">←</span> Retour à la configuration
          </Link>
          <h1 className="mt-6 text-4xl font-bold tracking-normal text-[var(--byfpv-text)] sm:text-5xl">
            Résultat
          </h1>
          <p className="mt-5 text-lg leading-8 text-[var(--byfpv-muted)]">
            Estimation pour un quadricoptère : quatre moteurs et quatre
            hélices.
          </p>
        </header>

        {sharedResolution.kind === "invalid" ? (
          <section role="alert" className={`text-sm font-semibold leading-6 text-[var(--byfpv-text)] ${PANEL_CLASSNAME}`}>
            Ce lien de configuration est invalide ou n’est plus pris en charge.
          </section>
        ) : null}

        {sharedResolution.kind === "shared" ? (
          <section className={PANEL_CLASSNAME}>
            <h2 className="text-2xl font-bold tracking-normal text-[var(--byfpv-text)]">
              Configuration partagée
            </h2>
            <p className="mt-3 text-sm leading-6 text-[var(--byfpv-muted)]">
              Cette configuration est prévisualisée sans modifier celle
              enregistrée sur cet appareil.
            </p>
            {sharedResolution.isSanitizedSharedSelection ? (
              <p className="mt-3 text-sm font-semibold leading-6 text-[var(--byfpv-text)]">
                Certains composants partagés ne sont plus disponibles ou
                compatibles.
              </p>
            ) : null}
            {sharedResolution.withdrawnStack ? (
              <p
                className="mt-3 rounded-md border border-amber-500/40 bg-[var(--byfpv-surface)] p-3 text-sm font-semibold leading-6 text-amber-300"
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
                className="byfpv-accent-button inline-flex min-h-10 items-center justify-center px-4 text-sm"
              >
                Utiliser cette configuration
              </button>
              <Link
                href={getBuilderResultPathWithoutShareParam()}
                className={SECONDARY_BUTTON_CLASSNAME}
              >
                Voir ma configuration enregistrée
              </Link>
            </div>
          </section>
        ) : null}

        <section className={PANEL_CLASSNAME}>
          <h2 className="text-2xl font-bold tracking-normal text-[var(--byfpv-text)]">
            Partage
          </h2>
          <p className="mt-3 text-sm leading-6 text-[var(--byfpv-muted)]">
            Génère un lien de prévisualisation pour cette configuration sans
            modifier la configuration enregistrée d’un autre appareil.
          </p>
          <button
            type="button"
            disabled={!canShare}
            onClick={handleCopyShareLink}
            className="byfpv-accent-button mt-5 inline-flex min-h-10 items-center justify-center px-4 text-sm"
          >
            Copier le lien de partage
          </button>
          <p aria-live="polite" className="mt-3 text-sm font-semibold text-[var(--byfpv-text)]">
            {copyStatus === "copied" ? "Lien copié." : null}
            {copyStatus === "manual" ? "Copiez manuellement ce lien." : null}
          </p>
          {copyStatus === "manual" ? (
            <input
              readOnly
              value={manualShareUrl}
              onFocus={(event) => event.currentTarget.select()}
              className="mt-3 min-h-12 w-full rounded-md !border-[#444444] !bg-[#333333] !text-white px-4 py-2 text-sm outline-none focus:border-[var(--byfpv-accent)]"
              aria-label="Lien de partage à copier manuellement"
            />
          ) : null}
        </section>

        <section className={PANEL_CLASSNAME}>
          <h2 className="text-2xl font-bold tracking-normal text-[var(--byfpv-text)]">
            Enregistrer cette configuration
          </h2>
          {!areSavedBuildsHydrated ? (
            <p aria-live="polite" className="mt-3 text-sm font-semibold leading-6 text-[var(--byfpv-muted)]">
              Restauration des configurations enregistrées…
            </p>
          ) : null}
          <div className="mt-4 max-w-xl">
            <label
              htmlFor="saved-build-name"
              className="text-sm font-semibold text-[var(--byfpv-muted)]"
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
              className="mt-2 min-h-12 w-full rounded-md !border-[#444444] !bg-[#333333] !text-white px-4 py-2 text-base outline-none focus:border-[var(--byfpv-accent)] disabled:cursor-not-allowed disabled:opacity-50"
            />
          </div>
          <button
            type="button"
            disabled={!areSavedBuildsHydrated || !canShareBuilderSelection(selection)}
            onClick={handleSaveBuild}
            className="byfpv-accent-button mt-4 inline-flex min-h-10 items-center justify-center px-4 text-sm"
          >
            Enregistrer
          </button>
          <p
            id="saved-build-name-status"
            role={saveStatus.startsWith("Le nom") ? "alert" : undefined}
            aria-live="polite"
            className="mt-3 text-sm font-semibold text-[var(--byfpv-text)]"
          >
            {saveStatus}
          </p>
          <Link
            href="/builder/saved"
            className="mt-3 inline-flex text-sm font-semibold !text-[var(--byfpv-accent)] underline-offset-4 hover:underline"
          >
            Voir les configurations enregistrées
          </Link>
        </section>

        {result.status === "incomplete" ? (
          <section className={PANEL_CLASSNAME}>
            <h2 className="text-2xl font-bold tracking-normal text-[var(--byfpv-text)]">
              Configuration incomplète
            </h2>
            <p className="mt-3 text-sm leading-6 text-[var(--byfpv-muted)]">
              Termine les sélections suivantes avant de lire un verdict global.
            </p>
            <ul className="mt-4 list-disc space-y-2 pl-5 text-sm leading-6 text-[var(--byfpv-muted)]">
              {result.missingComponents.map((component) => (
                <li key={component}>{component}</li>
              ))}
            </ul>
          </section>
        ) : (
          <>
            <section className="grid gap-4 lg:grid-cols-3">
              <article className={`min-w-0 ${PANEL_CLASSNAME}`}>
                <h2 className="text-xl font-bold tracking-normal text-[var(--byfpv-text)]">
                  Compatibilité
                </h2>
                <p className="mt-3 text-sm font-semibold text-[var(--byfpv-text)]">
                  {statusLabel}
                </p>
              </article>
              <article className={`min-w-0 ${PANEL_CLASSNAME}`}>
                <h2 className="text-xl font-bold tracking-normal text-[var(--byfpv-text)]">
                  Poids total
                </h2>
                <p className="mt-3 text-sm font-semibold text-[var(--byfpv-text)]">
                  {formatBuilderWeightSummary(result.weight)}
                </p>
              </article>
              <article className={`min-w-0 ${PANEL_CLASSNAME}`}>
                <h2 className="text-xl font-bold tracking-normal text-[var(--byfpv-text)]">
                  {result.price.totalCents === null
                    ? "Prix total"
                    : result.price.isExact
                      ? "Prix total exact"
                      : "Prix total informatif"}
                </h2>
                <p className="mt-3 text-sm font-semibold text-[var(--byfpv-text)]">
                  {formatNullablePrice(result.price.totalCents)}
                </p>
                {result.price.totalCents !== null && !result.price.isExact ? (
                  <p className="mt-2 text-sm leading-6 text-[var(--byfpv-muted)]">
                    Basé sur les prix d’annonce fournisseur, pas sur le prix
                    exact de la variante commandée
                    {result.price.exactSubtotalCents > 0
                      ? ` (dont ${formatComponentPrice(result.price.exactSubtotalCents)} au prix exact)`
                      : ""}
                    .
                  </p>
                ) : null}
                {result.price.unavailableCategories.length > 0 ? (
                  <p className="mt-2 text-sm leading-6 text-[var(--byfpv-muted)]">
                    Exclu du total, aucune offre disponible :{" "}
                    {result.price.unavailableCategories.join(", ")}.
                  </p>
                ) : null}
              </article>
            </section>

            <section>
              <h2 className="text-2xl font-bold tracking-normal text-[var(--byfpv-text)]">
                Contrôles de compatibilité
              </h2>
              <div className="mt-4 grid gap-4 md:grid-cols-2">
                {result.compatibilityChecks.map((check) => (
                  <article key={check.id} className={`min-w-0 ${PANEL_CLASSNAME}`}>
                    <h3 className="break-words text-lg font-bold tracking-normal text-[var(--byfpv-text)]">
                      {check.label}
                    </h3>
                    <p
                      className={`mt-2 inline-flex rounded-md px-2 py-1 text-sm font-semibold ${
                        check.compatibilityStatus === "compatible"
                          ? "bg-[var(--byfpv-surface)] text-[var(--byfpv-success)]"
                          : check.compatibilityStatus === "warning" ||
                              check.compatibilityStatus === "missing-data"
                            ? "bg-[var(--byfpv-surface)] text-amber-400"
                            : "bg-[var(--byfpv-surface)] text-[var(--byfpv-danger)]"
                      }`}
                    >
                      {check.compatibilityStatus === "compatible"
                        ? "Compatible"
                        : check.compatibilityStatus === "warning"
                          ? "Compatible — à vérifier"
                          : check.compatibilityStatus === "missing-data"
                            ? "Compatibilité partielle — données manquantes"
                            : "Incompatible"}
                    </p>
                    {check.reasons.length > 0 ? (
                      <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-6 text-[var(--byfpv-muted)]">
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
              <h2 className="text-2xl font-bold tracking-normal text-[var(--byfpv-text)]">
                Détail des composants
              </h2>
              <p className="mt-2 text-sm font-semibold text-[var(--byfpv-muted)]">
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
