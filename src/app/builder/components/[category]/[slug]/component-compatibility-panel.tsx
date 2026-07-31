"use client";

import { useRouter } from "next/navigation";
import {
  applyBuilderSelectionChange,
} from "../../../builder-selection-adapters";
import { useBuilderSelection } from "../../../builder-selection-provider";
import {
  getBuilderComponentDetailSelectionState,
  type BuilderComponentDetail,
} from "../../../builder-component-detail";
import type { BuilderCatalogs } from "../../../load-builder-catalogs";
import { useSanitizedBuilderSelection } from "../../../use-sanitized-builder-selection";

export function ComponentCompatibilityPanel({
  detail,
  catalogs,
}: {
  detail: BuilderComponentDetail;
  catalogs: BuilderCatalogs;
}) {
  const router = useRouter();
  const { setSelection } = useBuilderSelection();
  const { selection, isReady } = useSanitizedBuilderSelection(catalogs);

  if (!isReady) {
    return (
      <section className="rounded-md border border-zinc-200 bg-white p-5">
        <h2 className="text-2xl font-bold tracking-normal text-zinc-950">
          Compatibilité avec votre configuration
        </h2>
        <p
          aria-live="polite"
          className="mt-4 rounded-md border border-zinc-200 bg-zinc-50 p-4 text-sm font-semibold leading-6 text-zinc-700"
        >
          Restauration de la configuration…
        </p>
      </section>
    );
  }

  const state = getBuilderComponentDetailSelectionState({
    detail,
    selection,
    catalogs,
  });
  const canSelect =
    state.option !== null &&
    state.isCompatible &&
    !state.isDisabled &&
    !state.isSelected;
  const isIncompatible = state.option !== null && !state.isCompatible;
  const isUnavailable = !state.isSelected && !canSelect && !isIncompatible;

  const handleSelect = () => {
    if (!canSelect) {
      return;
    }

    setSelection(
      applyBuilderSelectionChange(
        selection,
        detail.categorySlug,
        detail.componentId,
      ),
    );
    router.push(detail.selectionRoute);
  };

  return (
    <section className="rounded-md border border-zinc-200 bg-white p-5">
      <h2 className="text-2xl font-bold tracking-normal text-zinc-950">
        Compatibilité avec votre configuration
      </h2>

      {state.isSelected ? (
        <p className="mt-4 text-sm font-semibold leading-6 text-zinc-800">
          Ce composant est déjà sélectionné.
        </p>
      ) : canSelect ? (
        <p className="mt-4 text-sm font-semibold leading-6 text-zinc-800">
          Ce composant peut être ajouté à la configuration actuelle.
        </p>
      ) : isIncompatible ? (
        <p className="mt-4 text-sm font-semibold leading-6 text-zinc-800">
          Ce composant n’est pas compatible avec la configuration actuelle.
        </p>
      ) : isUnavailable ? (
        <p className="mt-4 text-sm font-semibold leading-6 text-zinc-800">
          Ce composant est indisponible avec la configuration actuelle.
        </p>
      ) : null}

      {state.messages.length > 0 ? (
        <ul className="mt-4 list-disc space-y-2 pl-5 text-sm leading-6 text-zinc-700">
          {state.messages.map((reason) => (
            <li key={reason} className="break-words">
              {reason}
            </li>
          ))}
        </ul>
      ) : null}

      <button
        type="button"
        disabled={!canSelect}
        onClick={handleSelect}
        className="mt-5 inline-flex min-h-10 items-center justify-center rounded-md border border-zinc-950 px-4 py-2 text-sm font-semibold text-zinc-950 outline-none transition-colors hover:bg-zinc-950 hover:text-white focus:ring-2 focus:ring-zinc-300 disabled:cursor-not-allowed disabled:border-[var(--byfpv-border)] disabled:bg-[var(--byfpv-surface-raised)] disabled:text-[var(--byfpv-muted)] disabled:opacity-100"
      >
        {state.isSelected
          ? "Composant sélectionné"
          : canSelect
            ? "Sélectionner ce composant"
            : isIncompatible
              ? "Composant incompatible"
              : "Composant indisponible"}
      </button>
    </section>
  );
}
