"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { formatComponentPrice } from "../../../features/builder/format-component-price";
import {
  createBuilderPublicMarketOfferTargetKey,
  getBestKnownBuilderPublicMarketOfferPriceCents,
  type BuilderPublicMarketOffer,
} from "../../../features/builder/builder-public-market-offer";
import type { BuilderComponentRouteSlug } from "@/features/builder/builder-component-routes";
import { createBuilderComponentDetailPath } from "../builder-component-detail";
import {
  applyBuilderSelectionChange,
  filterSelectionOptionsBySearch,
  getSelectionPageState,
  type SelectionPageOption,
} from "../builder-selection-adapters";
import type { BuilderCatalogs } from "../load-builder-catalogs";
import { useSanitizedBuilderSelection } from "../use-sanitized-builder-selection";
import { useBuilderSelection } from "../builder-selection-provider";
import { BuilderComparisonToggle } from "../builder-comparison-entrypoints";

function ComponentImage({ option }: { option: SelectionPageOption }) {
  const component = option.component;

  return (
    <div
      className="flex aspect-[16/9] items-center justify-center bg-zinc-100 bg-cover bg-center text-sm font-medium text-zinc-500"
      role={component.imageUrl ? "img" : undefined}
      aria-label={
        component.imageUrl
          ? `Image de ${component.brand} ${component.model}`
          : undefined
      }
      style={
        component.imageUrl
          ? { backgroundImage: `url(${component.imageUrl})` }
          : {}
      }
    >
      {component.imageUrl ? (
        <span className="sr-only">
          Image de {component.brand} {component.model}
        </span>
      ) : (
        "Image à venir"
      )}
    </div>
  );
}

