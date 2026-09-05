"use client";

import { useTranslations } from "next-intl";
import { Link } from "../../../../i18n/navigation";
import { useSearchParams } from "next/navigation";
import { useRouter } from "../../../../i18n/navigation";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import {
  createBuilderPublicMarketOfferPath,
  createBuilderPublicMarketOfferTargetKey,
  type BuilderPublicMarketOffer,
} from "../../../../features/builder/builder-public-market-offer";
import {
  BUILDER_PRODUCT_ROUTES,
  type BuilderProductRouteSlug,
} from "../../../../features/builder/builder-component-routes";
import type { CatalogFcEscStack } from "../../../../features/catalog/get-fc-esc-stacks";
import { formatBuilderWeight } from "../../../../features/builder/builder-result";
import { formatComponentPrice } from "../../../../features/builder/format-component-price";
import {
  areBuilderComponentComparisonValuesDifferent,
  createBuilderComparisonDetailPath,
  createBuilderComponentComparisonPath,
  createBuilderComponentComparisonRows,
  createFrenchCompatTranslator,
  parseBuilderComponentComparisonQuery,
  resolveBuilderComponentComparison,
  resolveBuilderComponentComparisonEntryState,
  type BuilderComparisonDetail,
  type BuilderComponentComparisonResolution,
  type FcEscStackComparisonDetail,
} from "../builder-component-comparison";
import {
  applyBuilderSelectionChange,
  getCatalogComponentForRoute,
  getSelectionPageState,
  type BuilderCatalogComponent,
} from "../builder-selection-adapters";
import { useBuilderSelection } from "../builder-selection-provider";
import type { BuilderSelectionIds } from "../builder-battery-selection";
import type { BuilderCatalogEntryState } from "../builder-catalog-browser";
import type { BuilderCatalogs } from "../load-builder-catalogs";
import { useSanitizedBuilderSelection } from "../use-sanitized-builder-selection";
import { evaluateFcEscStackCompatibility } from "../fc-esc-stack-compatibility";
import { selectFcEscStack } from "../builder-fc-esc-stack-selection";
import { useBuilderComparisonSelection } from "../builder-comparison-selection-provider";
import { BUILDER_COMPARISON_SELECTION_VERSION } from "../builder-comparison-selection";
import {
  createFcEscStackComparisonRows,
  getAvailableFcEscStackComparisonCandidates,
} from "./fc-esc-stack-comparison";

type ComparisonCatalogProduct = Pick<
  CatalogFcEscStack | BuilderCatalogComponent,
  "id" | "slug" | "brand" | "model" | "priceCents"
>;

export type ComparisonEntryState = Pick<
  BuilderCatalogEntryState,
  | "isSelected"
  | "canSelect"
  | "isIncompatible"
  | "isUnavailable"
  | "messages"
> & {
  entry: { detailPath: string };
  statusLabel?: "Compatible" | "Incompatible" | "À vérifier" | "Indisponible";
};

function getPriceLabel(priceCents: number | null) {
  return priceCents === null
    ? "Non renseigné"
    : formatComponentPrice(priceCents);
}

function getWeightLabel(weightGrams: number | null) {
  return weightGrams === null
    ? "Non renseigné"
    : formatBuilderWeight(weightGrams);
}

function getStatusLabel(state: ComparisonEntryState) {
  if (state.isSelected) {
    return "Sélectionné";
  }

  if (state.statusLabel) {
    return state.statusLabel;
  }

  if (state.canSelect) {
    return "Compatible";
  }

  if (state.isIncompatible) {
    return "Incompatible";
  }

  return "Indisponible";
}

