"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import {
  BUILDER_COMPONENT_ROUTES,
  type BuilderComponentRouteSlug,
} from "../../../features/builder/builder-component-routes";
import { formatBuilderWeight } from "../../../features/builder/builder-result";
import { formatComponentPrice } from "../../../features/builder/format-component-price";
import {
  areBuilderComponentComparisonValuesDifferent,
  createBuilderComponentComparisonPath,
  createBuilderComponentComparisonRows,
  parseBuilderComponentComparisonQuery,
  resolveBuilderComponentComparison,
  resolveBuilderComponentComparisonEntryState,
  type BuilderComponentComparisonResolution,
} from "../builder-component-comparison";
import {
  applyBuilderSelectionChange,
  getCatalogComponentForRoute,
  getSelectionPageState,
  type BuilderCatalogComponent,
} from "../builder-selection-adapters";
import { useBuilderSelection } from "../builder-selection-provider";
import type { BuilderSelectionIds } from "../builder-battery-selection";
import type { BuilderComponentDetail } from "../builder-component-detail";
import type { BuilderCatalogEntryState } from "../builder-catalog-browser";
import type { BuilderCatalogs } from "../load-builder-catalogs";
import { useSanitizedBuilderSelection } from "../use-sanitized-builder-selection";

function getPriceLabel(priceCents: number | null) {
  return priceCents === null
    ? "Prix non renseigné"
    : formatComponentPrice(priceCents);
}

function getWeightLabel(weightGrams: number | null) {
  return weightGrams === null
    ? "Poids non renseigné"
    : formatBuilderWeight(weightGrams);
}

function getStatusLabel(state: BuilderCatalogEntryState) {
  if (state.isSelected) {
    return "Sélectionné";
  }

  if (state.canSelect) {
    return "Compatible";
  }

  if (state.isIncompatible) {
    return "Incompatible";
  }

  return "Indisponible";
}

function getButtonLabel(state: BuilderCatalogEntryState) {
  if (state.isSelected) {
    return "Composant sélectionné";
  }

  if (state.canSelect) {
    return "Sélectionner";
  }

  if (state.isIncompatible) {
    return "Composant incompatible";
  }

  return "Composant indisponible";
}

function ComponentImage({ detail }: { detail: BuilderComponentDetail }) {
  return (
    <div
      className="flex aspect-[16/9] items-center justify-center rounded-t-md bg-zinc-100 bg-cover bg-center text-sm font-medium text-zinc-500"
      role={detail.imageUrl ? "img" : undefined}
      aria-label={
        detail.imageUrl
          ? `Image de ${detail.brand} ${detail.model}`
          : "Image à venir"
      }
      style={
        detail.imageUrl ? { backgroundImage: `url(${detail.imageUrl})` } : {}
      }
    >
      {detail.imageUrl ? (
        <span className="sr-only">
          Image de {detail.brand} {detail.model}
        </span>
      ) : (
        "Image à venir"
      )}
    </div>
  );
}