function DetailList({
  details,
}: {
  details: { label: string; value: string }[];
}) {
  return (
    <dl className="grid gap-3 text-sm sm:grid-cols-2">
      {details.map((detail) => (
        <div key={detail.label} className="min-w-0">
          <dt className="font-medium text-zinc-500">{detail.label}</dt>
          <dd className="mt-1 break-words font-semibold text-zinc-950">
            {detail.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function ComponentCard({
  option,
  componentType,
  offer,
  onSelect,
}: {
  option: SelectionPageOption;
  componentType: BuilderComponentRouteSlug;
  offer: BuilderPublicMarketOffer | null;
  onSelect: (componentId: string) => void;
}) {
  const component = option.component;
  const offerPriceCents = getBestKnownBuilderPublicMarketOfferPriceCents(offer);
  const isListingPrice = offerPriceCents !== null && offer?.scope === "listing";
  const detailPath = createBuilderComponentDetailPath(componentType, component.slug);
  const status =
    option.compatibilityStatus === "compatible"
      ? "Compatible"
      : option.compatibilityStatus === "missing-data"
        ? "Compatibilité partielle — données manquantes"
        : "Incompatible";
  const statusBadgeClassName =
    option.compatibilityStatus === "compatible"
      ? "bg-[var(--byfpv-surface-raised)] text-[var(--byfpv-success)]"
      : option.compatibilityStatus === "missing-data"
        ? "bg-[var(--byfpv-surface-raised)] text-amber-400"
        : "bg-[var(--byfpv-surface-raised)] text-[var(--byfpv-danger)]";
  const buttonLabel = option.isSelected
    ? "Sélectionné"
    : option.compatibilityStatus === "incompatible"
      ? "Incompatible"
      : "Choisir";
  const messages =
    option.compatibilityStatus === "compatible"
      ? option.compatibilityMessages
      : option.incompatibilityMessages;

  return (
    <article className="min-w-0 overflow-hidden rounded-md border border-zinc-200 bg-white shadow-sm">
      <ComponentImage option={option} />

      <div className="flex flex-col gap-4 p-5">
        <header className="min-w-0">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="break-words text-sm font-semibold text-zinc-500">
                {component.brand}
              </p>
              <h2 className="mt-1 break-words text-xl font-bold tracking-normal text-zinc-950">
                {component.model}
              </h2>
            </div>
            <p
              className={`rounded-md px-2 py-1 text-xs font-semibold ${statusBadgeClassName}`}
            >
              {status}
            </p>
          </div>
          <p className="mt-2 text-sm font-semibold text-zinc-800">
            {formatComponentPrice(offerPriceCents ?? component.priceCents)}
          </p>
          {isListingPrice ? (
            <p className="mt-1 text-xs text-zinc-500">Prix de l’annonce</p>
          ) : null}
          {component.description ? (
            <p className="mt-3 break-words text-sm leading-6 text-zinc-700">
              {component.description}
            </p>
          ) : null}
        </header>

        <DetailList details={option.primaryDetails} />

        {messages.length > 0 ? (
          <ul className="space-y-2 text-sm leading-6 text-zinc-700">
            {messages.map((message) => (
              <li key={message} className="break-words">
                {message}
              </li>
            ))}
          </ul>
        ) : null}

        {option.secondaryDetails.length > 0 ? (
          <details className="rounded-md border border-zinc-200 p-3 text-sm">
            <summary className="cursor-pointer font-semibold text-zinc-800">
              Voir les détails
            </summary>
            <div className="mt-3">
              <DetailList details={option.secondaryDetails} />
            </div>
          </details>
        ) : null}

        <div className="flex flex-col gap-2 sm:flex-row">
          <button
            type="button"
            disabled={option.compatibilityStatus === "incompatible"}
            aria-pressed={option.isSelected}
            onClick={() => onSelect(component.id)}
            className={`min-h-11 rounded-md border px-4 py-2 text-sm font-semibold outline-none transition-colors focus:ring-2 focus:ring-[var(--byfpv-accent)] disabled:cursor-not-allowed disabled:border-zinc-200 disabled:bg-zinc-100 disabled:text-zinc-500 ${
              option.isSelected
                ? "border-transparent bg-[var(--byfpv-accent)] text-[var(--byfpv-bg)]"
                : "border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] text-[var(--byfpv-text)] hover:border-[var(--byfpv-accent)]"
            }`}
          >
            {buttonLabel}
          </button>
          {detailPath ? (
            <Link
              href={detailPath}
              className="inline-flex min-h-11 items-center justify-center rounded-md border border-zinc-300 px-4 py-2 text-sm font-semibold text-zinc-800 outline-none transition-colors hover:border-zinc-950 hover:text-zinc-950 focus:ring-2 focus:ring-zinc-300"
            >
              Voir la fiche
            </Link>
          ) : null}
          <BuilderComparisonToggle
            compact
            product={{
              category: componentType,
              slug: component.slug,
              brand: component.brand,
              model: component.model,
            }}
          />
        </div>
      </div>
    </article>
  );
}

export function ComponentSelectionPage({
  componentType,
  catalogs,
  marketOffers = {},
}: {
  componentType: BuilderComponentRouteSlug;
  catalogs: BuilderCatalogs;
  marketOffers?: Record<string, BuilderPublicMarketOffer>;
}) {
  const router = useRouter();
  const { setSelection } = useBuilderSelection();
  const { selection, isReady } = useSanitizedBuilderSelection(catalogs);
  const [searchQuery, setSearchQuery] = useState("");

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
              Sélection du composant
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

  const pageState = getSelectionPageState({
    slug: componentType,
    selection,
    catalogs,
  });
  const visibleOptions = filterSelectionOptionsBySearch(
    pageState.options,
    searchQuery,
  );

  const handleSelect = (componentId: string) => {
    const nextSelection = applyBuilderSelectionChange(
      selection,
      componentType,
      componentId,
    );

    setSelection(nextSelection);
    router.push("/builder");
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
            {pageState.title}
          </h1>
          <p className="mt-5 text-lg leading-8 text-zinc-700">
            {pageState.description}
          </p>
          <p className="mt-3 text-sm font-semibold text-zinc-600">
            {visibleOptions.length} option
            {visibleOptions.length > 1 ? "s" : ""} visible
            {visibleOptions.length > 1 ? "s" : ""}
          </p>
        </header>

        {pageState.message ? (
          <p className="rounded-md border border-zinc-200 bg-zinc-50 p-5 text-sm font-semibold leading-6 text-zinc-700">
            {pageState.message}
          </p>
        ) : null}

        <div>
          <label
            htmlFor="builder-component-search"
            className="text-sm font-semibold text-zinc-700"
          >
            Recherche
          </label>
          <input
            id="builder-component-search"
            type="search"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder={pageState.searchPlaceholder}
            className="mt-2 min-h-12 w-full rounded-md border border-zinc-300 px-4 py-2 text-base text-zinc-950 outline-none focus:border-zinc-950 focus:ring-2 focus:ring-zinc-300"
          />
        </div>

        {visibleOptions.length === 0 ? (
          <p className="rounded-md border border-zinc-200 bg-zinc-50 p-5 text-sm font-semibold text-zinc-700">
            {pageState.emptySearchMessage}
          </p>
        ) : (
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {visibleOptions.map((option) => (
              <ComponentCard
                key={option.component.id}
                option={option}
                componentType={componentType}
                offer={
                  marketOffers[
                    createBuilderPublicMarketOfferTargetKey(
                      "component",
                      option.component.id,
                    )
                  ] ?? null
                }
                onSelect={handleSelect}
              />
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
