"use client";

import Link from "next/link";
import {
  getBuilderDashboardResultCardState,
  getBuilderDashboardSlotStates,
  getBuilderSelectionProgress,
} from "./builder-dashboard-state";
import { useBuilderSelection } from "./builder-selection-provider";
import type { BuilderCatalogs } from "./load-builder-catalogs";
import { useSanitizedBuilderSelection } from "./use-sanitized-builder-selection";

export function BuilderDashboard({ catalogs }: { catalogs: BuilderCatalogs }) {
  const { resetSelection } = useBuilderSelection();
  const { selection, isReady } = useSanitizedBuilderSelection(catalogs);

  if (!isReady) {
    return (
      <main className="byfpv-builder-page px-5 py-8 sm:px-8">
        <section className="byfpv-builder-container flex flex-col gap-8">
          <header className="max-w-3xl">
            <p className="mb-4 text-sm font-semibold uppercase text-[var(--byfpv-muted)]">
              Configurateur FPV
            </p>
            <h1 className="text-[34px] font-bold tracking-normal text-[var(--byfpv-text)]">
              Construire une configuration composant par composant
            </h1>
            <p
              aria-live="polite"
              className="byfpv-builder-panel mt-6 p-5 text-sm font-semibold leading-6 text-[var(--byfpv-muted)]"
            >
              Restauration de la configuration…
            </p>
          </header>
        </section>
      </main>
    );
  }

  const progress = getBuilderSelectionProgress(selection);
  const slotStates = getBuilderDashboardSlotStates({ selection, catalogs });
  const resultCard = getBuilderDashboardResultCardState({
    selection,
    catalogs,
  });

  const handleReset = () => {
    if (window.confirm("Réinitialiser les composants sélectionnés ?")) {
      resetSelection();
    }
  };

  return (
    <main
      className="byfpv-builder-page px-5 py-8 sm:px-8"
      data-testid="byfpv-configurator-shell"
    >
      <section className="byfpv-builder-container grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0">
          <header className="max-w-3xl">
            <h1 className="text-[30px] font-bold leading-tight tracking-normal text-[var(--byfpv-text)] sm:text-[34px]">
              Construis ton drone FPV
            </h1>
            <p className="mt-2 text-base leading-7 text-[var(--byfpv-muted)]">
              Choisis des composants compatibles. ByFPV vérifie les contraintes
              techniques au fil de la configuration.
            </p>
          </header>

          <div
            aria-label="Type de build"
            className="mt-6 inline-flex max-w-full gap-1 overflow-x-auto rounded-xl bg-[var(--byfpv-surface)] p-1.5 text-[13px]"
          >
            <span className="whitespace-nowrap rounded-lg bg-[var(--byfpv-surface-raised)] px-3 py-2.5 font-semibold text-[var(--byfpv-text)]">
              5&quot; Freestyle
            </span>
            {["Cinematic", "Long range", "Racing"].map((mode) => (
              <span
                key={mode}
                aria-disabled="true"
                className="whitespace-nowrap px-3 py-2.5 text-[var(--byfpv-muted)] opacity-60"
              >
                {mode}
              </span>
            ))}
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex min-h-10 items-center justify-center rounded-[10px] border border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] px-4 py-2 text-sm font-semibold text-[var(--byfpv-text)]"
            >
              Réinitialiser
            </button>
            <Link
              href="/builder/catalog"
              className="inline-flex min-h-10 items-center justify-center rounded-[10px] border border-[var(--byfpv-border)] px-4 py-2 text-sm font-semibold text-[var(--byfpv-muted)] hover:text-[var(--byfpv-text)]"
            >
              Catalogue
            </Link>
            <Link
              href="/builder/compare"
              className="inline-flex min-h-10 items-center justify-center rounded-[10px] border border-[var(--byfpv-border)] px-4 py-2 text-sm font-semibold text-[var(--byfpv-muted)] hover:text-[var(--byfpv-text)]"
            >
              Comparer
            </Link>
          </div>

          <div className="mt-6 grid gap-4">
          {slotStates.map((slot) => (
            <article
              key={slot.category.slug}
              className="byfpv-builder-card group flex min-h-[84px] min-w-0 items-center gap-4 p-[18px] transition-colors"
            >
              <span className="flex size-10 shrink-0 items-center justify-center rounded-[10px] bg-[var(--byfpv-surface-raised)] text-xs font-bold text-[var(--byfpv-accent)]">
                {String(slot.category.position).padStart(2, "0")}
              </span>
              <div className="min-w-0 flex-1">
                <h2 className="truncate text-[15px] font-semibold text-[var(--byfpv-text)]">
                  {slot.category.title}
                </h2>
                <p className="mt-1 truncate text-[13px] text-[var(--byfpv-muted)]">
                  {slot.value === "Aucune sélection"
                    ? slot.message ?? "Choisir un composant"
                    : slot.value}
                </p>
              </div>
              <span
                className={`shrink-0 rounded-full px-2.5 py-2 text-xs font-semibold ${
                  slot.status === "Sélectionné"
                    ? "bg-[var(--byfpv-surface-raised)] text-[var(--byfpv-success)]"
                    : slot.status === "Désactivé"
                      ? "bg-[var(--byfpv-bg)] text-[var(--byfpv-muted)] opacity-60"
                      : "bg-[var(--byfpv-bg)] text-[var(--byfpv-muted)]"
                }`}
              >
                {slot.status === "À sélectionner" ? "Requis" : slot.status}
              </span>
              {slot.href ? (
                <Link
                  href={slot.href}
                  aria-label={`${slot.actionLabel} : ${slot.category.title}`}
                  className="flex size-10 shrink-0 items-center justify-center rounded-lg text-2xl text-[var(--byfpv-muted)] hover:bg-[var(--byfpv-surface-raised)] hover:text-[var(--byfpv-text)]"
                >
                  ›
                </Link>
              ) : (
                <span className="w-10 shrink-0 text-center text-[var(--byfpv-muted)] opacity-30">
                  —
                </span>
              )}
            </article>
          ))}
          </div>
        </div>

        <aside className="byfpv-builder-panel p-[22px] lg:sticky lg:top-6">
          <h2 className="text-[21px] font-bold text-[var(--byfpv-text)]">
            Résumé du build
          </h2>
          <div className="mt-5 flex items-center gap-2.5 rounded-xl bg-[var(--byfpv-surface-raised)] p-3 text-[13px] font-semibold">
            <span
              className={`size-2 rounded-full ${
                resultCard.status === "compatible"
                  ? "bg-[var(--byfpv-success)]"
                  : resultCard.status === "incompatible"
                    ? "bg-[var(--byfpv-danger)]"
                    : "bg-[var(--byfpv-accent)]"
              }`}
            />
            {resultCard.statusLabel}
          </div>
          <dl className="mt-5 grid gap-5">
            <div className="flex items-center justify-between gap-4">
              <dt className="text-[13px] text-[var(--byfpv-muted)]">Prix estimé</dt>
              <dd className="text-[15px] font-semibold">{resultCard.priceLabel}</dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="text-[13px] text-[var(--byfpv-muted)]">Poids total</dt>
              <dd className="text-[15px] font-semibold">{resultCard.weightLabel}</dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="text-[13px] text-[var(--byfpv-muted)]">Étapes complètes</dt>
              <dd className="text-[15px] font-semibold">{progress.selectedCount} / {progress.totalCount}</dd>
            </div>
          </dl>
          <div className="my-5 h-px bg-[var(--byfpv-border)]" />
          <p className="text-sm font-semibold text-[var(--byfpv-text)]">
            {resultCard.status === "incomplete"
              ? "Ton build est incomplet"
              : resultCard.statusLabel}
          </p>
          {resultCard.status === "incomplete" ? (
            <p className="mt-2 text-[13px] leading-6 text-[var(--byfpv-muted)]">
              Il reste {resultCard.missingComponentCount} composant
              {resultCard.missingComponentCount > 1 ? "s" : ""} à sélectionner.
            </p>
          ) : null}
          <Link
            href={resultCard.href}
            className="byfpv-accent-button mt-5 inline-flex min-h-12 w-full items-center justify-center px-4 py-3.5 text-sm"
          >
            Voir le résultat
          </Link>
        </aside>
      </section>
    </main>
  );
}