function ComparisonSelector({
  catalogs,
  resolution,
}: {
  catalogs: BuilderCatalogs;
  resolution: BuilderComponentComparisonResolution;
}) {
  const router = useRouter();
  const [category, setCategory] = useState<BuilderComponentRouteSlug | "">(
    resolution.category ?? "",
  );
  const [selectedSlugs, setSelectedSlugs] = useState<string[]>(
    resolution.details.map((detail) => detail.componentSlug),
  );
  const components = category ? getCatalogComponentForRoute(category, catalogs) : [];

  const toggleComponent = (component: BuilderCatalogComponent) => {
    setSelectedSlugs((current) => {
      if (current.includes(component.slug)) {
        return current.filter((slug) => slug !== component.slug);
      }

      return current.length >= 4 ? current : [...current, component.slug];
    });
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    router.replace(
      createBuilderComponentComparisonPath({
        category: category === "" ? null : category,
        componentSlugs: selectedSlugs,
      }),
    );
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-md border border-zinc-200 bg-white p-5"
    >
      <div className="grid gap-4 md:grid-cols-[minmax(0,280px)_minmax(0,1fr)]">
        <div className="min-w-0">
          <label
            htmlFor="builder-comparison-category"
            className="text-sm font-semibold text-zinc-700"
          >
            Catégorie
          </label>
          <select
            id="builder-comparison-category"
            value={category}
            onChange={(event) => {
              setCategory(event.target.value as BuilderComponentRouteSlug | "");
              setSelectedSlugs([]);
            }}
            className="mt-2 min-h-12 w-full rounded-md border border-zinc-300 px-4 py-2 text-base text-zinc-950 outline-none focus:border-zinc-950 focus:ring-2 focus:ring-zinc-300"
          >
            <option value="">Sélectionner une catégorie</option>
            {BUILDER_COMPONENT_ROUTES.map((route) => (
              <option key={route.slug} value={route.slug}>
                {route.title}
              </option>
            ))}
          </select>
        </div>

        <fieldset className="min-w-0">
          <legend className="text-sm font-semibold text-zinc-700">
            Composants
          </legend>
          <p aria-live="polite" className="mt-2 text-sm leading-6 text-zinc-600">
            {selectedSlugs.length} composant
            {selectedSlugs.length > 1 ? "s" : ""} sélectionné
            {selectedSlugs.length > 1 ? "s" : ""} sur 4
          </p>
          {category ? (
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {components.map((component) => {
                const isChecked = selectedSlugs.includes(component.slug);

                return (
                  <label
                    key={component.id}
                    className="flex min-w-0 items-start gap-3 rounded-md border border-zinc-200 p-3 text-sm leading-6 text-zinc-800"
                  >
                    <input
                      type="checkbox"
                      checked={isChecked}
                      disabled={!isChecked && selectedSlugs.length >= 4}
                      onChange={() => toggleComponent(component)}
                      className="mt-1 size-4 rounded border-zinc-300"
                    />
                    <span className="min-w-0 break-words">
                      <span className="font-semibold">{component.brand}</span>{" "}
                      {component.model}
                    </span>
                  </label>
                );
              })}
            </div>
          ) : (
            <p className="mt-3 text-sm leading-6 text-zinc-600">
              Choisis une catégorie pour afficher ses composants.
            </p>
          )}
        </fieldset>
      </div>

      <div className="mt-5 flex flex-col gap-2 sm:flex-row">
        <button
          type="submit"
          disabled={selectedSlugs.length < 2}
          className="inline-flex min-h-11 items-center justify-center rounded-md border border-zinc-950 px-4 py-2 text-sm font-semibold text-zinc-950 outline-none transition-colors hover:bg-zinc-950 hover:text-white focus:ring-2 focus:ring-zinc-300 disabled:cursor-not-allowed disabled:border-zinc-200 disabled:bg-zinc-100 disabled:text-zinc-500"
        >
          Comparer les composants
        </button>
        <Link
          href="/builder/compare"
          className="inline-flex min-h-11 items-center justify-center rounded-md border border-zinc-300 px-4 py-2 text-sm font-semibold text-zinc-800 outline-none transition-colors hover:border-zinc-950 hover:text-zinc-950 focus:ring-2 focus:ring-zinc-300"
        >
          Réinitialiser la comparaison
        </Link>
      </div>
    </form>
  );
}

function ComparedComponentCard({
  detail,
  state,
  onSelect,
}: {
  detail: BuilderComponentDetail;
  state: BuilderCatalogEntryState;
  onSelect: (detail: BuilderComponentDetail) => void;
}) {
  return (
    <article className="min-w-0 overflow-hidden rounded-md border border-zinc-200 bg-white shadow-sm">
      <ComponentImage detail={detail} />
      <div className="flex flex-col gap-4 p-5">
        <header className="min-w-0">
          <p className="text-sm font-semibold text-zinc-500">
            {detail.categoryLabel}
          </p>
          <h2 className="mt-1 break-words text-xl font-bold tracking-normal text-zinc-950">
            {detail.brand} {detail.model}
          </h2>
          {detail.description ? (
            <p className="mt-3 break-words text-sm leading-6 text-zinc-700">
              {detail.description}
            </p>
          ) : null}
        </header>

        <dl className="grid gap-3 text-sm sm:grid-cols-2">
          <div className="min-w-0">
            <dt className="font-medium text-zinc-500">Prix</dt>
            <dd className="mt-1 break-words font-semibold text-zinc-950">
              {getPriceLabel(detail.priceCents)}
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="font-medium text-zinc-500">Poids unitaire</dt>
            <dd className="mt-1 break-words font-semibold text-zinc-950">
              {getWeightLabel(detail.weightGrams)}
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="font-medium text-zinc-500">Statut</dt>
            <dd className="mt-1 break-words font-semibold text-zinc-950">
              {getStatusLabel(state)}
            </dd>
          </div>
        </dl>

        {state.messages.length > 0 ? (
          <ul className="list-disc space-y-2 pl-5 text-sm leading-6 text-zinc-700">
            {state.messages.map((message) => (
              <li key={message} className="break-words">
                {message}
              </li>
            ))}
          </ul>
        ) : null}

        <div className="flex flex-col gap-2 sm:flex-row">
          <button
            type="button"
            disabled={!state.canSelect}
            aria-pressed={state.isSelected}
            onClick={() => onSelect(detail)}
            className="inline-flex min-h-11 items-center justify-center rounded-md border border-zinc-950 px-4 py-2 text-sm font-semibold text-zinc-950 outline-none transition-colors hover:bg-zinc-950 hover:text-white focus:ring-2 focus:ring-zinc-300 disabled:cursor-not-allowed disabled:border-zinc-200 disabled:bg-zinc-100 disabled:text-zinc-500"
          >
            {getButtonLabel(state)}
          </button>
          <Link
            href={state.entry.detailPath}
            className="inline-flex min-h-11 items-center justify-center rounded-md border border-zinc-300 px-4 py-2 text-sm font-semibold text-zinc-800 outline-none transition-colors hover:border-zinc-950 hover:text-zinc-950 focus:ring-2 focus:ring-zinc-300"
          >
            Voir la fiche
          </Link>
        </div>
      </div>
    </article>
  );
}