function getButtonLabel(state: ComparisonEntryState) {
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

function ComponentImage({ detail }: { detail: BuilderComparisonDetail }) {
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
  const tCategories = useTranslations("Builder.categories");
  const router = useRouter();
  const [category, setCategory] = useState<BuilderProductRouteSlug | "">(
    resolution.category ?? "",
  );
  const [selectedSlugs, setSelectedSlugs] = useState<string[]>(
    resolution.details.map((detail) => detail.componentSlug),
  );
  const components: ComparisonCatalogProduct[] =
    category === "fc-esc-stack"
      ? getAvailableFcEscStackComparisonCandidates(catalogs.fcEscStacks)
      : category
        ? getCatalogComponentForRoute(category, catalogs)
        : [];

  const toggleComponent = (component: ComparisonCatalogProduct) => {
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
      className="rounded-[18px] border border-[var(--byfpv-border)] bg-[var(--byfpv-surface)] p-5"
    >
      <div className="grid gap-4 md:grid-cols-[minmax(0,280px)_minmax(0,1fr)]">
        <div className="min-w-0">
          <label
            htmlFor="builder-comparison-category"
            className="text-sm font-semibold text-[var(--byfpv-muted)]"
          >
            Catégorie
          </label>
          <select
            id="builder-comparison-category"
            value={category}
            onChange={(event) => {
              setCategory(event.target.value as BuilderProductRouteSlug | "");
              setSelectedSlugs([]);
            }}
            className="mt-2 min-h-12 w-full rounded-xl border border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] px-4 py-2 text-base text-[var(--byfpv-text)] outline-none focus:border-[var(--byfpv-accent)] focus:ring-2 focus:ring-[var(--byfpv-accent)]"
          >
            <option value="">Sélectionner une catégorie</option>
            {BUILDER_PRODUCT_ROUTES.map((route) => (
              <option key={route.slug} value={route.slug}>
                {tCategories(route.slug)}
              </option>
            ))}
          </select>
        </div>

        <fieldset className="min-w-0">
          <legend className="text-sm font-semibold text-[var(--byfpv-muted)]">
            Composants
          </legend>
          <p aria-live="polite" className="mt-2 text-sm leading-6 text-[var(--byfpv-muted)]">
            {selectedSlugs.length} composant
            {selectedSlugs.length > 1 ? "s" : ""} sélectionné
            {selectedSlugs.length > 1 ? "s" : ""} sur 4
          </p>
          {category ? (
            components.length > 0 ? (
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {components.map((component) => {
                const isChecked = selectedSlugs.includes(component.slug);
                const stack =
                  category === "fc-esc-stack"
                    ? catalogs.fcEscStacks.find(
                        (candidate) => candidate.id === component.id,
                      )
                    : undefined;

                return (
                  <label
                    key={component.id}
                    className="flex min-w-0 items-start gap-3 rounded-xl border border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] p-3 text-sm leading-6 text-[var(--byfpv-text)]"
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
                      {stack ? (
                        <span className="mt-1 block text-xs text-[var(--byfpv-muted)]">
                          {stack.mountPatternMm} · {stack.totalWeightGrams} g ·{" "}
                          {getPriceLabel(stack.priceCents)} · Disponible
                        </span>
                      ) : null}
                      <span className="mt-1 block text-xs font-semibold">
                        {isChecked
                          ? "Retirer"
                          : "Ajouter à la comparaison"}
                      </span>
                    </span>
                  </label>
                );
                })}
              </div>
            ) : (
              <p className="mt-3 rounded-xl border border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] p-4 text-sm text-[var(--byfpv-muted)]">
                {category === "fc-esc-stack"
                  ? "Aucune stack FC + ESC disponible avec une offre publique pour ce marché."
                  : "Aucun composant n’est disponible pour cette catégorie."}
              </p>
            )
          ) : (
            <p className="mt-3 text-sm leading-6 text-[var(--byfpv-muted)]">
              Choisis une catégorie pour afficher ses composants.
            </p>
          )}
        </fieldset>
      </div>

      <div className="mt-5 flex flex-col gap-2 sm:flex-row">
        <button
          type="submit"
          disabled={selectedSlugs.length < 2}
          className="byfpv-accent-button inline-flex min-h-11 items-center justify-center px-4 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-50"
        >
          Comparer les composants
        </button>
        <Link
          href="/builder/compare"
          className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[var(--byfpv-border)] px-4 py-2 text-sm font-semibold text-[var(--byfpv-text)] outline-none transition-colors hover:border-[var(--byfpv-accent)] focus:ring-2 focus:ring-[var(--byfpv-accent)]"
        >
          Réinitialiser la comparaison
        </Link>
      </div>
    </form>
  );
}

export function ComparedComponentCard({
  detail,
  state,
  onSelect,
  onRemove,
  offer,
}: {
  detail: BuilderComparisonDetail;
  state: ComparisonEntryState;
  onSelect: (detail: BuilderComparisonDetail) => void;
  onRemove: (detail: BuilderComparisonDetail) => void;
  offer: BuilderPublicMarketOffer | null;
}) {
  const tCategories = useTranslations("Builder.categories");
  const offerPath = createBuilderPublicMarketOfferPath(offer);
  const displayCategorySlug =
    "displayCategorySlug" in detail
      ? detail.displayCategorySlug
      : detail.categorySlug;

  return (
    <article className="min-w-0 overflow-hidden rounded-[18px] border border-[var(--byfpv-border)] bg-[var(--byfpv-surface)] shadow-sm">
      <ComponentImage detail={detail} />
      <div className="flex flex-col gap-4 p-5">
        <header className="min-w-0">
          <p className="text-sm font-semibold text-[var(--byfpv-accent)]">
            {tCategories(displayCategorySlug)}
          </p>
          <h2 className="mt-1 break-words text-xl font-bold tracking-normal text-[var(--byfpv-text)]">
            {detail.brand} {detail.model}
          </h2>
          {detail.description ? (
            <p className="mt-3 break-words text-sm leading-6 text-[var(--byfpv-muted)]">
              {detail.description}
            </p>
          ) : null}
        </header>

        <dl className="grid gap-3 text-sm sm:grid-cols-2">
          <div className="min-w-0">
            <dt className="font-medium text-[var(--byfpv-muted)]">Prix</dt>
            <dd className="mt-1 break-words font-semibold text-[var(--byfpv-text)]">
              {getPriceLabel(detail.priceCents)}
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="font-medium text-[var(--byfpv-muted)]">
              {detail.categorySlug === "fc-esc-stack"
                ? "Poids total"
                : "Poids unitaire"}
            </dt>
            <dd className="mt-1 break-words font-semibold text-[var(--byfpv-text)]">
              {getWeightLabel(detail.weightGrams)}
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="font-medium text-[var(--byfpv-muted)]">Statut</dt>
            <dd className="mt-1 break-words font-semibold text-[var(--byfpv-text)]">
              {getStatusLabel(state)}
            </dd>
          </div>
        </dl>

        {state.messages.length > 0 ? (
          <ul className="list-disc space-y-2 pl-5 text-sm leading-6 text-[var(--byfpv-muted)]">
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
            className="byfpv-accent-button inline-flex min-h-11 items-center justify-center px-4 py-2 text-sm disabled:cursor-not-allowed disabled:opacity-50"
          >
            {getButtonLabel(state)}
          </button>
          <button
            type="button"
            onClick={() => onRemove(detail)}
            className="inline-flex min-h-11 items-center justify-center rounded-md border border-[var(--byfpv-border)] px-4 py-2 text-sm font-semibold text-[var(--byfpv-text)] outline-none transition-colors hover:border-[var(--byfpv-accent)] focus:ring-2 focus:ring-[var(--byfpv-accent)]"
          >
            Retirer
          </button>
          <Link
            href={state.entry.detailPath}
            className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[var(--byfpv-border)] px-4 py-2 text-sm font-semibold text-[var(--byfpv-text)] outline-none transition-colors hover:border-[var(--byfpv-accent)] focus:ring-2 focus:ring-[var(--byfpv-accent)]"
          >
            Voir la fiche
          </Link>
        </div>
        {offer?.scope === "listing" ? (
          <p className="text-sm leading-6 text-[var(--byfpv-muted)]">
            Prix de l’annonce fournisseur :{" "}
            {offer.priceCents === null
              ? "Non renseigné"
              : formatComponentPrice(offer.priceCents)}. Ce montant n’est pas
            utilisé comme prix exact de cette variante.
          </p>
        ) : null}
        {offerPath ? (
          <Link
            href={offerPath}
            target="_blank"
            rel="sponsored noopener noreferrer"
            className="byfpv-accent-button inline-flex min-h-11 items-center justify-center px-4 py-2 text-sm"
          >
            Voir l’offre
          </Link>
        ) : (
          <p className="text-sm font-semibold text-[var(--byfpv-muted)]">
            Aucune offre
          </p>
        )}
      </div>
    </article>
  );
}

export function ComparisonTable({
  details,
}: {
  details: BuilderComparisonDetail[];
}) {
  const stackDetails = details.filter(
    (detail): detail is FcEscStackComparisonDetail =>
      detail.categorySlug === "fc-esc-stack",
  );
  const rows = stackDetails.length === details.length
    ? createFcEscStackComparisonRows(stackDetails)
    : [
        {
          key: "price",
          label: "Prix",
          values: details.map((detail) => getPriceLabel(detail.priceCents)),
          isDifferent: areBuilderComponentComparisonValuesDifferent(
            details.map((detail) => detail.priceCents),
          ),
        },
        {
          key: "weight",
          label: "Poids unitaire",
          values: details.map((detail) => getWeightLabel(detail.weightGrams)),
          isDifferent: areBuilderComponentComparisonValuesDifferent(
            details.map((detail) => detail.weightGrams),
          ),
        },
        ...createBuilderComponentComparisonRows(details),
      ];

  return (
    <section className="rounded-[18px] border border-[var(--byfpv-border)] bg-[var(--byfpv-surface)] p-5">
      <h2 className="text-2xl font-bold tracking-normal text-[var(--byfpv-text)]">
        Comparaison technique
      </h2>
      <div
        className="mt-5 overflow-x-auto rounded-xl border border-[var(--byfpv-border)]"
        aria-label="Tableau de comparaison défilable horizontalement"
      >
        <table className="w-full min-w-[720px] border-collapse text-left text-sm">
          <caption className="sr-only">
            Comparaison technique des composants sélectionnés
          </caption>
          <thead>
            <tr className="sticky top-0 border-b border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)]">
              <th
                scope="col"
                className="sticky left-0 z-10 bg-[var(--byfpv-surface-raised)] p-3 font-semibold text-[var(--byfpv-muted)]"
              >
                Caractéristique
              </th>
              {details.map((detail) => (
                <th
                  key={detail.componentId}
                  scope="col"
                  className="min-w-52 p-3 font-semibold text-[var(--byfpv-text)]"
                >
                  {detail.brand} {detail.model}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr
                key={row.key}
                className={`border-b border-[var(--byfpv-border)] last:border-0 ${
                  row.isDifferent ? "bg-[color-mix(in_srgb,var(--byfpv-accent)_5%,transparent)]" : ""
                }`}
              >
                <th
                  scope="row"
                  className="sticky left-0 bg-[var(--byfpv-surface)] p-3 font-medium text-[var(--byfpv-muted)]"
                >
                  <span className="break-words">{row.label}</span>
                  {row.isDifferent ? (
                    <span className="mt-1 block text-xs font-semibold text-[var(--byfpv-accent)]">
                      Différence
                    </span>
                  ) : null}
                </th>
                {row.values.map((value, index) => (
                  <td
                    key={`${row.key}-${details[index]?.componentId ?? index}`}
                    className="p-3 text-[var(--byfpv-text)]"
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
  details: BuilderComparisonDetail[];
  category: BuilderProductRouteSlug | null;
  selection: BuilderSelectionIds;
  catalogs: BuilderCatalogs;
}) {
  if (!category) {
    return new Map<string, BuilderCatalogEntryState>();
  }

  if (category === "fc-esc-stack") {
    return new Map(
      details
        .filter(
          (detail): detail is FcEscStackComparisonDetail =>
            detail.categorySlug === "fc-esc-stack",
        )
        .map((detail) => {
          const stack = catalogs.fcEscStacks.find(
            (candidate) => candidate.id === detail.id,
          );
          const compatibility = stack
            ? evaluateFcEscStackCompatibility({
                stack,
                selection,
                catalogs,
                t: createFrenchCompatTranslator(),
              })
            : null;
          const isSelected = selection.fcEscStackId === detail.id;
          const hasStandaloneElectronics =
            selection.escId !== "" || selection.flightControllerId !== "";
          const isIncompatible = compatibility?.status === "incompatible";
          const isUnavailable = !stack;
          const canSelect =
            !isSelected &&
            !hasStandaloneElectronics &&
            !isUnavailable &&
            !isIncompatible;
          const messages = [
            ...(hasStandaloneElectronics
              ? [
                  "Retirez l’ESC ou le contrôleur de vol autonome avant de sélectionner une stack.",
                ]
              : []),
            ...(compatibility?.messages ?? [
              "Cette stack n’est plus disponible dans le catalogue actif.",
            ]),
          ];
          const state: ComparisonEntryState = {
            entry: {
              detailPath:
                createBuilderComparisonDetailPath(detail) ??
                "/builder/select/fc-esc-stack",
            },
            isSelected,
            canSelect,
            isIncompatible: Boolean(isIncompatible),
            isUnavailable,
            messages,
            statusLabel: isUnavailable
              ? "Indisponible"
              : compatibility?.status === "compatible"
                ? "Compatible"
                : compatibility?.status === "incompatible"
                  ? "Incompatible"
                  : "À vérifier",
          };

          return [detail.componentId, state] as const;
        }),
    );
  }

  const pageState = getSelectionPageState({
    slug: category,
    selection,
    catalogs,
    t: createFrenchCompatTranslator(),
  });

  return new Map(
    details
      .filter(
        (detail): detail is Exclude<
          BuilderComparisonDetail,
          FcEscStackComparisonDetail
        > => detail.categorySlug !== "fc-esc-stack",
      )
      .map((detail) => [
        detail.componentId,
        resolveBuilderComponentComparisonEntryState(detail, pageState),
      ]),
  );
}

export function BuilderComponentComparisonPage({
  catalogs,
  marketOffers = {},
}: {
  catalogs: BuilderCatalogs;
  marketOffers?: Record<string, BuilderPublicMarketOffer>;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { setSelection } = useBuilderSelection();
  const {
    isReady: isComparisonSelectionReady,
    replaceSelection: replacePersistedComparisonSelection,
  } = useBuilderComparisonSelection();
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

  useEffect(() => {
    if (
      parsedQuery.isInvalid ||
      resolution.isInvalid ||
      !isComparisonSelectionReady ||
      !resolution.category ||
      resolution.details.length === 0
    ) {
      return;
    }

    replacePersistedComparisonSelection({
      version: BUILDER_COMPARISON_SELECTION_VERSION,
      category: resolution.category,
      componentSlugs: resolution.details.map(
        (detail) => detail.componentSlug,
      ),
    });
  }, [
    parsedQuery.isInvalid,
    isComparisonSelectionReady,
    replacePersistedComparisonSelection,
    resolution.category,
    resolution.details,
    resolution.isInvalid,
  ]);

  const handleSelect = (detail: BuilderComparisonDetail) => {
    const currentSelection = selectionRef.current;

    if (detail.categorySlug === "fc-esc-stack") {
      const currentState = stateByComponentId.get(detail.componentId);

      if (!currentState?.canSelect) {
        return;
      }

      const nextSelection = selectFcEscStack(
        currentSelection,
        detail.componentId,
      );
      selectionRef.current = nextSelection;
      setSelection(nextSelection);
      setSelectionMessage("Stack FC + ESC sélectionnée.");
      return;
    }

    const pageState = getSelectionPageState({
      slug: detail.categorySlug,
      selection: currentSelection,
      catalogs,
      t: createFrenchCompatTranslator(),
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

  const handleRemove = (detail: BuilderComparisonDetail) => {
    router.replace(
      createBuilderComponentComparisonPath({
        category: resolution.category,
        componentSlugs: resolution.details
          .filter((candidate) => candidate.componentId !== detail.componentId)
          .map((candidate) => candidate.componentSlug),
      }),
    );
  };

  if (!isReady) {
    return (
      <main className="byfpv-builder-page min-h-screen px-5 py-8 sm:px-8">
        <section className="mx-auto flex max-w-6xl flex-col gap-8">
          <header className="max-w-3xl">
            <Link
              href="/builder"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--byfpv-text)] underline-offset-4 hover:text-[var(--byfpv-accent)] hover:underline focus:outline-none focus:ring-2 focus:ring-[var(--byfpv-accent)]"
            >
              <span aria-hidden="true">←</span> Retour à la configuration
            </Link>
            <h1 className="mt-6 text-4xl font-bold tracking-normal text-[var(--byfpv-text)] sm:text-5xl">
              Comparer des composants
            </h1>
            <p
              aria-live="polite"
              className="mt-6 rounded-xl border border-[var(--byfpv-border)] bg-[var(--byfpv-surface)] p-5 text-sm font-semibold leading-6 text-[var(--byfpv-muted)]"
            >
              Restauration de la configuration…
            </p>
          </header>
        </section>
      </main>
    );
  }

  return (
    <main className="byfpv-builder-page min-h-screen px-5 py-8 sm:px-8">
      <section className="mx-auto flex max-w-6xl flex-col gap-8">
        <header className="max-w-3xl">
          <Link
            href="/builder"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--byfpv-text)] underline-offset-4 hover:text-[var(--byfpv-accent)] hover:underline focus:outline-none focus:ring-2 focus:ring-[var(--byfpv-accent)]"
          >
            <span aria-hidden="true">←</span> Retour à la configuration
          </Link>
          <h1 className="mt-6 text-4xl font-bold tracking-normal text-[var(--byfpv-text)] sm:text-5xl">
            Comparer des composants
          </h1>
          <p className="mt-5 text-lg leading-8 text-[var(--byfpv-muted)]">
            Compare deux à quatre composants d’une même catégorie, puis
            sélectionne explicitement une option compatible si elle convient à
            la configuration courante.
          </p>
        </header>

        {parsedQuery.isInvalid || resolution.isInvalid ? (
          <p
            role="status"
            className="rounded-xl border border-[var(--byfpv-border)] bg-[var(--byfpv-surface)] p-4 text-sm font-semibold leading-6 text-[var(--byfpv-muted)]"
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

        <p aria-live="polite" className="text-sm font-semibold text-[var(--byfpv-muted)]">
          {selectionMessage}
        </p>

        {resolution.details.length === 0 ? (
          <section className="rounded-xl border border-[var(--byfpv-border)] bg-[var(--byfpv-surface)] p-5">
            <h2 className="text-2xl font-bold tracking-normal text-[var(--byfpv-text)]">
              Préparer la comparaison
            </h2>
            <p className="mt-3 text-sm leading-6 text-[var(--byfpv-muted)]">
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
                  onRemove={handleRemove}
                  offer={
                    marketOffers[
                      createBuilderPublicMarketOfferTargetKey(
                        detail.categorySlug === "fc-esc-stack"
                          ? "bundle"
                          : "component",
                        detail.componentId,
                      )
                    ] ?? null
                  }
                />
              ) : null;
            })}
          </section>
        )}

        {resolution.details.length === 1 ? (
          <p className="rounded-xl border border-[var(--byfpv-border)] bg-[var(--byfpv-surface)] p-5 text-sm font-semibold leading-6 text-[var(--byfpv-muted)]">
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
