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
      <main className="min-h-screen px-6 py-10 sm:px-10">
        <section className="mx-auto flex max-w-6xl flex-col gap-8">
          <header className="max-w-3xl">
            <p className="mb-4 text-sm font-semibold uppercase text-zinc-500">
              Configurateur FPV
            </p>
            <h1 className="text-4xl font-bold tracking-normal text-zinc-950 sm:text-5xl">
              Construire une configuration composant par composant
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

  const progress = getBuilderSelectionProgress(selection);
  const slotStates = getBuilderDashboardSlotStates({ selection, catalogs });
  const resultCard = getBuilderDashboardResultCardState({
    selection,
    catalogs,
  });

  const handleReset = () => {
    if (window.confirm("Réinitialiser les douze composants sélectionnés ?")) {
      resetSelection();
    }
  };

  return (
    <main className="min-h-screen px-6 py-10 sm:px-10">
      <section className="mx-auto flex max-w-6xl flex-col gap-8">
        <header className="max-w-3xl">
          <p className="mb-4 text-sm font-semibold uppercase text-zinc-500">
            Configurateur FPV
          </p>
          <h1 className="text-4xl font-bold tracking-normal text-zinc-950 sm:text-5xl">
            Construire une configuration composant par composant
          </h1>
          <p className="mt-5 text-lg leading-8 text-zinc-700">
            Choisis chaque composant depuis sa page dédiée, puis reviens ici
            pour suivre la progression de la configuration.
          </p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
            <p className="rounded-md border border-zinc-200 bg-zinc-50 px-4 py-2 text-sm font-semibold text-zinc-800">
              {progress.label}
            </p>
            <p className="rounded-md border border-zinc-200 bg-white px-4 py-2 text-sm font-semibold text-zinc-700">
              Configuration enregistrée sur cet appareil.
            </p>
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex min-h-10 items-center justify-center rounded-md border border-zinc-300 px-4 py-2 text-sm font-semibold text-zinc-800 outline-none transition-colors hover:border-zinc-950 hover:text-zinc-950 focus:ring-2 focus:ring-zinc-300"
            >
              Réinitialiser la configuration
            </button>
            <Link
              href="/builder/catalog"
              className="inline-flex min-h-10 items-center justify-center rounded-md border border-zinc-300 px-4 py-2 text-sm font-semibold text-zinc-800 outline-none transition-colors hover:border-zinc-950 hover:text-zinc-950 focus:ring-2 focus:ring-zinc-300"
            >
              Parcourir tous les composants
            </Link>
            <Link
              href="/builder/compare"
              className="inline-flex min-h-10 items-center justify-center rounded-md border border-zinc-300 px-4 py-2 text-sm font-semibold text-zinc-800 outline-none transition-colors hover:border-zinc-950 hover:text-zinc-950 focus:ring-2 focus:ring-zinc-300"
            >
              Comparer des composants
            </Link>
            <Link
              href="/builder/saved"
              className="inline-flex min-h-10 items-center justify-center rounded-md border border-zinc-300 px-4 py-2 text-sm font-semibold text-zinc-800 outline-none transition-colors hover:border-zinc-950 hover:text-zinc-950 focus:ring-2 focus:ring-zinc-300"
            >
              Configurations enregistrées
            </Link>
          </div>
        </header>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {slotStates.map((slot) => (
            <article
              key={slot.category.slug}
              className="min-w-0 rounded-md border border-zinc-200 bg-white p-5 shadow-sm"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-zinc-500">
                    Étape {slot.category.position}
                  </p>
                  <h2 className="mt-1 break-words text-xl font-bold tracking-normal text-zinc-950">
                    {slot.category.title}
                  </h2>
                </div>
                <p className="shrink-0 rounded-md bg-zinc-100 px-2 py-1 text-xs font-semibold text-zinc-600">
                  {slot.status}
                </p>
              </div>

              <p className="mt-4 break-words text-sm font-semibold leading-6 text-zinc-950">
                {slot.value}
              </p>
              <p className="mt-1 break-words text-sm leading-6 text-zinc-600">
                {slot.priceLabel}
              </p>
              {slot.message ? (
                <p className="mt-3 text-sm leading-6 text-zinc-600">
                  {slot.message}
                </p>
              ) : null}

              <div className="mt-5">
                {slot.href ? (
                  <Link
                    href={slot.href}
                    className="inline-flex min-h-10 items-center justify-center rounded-md border border-zinc-950 px-4 py-2 text-sm font-semibold text-zinc-950 outline-none transition-colors hover:bg-zinc-950 hover:text-white focus:ring-2 focus:ring-zinc-300"
                  >
                    {slot.actionLabel}
                  </Link>
                ) : (
                  <button
                    type="button"
                    disabled
                    className="inline-flex min-h-10 items-center justify-center rounded-md border border-zinc-200 bg-zinc-100 px-4 py-2 text-sm font-semibold text-zinc-500"
                  >
                    {slot.actionLabel}
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>

        <section className="rounded-md border border-zinc-200 bg-zinc-50 p-5 shadow-sm">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <p className="text-sm font-semibold uppercase text-zinc-500">
                Synthèse
              </p>
              <h2 className="mt-1 text-2xl font-bold tracking-normal text-zinc-950">
                {resultCard.title}
              </h2>
              <p className="mt-3 text-sm font-semibold text-zinc-800">
                {resultCard.statusLabel}
              </p>
              {resultCard.status === "incomplete" ? (
                <p className="mt-2 text-sm leading-6 text-zinc-600">
                  {resultCard.missingComponentCount} composant
                  {resultCard.missingComponentCount > 1 ? "s" : ""} manquant
                  {resultCard.missingComponentCount > 1 ? "s" : ""}
                </p>
              ) : null}
            </div>

            <Link
              href={resultCard.href}
              className="inline-flex min-h-10 items-center justify-center rounded-md border border-zinc-950 px-4 py-2 text-sm font-semibold text-zinc-950 outline-none transition-colors hover:bg-zinc-950 hover:text-white focus:ring-2 focus:ring-zinc-300"
            >
              Voir le résultat
            </Link>
          </div>
        </section>
      </section>
    </main>
  );
}