function ComparisonTable({ details }: { details: BuilderComponentDetail[] }) {
  const rows = createBuilderComponentComparisonRows(details);
  const hasPriceDifference = areBuilderComponentComparisonValuesDifferent(
    details.map((detail) => detail.priceCents),
  );
  const hasWeightDifference = areBuilderComponentComparisonValuesDifferent(
    details.map((detail) => detail.weightGrams),
  );

  return (
    <section className="rounded-md border border-zinc-200 bg-white p-5">
      <h2 className="text-2xl font-bold tracking-normal text-zinc-950">
        Comparaison technique
      </h2>
      <div
        className="mt-5 overflow-x-auto rounded-md border border-zinc-200"
        aria-label="Tableau de comparaison défilable horizontalement"
      >
        <table className="min-w-[720px] w-full border-collapse text-left text-sm">
          <caption className="sr-only">
            Comparaison technique des composants sélectionnés
          </caption>
          <thead>
            <tr className="border-b border-zinc-200 bg-zinc-50">
              <th scope="col" className="p-3 font-semibold text-zinc-700">
                Caractéristique
              </th>
              {details.map((detail) => (
                <th
                  key={detail.componentId}
                  scope="col"
                  className="p-3 font-semibold text-zinc-950"
                >
                  {detail.brand} {detail.model}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr className="border-b border-zinc-200">
              <th scope="row" className="p-3 font-medium text-zinc-600">
                Prix
                {hasPriceDifference ? (
                  <span className="mt-1 block text-xs font-semibold text-zinc-950">
                    Différence
                  </span>
                ) : null}
              </th>
              {details.map((detail) => (
                <td key={detail.componentId} className="p-3 text-zinc-950">
                  {getPriceLabel(detail.priceCents)}
                </td>
              ))}
            </tr>
            <tr className="border-b border-zinc-200">
              <th scope="row" className="p-3 font-medium text-zinc-600">
                Poids unitaire
                {hasWeightDifference ? (
                  <span className="mt-1 block text-xs font-semibold text-zinc-950">
                    Différence
                  </span>
                ) : null}
              </th>
              {details.map((detail) => (
                <td key={detail.componentId} className="p-3 text-zinc-950">
                  {getWeightLabel(detail.weightGrams)}
                </td>
              ))}
            </tr>
            {rows.map((row) => (
              <tr key={row.key} className="border-b border-zinc-200 last:border-0">
                <th scope="row" className="p-3 font-medium text-zinc-600">
                  <span className="break-words">{row.label}</span>
                  {row.isDifferent ? (
                    <span className="mt-1 block text-xs font-semibold text-zinc-950">
                      Différence
                    </span>
                  ) : null}
                </th>
                {row.values.map((value, index) => (
                  <td
                    key={`${row.key}-${details[index]?.componentId ?? index}`}
                    className="p-3 text-zinc-950"
                  >
                    <span className="break-words">
                      {value ?? "Non renseigné"}
                    </span>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function getStateByComponentId({
  details,
  category,
  selection,
  catalogs,
}: {
  details: BuilderComponentDetail[];
  category: BuilderComponentRouteSlug | null;
  selection: BuilderSelectionIds;
  catalogs: BuilderCatalogs;
}) {
  if (!category) {
    return new Map<string, BuilderCatalogEntryState>();
  }

  const pageState = getSelectionPageState({
    slug: category,
    selection,
    catalogs,
  });

  return new Map(
    details.map((detail) => [
      detail.componentId,
      resolveBuilderComponentComparisonEntryState(detail, pageState),
    ]),
  );
}

export function BuilderComponentComparisonPage({
  catalogs,
}: {
  catalogs: BuilderCatalogs;
}) {
  const searchParams = useSearchParams();
  const { setSelection } = useBuilderSelection();
  const { selection, isReady } = useSanitizedBuilderSelection(catalogs);
  const selectionRef = useRef(selection);
  const [selectionMessage, setSelectionMessage] = useState("");
  const parsedQuery = useMemo(
    () =>
      parseBuilderComponentComparisonQuery(
        new URLSearchParams(searchParams.toString()),
      ),
    [searchParams],
  );
  const resolution = useMemo(
    () => resolveBuilderComponentComparison(parsedQuery.query, catalogs),
    [catalogs, parsedQuery.query],
  );
  const stateByComponentId = useMemo(
    () =>
      isReady
        ? getStateByComponentId({
            details: resolution.details,
            category: resolution.category,
            selection,
            catalogs,
          })
        : new Map<string, BuilderCatalogEntryState>(),
    [catalogs, isReady, resolution.category, resolution.details, selection],
  );

  useEffect(() => {
    selectionRef.current = selection;
  }, [selection]);

  const handleSelect = (detail: BuilderComponentDetail) => {
    const currentSelection = selectionRef.current;
    const pageState = getSelectionPageState({
      slug: detail.categorySlug,
      selection: currentSelection,
      catalogs,
    });
    const currentState = resolveBuilderComponentComparisonEntryState(
      detail,
      pageState,
    );

    if (!currentState.canSelect) {
      return;
    }

    const nextSelection = applyBuilderSelectionChange(
      currentSelection,
      detail.categorySlug,
      detail.componentId,
    );

    selectionRef.current = nextSelection;
    setSelection(nextSelection);
    setSelectionMessage("Composant sélectionné.");
  };

  if (!isReady) {
    return (
      <main className="min-h-screen px-6 py-10 sm:px-10">
        <section className="mx-auto flex max-w-6xl flex-col gap-8">
          <header className="max-w-3xl">
            <Link
              href="/builder"
              className="text-sm font-semibold text-zinc-700 underline-offset-4 hover:underline focus:outline-none focus:ring-2 focus:ring-zinc-300"
            >
              Retour à la configuration
            </Link>
            <h1 className="mt-6 text-4xl font-bold tracking-normal text-zinc-950 sm:text-5xl">
              Comparer des composants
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

  return (
    <main className="min-h-screen px-6 py-10 sm:px-10">
      <section className="mx-auto flex max-w-6xl flex-col gap-8">
        <header className="max-w-3xl">
          <Link
            href="/builder"
            className="text-sm font-semibold text-zinc-700 underline-offset-4 hover:underline focus:outline-none focus:ring-2 focus:ring-zinc-300"
          >
            Retour à la configuration
          </Link>
          <h1 className="mt-6 text-4xl font-bold tracking-normal text-zinc-950 sm:text-5xl">
            Comparer des composants
          </h1>
          <p className="mt-5 text-lg leading-8 text-zinc-700">
            Compare deux à quatre composants d’une même catégorie, puis
            sélectionne explicitement une option compatible si elle convient à
            la configuration courante.
          </p>
        </header>

        {parsedQuery.isInvalid || resolution.isInvalid ? (
          <p
            role="status"
            className="rounded-md border border-zinc-200 bg-zinc-50 p-4 text-sm font-semibold leading-6 text-zinc-700"
          >
            Certains éléments de comparaison de l’URL n’étaient pas valides et
            ont été ignorés.
          </p>
        ) : null}

        <ComparisonSelector
          key={searchParams.toString()}
          catalogs={catalogs}
          resolution={resolution}
        />

        <p aria-live="polite" className="text-sm font-semibold text-zinc-700">
          {selectionMessage}
        </p>

        {resolution.details.length === 0 ? (
          <section className="rounded-md border border-zinc-200 bg-zinc-50 p-5">
            <h2 className="text-2xl font-bold tracking-normal text-zinc-950">
              Préparer la comparaison
            </h2>
            <p className="mt-3 text-sm leading-6 text-zinc-700">
              Choisis une catégorie et au moins deux composants pour afficher
              une comparaison technique.
            </p>
          </section>
        ) : (
          <section className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {resolution.details.map((detail) => {
              const state = stateByComponentId.get(detail.componentId);

              return state ? (
                <ComparedComponentCard
                  key={detail.componentId}
                  detail={detail}
                  state={state}
                  onSelect={handleSelect}
                />
              ) : null;
            })}
          </section>
        )}

        {resolution.details.length === 1 ? (
          <p className="rounded-md border border-zinc-200 bg-zinc-50 p-5 text-sm font-semibold leading-6 text-zinc-700">
            Sélectionnez au moins un autre composant de la même catégorie pour
            lancer la comparaison.
          </p>
        ) : null}

        {resolution.details.length >= 2 ? (
          <ComparisonTable details={resolution.details} />
        ) : null}
      </section>
    </main>
  );
}
