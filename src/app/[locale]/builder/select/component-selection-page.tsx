"use client";

import { useLocale, useTranslations } from "next-intl";
import { Link } from "../../../../i18n/navigation";
import { useRouter } from "../../../../i18n/navigation";
import { Suspense, useMemo, useState } from "react";
import {
  createBuilderPublicMarketOfferTargetKey,
  getBestKnownBuilderPublicMarketOfferPriceCents,
  type BuilderPublicMarketOffer,
} from "../../../../features/builder/builder-public-market-offer";
import {
  getComponentFamilyAxes,
  sortComponentFamilyVariants,
} from "@/features/catalog/component-families";
import {
  buildFilterRows,
  chooseDisplayedEntry,
  describeFacets,
  filterRows,
  sanitizeFilterState,
  sortDisplayedRows,
  type FilterEntryBase,
  type FilterFamilyRef,
  type FilterRow,
} from "@/features/catalog-filters/catalog-filter-engine";
import {
  getCategoryFilterDefinitions,
  LEGACY_FILTER_URL_KEYS,
} from "@/features/catalog-filters/category-filter-definitions";
import { CatalogFilterLayout } from "@/features/catalog-filters/ui/catalog-filter-layout";
import {
  CatalogListingCard,
  type ListingCardTone,
} from "@/features/catalog-filters/ui/catalog-listing-card";
import { useCatalogFilterUrlState } from "@/features/catalog-filters/ui/use-catalog-filter-url-state";
import type { CompatibilityStatus } from "../builder-compatibility-status";
import { createBuilderComponentDetailPath } from "../builder-component-detail";
import {
  applyBuilderSelectionChange,
  getSelectionPageState,
  type SelectableComponentRouteSlug,
  type SelectionPageOption,
  type SelectionPageState,
} from "../builder-selection-adapters";
import type { BuilderCatalogs } from "../load-builder-catalogs";
import { useSanitizedBuilderSelection } from "../use-sanitized-builder-selection";
import { useBuilderSelection } from "../builder-selection-provider";
import { BuilderComparisonToggle } from "../builder-comparison-entrypoints";
import { getSelectionPriceCents, SelectionPrice } from "./selection-price";
import { SelectionResultGroups, type SelectionGroupKey } from "./selection-result-groups";

/** Familles de la catégorie, par slug de variante (chargées côté serveur). */
export type SelectionFamilies = Readonly<Record<string, FilterFamilyRef>>;

type SelectionEntry = FilterEntryBase & {
  component: SelectionPageOption["component"];
  option: SelectionPageOption;
  offer: BuilderPublicMarketOffer | null;
};

const STATUS_RANK: Record<CompatibilityStatus, number> = {
  compatible: 0,
  warning: 1,
  "missing-data": 1,
  incompatible: 2,
};

function groupOf(status: CompatibilityStatus): SelectionGroupKey {
  return status === "compatible" ? "compatible" : status === "incompatible" ? "incompatible" : "review";
}

function toneOf(status: CompatibilityStatus): ListingCardTone {
  return status === "compatible" ? "compatible" : status === "incompatible" ? "incompatible" : "review";
}

function DetailList({ details }: { details: { labelKey: string; value: string }[] }) {
  const t = useTranslations("Builder.specs");

  return (
    <dl className="grid gap-3 text-sm sm:grid-cols-2">
      {details.map((detail) => (
        <div key={detail.labelKey} className="min-w-0">
          <dt className="font-medium text-[var(--byfpv-muted)]">{t(detail.labelKey)}</dt>
          <dd className="mt-1 break-words font-semibold text-[var(--byfpv-text)]">{detail.value}</dd>
        </div>
      ))}
    </dl>
  );
}

function SecondaryDetails({ option }: { option: SelectionPageOption }) {
  const t = useTranslations("Builder.selectionPage");
  if (option.secondaryDetails.length === 0) return null;

  return (
    <details className="group border-t border-[var(--byfpv-border)] pt-2 text-xs">
      <summary className="flex cursor-pointer list-none items-center gap-1.5 font-medium text-[var(--byfpv-muted)] [&::-webkit-details-marker]:hidden">
        <svg aria-hidden="true" viewBox="0 0 24 24" width="14" height="14" fill="none" className="inline-block shrink-0 transition-transform group-open:rotate-90">
          <path d="M9 6l6 6-6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        {t("viewDetails")}
      </summary>
      <div className="mt-3">
        <DetailList details={option.secondaryDetails} />
      </div>
    </details>
  );
}

/** Libellé court d'une variante : les seuls axes de famille qui varient
 * (connecteur, polarisation, longueur ; KV, rotation). */
function useVariantLabel(componentType: SelectableComponentRouteSlug) {
  const tDetail = useTranslations("Builder.detail");
  const tSpec = useTranslations("SpecValue");
  const axes = getComponentFamilyAxes(componentType);

  return (entry: SelectionEntry, row: FilterRow<SelectionEntry>) => {
    const specification = (candidate: SelectionEntry) =>
      candidate.component.specifications as unknown as Record<string, unknown>;
    const parts = axes.flatMap((axis) => {
      const values = new Set(row.entries.map((candidate) => specification(candidate)[axis.specificationKey] ?? null));
      if (values.size < 2) return [];
      const value = specification(entry)[axis.specificationKey];
      if (typeof value !== "string" && typeof value !== "number") return [tSpec("notSpecified")];
      if (axis.unit === "mm") return [tDetail("variantValueMm", { value })];
      if (axis.unit === "kv") return [tDetail("variantValueKv", { value })];
      return [String(value)];
    });
    return parts.length > 0 ? parts.join(" · ") : entry.component.model;
  };
}

function SelectionCard({
  componentType,
  row,
  matching,
  displayed,
  hasVerdict,
  onShowVariant,
  onSelect,
  variantLabel,
}: {
  componentType: SelectableComponentRouteSlug;
  row: FilterRow<SelectionEntry>;
  matching: readonly SelectionEntry[];
  displayed: SelectionEntry;
  hasVerdict: boolean;
  onShowVariant: (rowKey: string, slug: string) => void;
  onSelect: (componentId: string) => void;
  variantLabel: (entry: SelectionEntry, row: FilterRow<SelectionEntry>) => string;
}) {
  const t = useTranslations("Builder.selectionPage");
  const tCommon = useTranslations("Common");
  const tCard = useTranslations("CatalogComponentCard");
  const { component, option } = displayed;
  const status = option.compatibilityStatus;
  const isIncompatible = hasVerdict && status === "incompatible";
  const detailPath = createBuilderComponentDetailPath(componentType, component.slug);
  const orderedVariants = sortComponentFamilyVariants(componentType, row.entries.map((entry) => entry.component));
  const messages = !hasVerdict
    ? []
    : (status === "compatible" ? option.compatibilityMessages : option.incompatibilityMessages).map((text) => ({
        text,
        tone: toneOf(status),
      }));

  return (
    <CatalogListingCard
      headingId={`option-${row.key}`}
      brand={component.brand}
      title={row.family ? row.family.name : component.model}
      renderTitleLink={
        detailPath
          ? (title) => (
              <Link href={detailPath} className="underline-offset-4 hover:underline">
                {title}
              </Link>
            )
          : undefined
      }
      imageUrl={component.imageUrl}
      imageAlt={tCommon("componentImageAlt", { brand: component.brand, model: component.model })}
      imagePlaceholder={tCard("imageComingSoon")}
      familyName={row.family?.name ?? null}
      displayedVariantLabel={row.family ? variantLabel(displayed, row) : null}
      specsLine={option.primaryDetails.map((detail) => detail.value).join(" · ")}
      variants={orderedVariants.map((variant) => {
        const entry = row.entries.find((candidate) => candidate.component.slug === variant.slug)!;
        const variantStatus = entry.option.compatibilityStatus;
        return {
          key: variant.slug,
          label: variantLabel(entry, row),
          isDisplayed: entry === displayed,
          matchesFilters: matching.includes(entry),
          tone: hasVerdict ? toneOf(variantStatus) : undefined,
          toneLabel: hasVerdict ? t(`compatibilityStatus.${variantStatus}`) : undefined,
          onSelect: () => onShowVariant(row.key, variant.slug),
        };
      })}
      status={hasVerdict ? { tone: toneOf(status), label: t(`compatibilityStatus.${status}`) } : null}
      messages={messages}
      price={<SelectionPrice offer={displayed.offer} fallbackPriceCents={component.priceCents} />}
      details={<SecondaryDetails option={option} />}
      isDimmed={isIncompatible}
      actions={
        <>
          <button
            type="button"
            disabled={!hasVerdict || isIncompatible}
            aria-pressed={option.isSelected}
            onClick={() => onSelect(component.id)}
            className={`flex min-h-10 basis-full items-center justify-center rounded-lg px-3 text-sm font-semibold outline-none sm:flex-1 sm:basis-auto transition-colors focus:ring-2 focus:ring-[var(--byfpv-accent)] disabled:cursor-not-allowed disabled:opacity-50 ${
              option.isSelected
                ? "bg-[var(--byfpv-accent)] text-[var(--byfpv-bg)]"
                : "border border-[color:var(--byfpv-accent)]/40 bg-[color:var(--byfpv-accent)]/10 text-[var(--byfpv-text)] hover:border-[var(--byfpv-accent)] hover:bg-[color:var(--byfpv-accent)]/20 hover:text-[var(--byfpv-accent-text)]"
            }`}
          >
            {isIncompatible ? t("incompatible") : option.isSelected ? t("selected") : t("select")}
          </button>
          {detailPath ? (
            <Link
              href={detailPath}
              className="flex min-h-10 flex-1 items-center justify-center whitespace-nowrap rounded-lg border border-[var(--byfpv-border)] px-3 text-sm font-semibold text-[var(--byfpv-muted)] sm:flex-none outline-none transition-colors hover:border-[var(--byfpv-accent)] hover:text-[var(--byfpv-accent-text)] focus:ring-2 focus:ring-[var(--byfpv-accent)]"
            >
              {t("viewSheet")}
            </Link>
          ) : null}
          <BuilderComparisonToggle
            compact
            product={{ category: componentType, slug: component.slug, brand: component.brand, model: component.model }}
          />
        </>
      }
    />
  );
}

function ComponentSelectionPageError({ onReset }: { onReset: () => void }) {
  const t = useTranslations("Builder.selectionPage");

  return (
    <main className="byfpv-builder-page px-5 py-8 sm:px-8">
      <section className="byfpv-builder-container flex flex-col gap-8">
        <header className="max-w-3xl">
          <Link
            href="/builder"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--byfpv-text)] underline-offset-4 hover:text-[var(--byfpv-accent-text)] hover:underline focus:outline-none focus:ring-2 focus:ring-zinc-300"
          >
            <span aria-hidden="true">←</span> {t("backToConfiguration")}
          </Link>
          <p role="alert" className="mt-6 rounded-md border border-zinc-200 bg-zinc-50 p-5 text-sm font-semibold leading-6 text-zinc-700">
            {t("loadError")}
          </p>
          <button
            type="button"
            onClick={onReset}
            className="mt-4 inline-flex min-h-10 items-center justify-center rounded-md border border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] px-4 py-2 text-sm font-semibold text-[var(--byfpv-text)]"
          >
            {t("loadErrorReset")}
          </button>
        </header>
      </section>
    </main>
  );
}

/** Building the options list combines the persisted selection with the
 * current catalog's compatibility rules and runs directly in the render
 * body — same failure mode as `sanitizeBuilderSelectionIds`
 * (use-sanitized-builder-selection.ts), just for this page's own list
 * instead of the shared selection. Left unguarded, any exception here
 * crashed the whole route to Next's generic error boundary with no way
 * back short of a full reset from another page. */
function getSelectionPageStateSafely(params: Parameters<typeof getSelectionPageState>[0]) {
  try {
    return { pageState: getSelectionPageState(params), hadError: false as const };
  } catch (error) {
    console.error("Échec du calcul des options de sélection du builder :", error);
    return { pageState: null, hadError: true as const };
  }
}

function ComponentSelectionPageLoading() {
  const t = useTranslations("Builder.selectionPage");

  return (
    <main className="byfpv-builder-page px-5 py-8 sm:px-8">
      <section className="byfpv-builder-container flex flex-col gap-8">
        <header className="max-w-3xl">
          <Link
            href="/builder"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--byfpv-text)] underline-offset-4 hover:text-[var(--byfpv-accent-text)] hover:underline focus:outline-none focus:ring-2 focus:ring-zinc-300"
          >
            <span aria-hidden="true">←</span> {t("backToConfiguration")}
          </Link>
          <h1 className="mt-6 text-4xl font-bold tracking-normal text-zinc-950 sm:text-5xl">{t("loadingTitle")}</h1>
          <p aria-live="polite" className="mt-6 rounded-md border border-zinc-200 bg-zinc-50 p-5 text-sm font-semibold leading-6 text-zinc-700">
            {t("restoring")}
          </p>
        </header>
      </section>
    </main>
  );
}

/** Bandeau au-dessus de la liste : étape précédente manquante (bandeau
 * neutre + lien vers cette étape), pièce qui couvre déjà cette étape, ou
 * aucune option compatible avec une pièce déjà choisie. */
function SelectionNotice({ pageState }: { pageState: SelectionPageState }) {
  const t = useTranslations("Builder.selectionPage");
  const tPrerequisite = useTranslations("CatalogFilters.prerequisite");
  const tTargets = useTranslations("Builder.prerequisites.targets");
  if (!pageState.message) return null;

  return (
    <div role="status" className="flex flex-col items-start gap-3 rounded-xl border border-[var(--byfpv-border)] bg-[var(--byfpv-surface)] p-5">
      {pageState.missingPrerequisite ? (
        <p className="text-sm font-bold text-[var(--byfpv-text)]">{tPrerequisite("title")}</p>
      ) : null}
      <p className="text-sm leading-6 text-[var(--byfpv-muted)]">{pageState.message}</p>
      {pageState.missingPrerequisite ? (
        <Link href={pageState.missingPrerequisite.path} className="byfpv-accent-button inline-flex min-h-9 items-center justify-center px-4 text-sm">
          {tPrerequisite("goTo", { target: tTargets(pageState.missingPrerequisite.target) })}
        </Link>
      ) : pageState.changePrerequisiteRedirect ? (
        <Link href={pageState.changePrerequisiteRedirect.path} className="byfpv-accent-button inline-flex min-h-9 items-center justify-center px-4 text-sm">
          {t(`changePrerequisite.${pageState.changePrerequisiteRedirect.prerequisiteKey}`)}
        </Link>
      ) : null}
    </div>
  );
}

function ComponentSelectionPageContent({
  componentType,
  catalogs,
  marketOffers = {},
  families = {},
}: {
  componentType: SelectableComponentRouteSlug;
  catalogs: BuilderCatalogs;
  marketOffers?: Record<string, BuilderPublicMarketOffer>;
  families?: SelectionFamilies;
}) {
  const t = useTranslations("Builder.selectionPage");
  const tFilters = useTranslations("CatalogFilters");
  const tRoot = useTranslations();
  const locale = useLocale();
  const router = useRouter();
  const { setSelection, resetSelection } = useBuilderSelection();
  const { selection, isReady } = useSanitizedBuilderSelection(catalogs);
  const definitions = getCategoryFilterDefinitions(componentType);
  const [urlState, setFilterState] = useCatalogFilterUrlState(definitions, {
    legacyKeys: LEGACY_FILTER_URL_KEYS[componentType],
  });
  // Variante affichée choisie par un clic sur une puce, par ligne.
  const [shownVariants, setShownVariants] = useState<Record<string, string>>({});
  const variantLabel = useVariantLabel(componentType);
  const labelContext = useMemo(() => ({ t: tFilters, locale }), [tFilters, locale]);

  if (!isReady) {
    return <ComponentSelectionPageLoading />;
  }

  const { pageState, hadError } = getSelectionPageStateSafely({ slug: componentType, selection, catalogs, t: tRoot });

  if (hadError || !pageState) {
    return <ComponentSelectionPageError onReset={resetSelection} />;
  }

  // Sans verdict (étape précédente manquante, pièce couverte par une
  // autre) : la liste reste consultable, sans « Incompatible » par défaut.
  const hasVerdict = !pageState.isDisabled;
  const entries: SelectionEntry[] = pageState.options.map((option) => {
    const offer = marketOffers[createBuilderPublicMarketOfferTargetKey("component", option.component.id)] ?? null;
    return {
      component: option.component,
      option,
      offer,
      priceCents: getSelectionPriceCents(offer, option.component.priceCents),
      hasOffer: getBestKnownBuilderPublicMarketOfferPriceCents(offer) !== null,
    };
  });
  const rows = buildFilterRows(entries, (entry) => families[entry.component.slug] ?? null);
  const state = sanitizeFilterState(urlState, describeFacets(rows, definitions, urlState, labelContext));
  const facets = describeFacets(rows, definitions, state, labelContext);
  const rank = hasVerdict ? (entry: SelectionEntry) => STATUS_RANK[entry.option.compatibilityStatus] : undefined;
  const sorted = sortDisplayedRows(
    filterRows(rows, definitions, state).map((match) => {
      const order = sortComponentFamilyVariants(componentType, match.row.entries.map((entry) => entry.component)).map(
        (component) => component.slug,
      );
      const best = chooseDisplayedEntry(match.matching, {
        rank,
        isPreferred: (entry) => entry.option.isSelected,
        fallbackOrder: (first, second) => order.indexOf(first.component.slug) - order.indexOf(second.component.slug),
      });
      const clicked = match.row.entries.find((entry) => entry.component.slug === shownVariants[match.row.key]);
      // Le groupe suit la meilleure variante qui correspond, pas la puce
      // cliquée : la carte ne change pas de groupe sous le doigt.
      return { ...match, displayed: clicked ?? best, best };
    }),
    state.sort,
    { rank: rank ? (entry) => rank(entry) : undefined },
  );
  // Tri par groupe sur la meilleure variante (le tri ci-dessus range par la
  // variante affichée, identique sauf après un clic sur une puce).
  const items = sorted.map((row) => ({
    key: row.row.key,
    group: groupOf(row.best.option.compatibilityStatus),
    card: (
      <SelectionCard
        componentType={componentType}
        row={row.row}
        matching={row.matching}
        displayed={row.displayed}
        hasVerdict={hasVerdict}
        variantLabel={variantLabel}
        onShowVariant={(rowKey, slug) => setShownVariants((current) => ({ ...current, [rowKey]: slug }))}
        onSelect={(componentId) => {
          setSelection(applyBuilderSelectionChange(selection, componentType, componentId));
          router.push("/builder");
        }}
      />
    ),
  }));
  const variantCount = sorted.reduce((count, row) => count + row.matching.length, 0);

  return (
    <main className="byfpv-builder-page px-5 py-8 sm:px-8">
      <section className="byfpv-builder-container flex flex-col gap-6">
        <header className="max-w-3xl">
          <Link
            href="/builder"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--byfpv-text)] underline-offset-4 hover:text-[var(--byfpv-accent-text)] hover:underline focus:outline-none focus:ring-2 focus:ring-zinc-300"
          >
            <span aria-hidden="true">←</span> {t("backToConfiguration")}
          </Link>
          <h1 className="mt-6 text-4xl font-bold tracking-normal text-zinc-950 sm:text-5xl">{t(`title.${componentType}`)}</h1>
          <p className="mt-4 text-lg leading-8 text-zinc-700">{t("description")}</p>
        </header>

        <SelectionNotice pageState={pageState} />

        <CatalogFilterLayout
          idPrefix={`select-${componentType}`}
          facets={facets}
          state={state}
          onChange={setFilterState}
          productCount={sorted.length}
          variantCount={variantCount}
          relevanceLabel={hasVerdict ? tFilters("sortBuilderRelevance") : undefined}
        >
          {sorted.length === 0 ? (
            <p className="rounded-xl border border-dashed border-[var(--byfpv-border)] p-5 text-sm font-semibold text-[var(--byfpv-muted)]">
              {tFilters("noResults")}
            </p>
          ) : (
            <SelectionResultGroups items={items} hasVerdict={hasVerdict} />
          )}
        </CatalogFilterLayout>
      </section>
    </main>
  );
}

export function ComponentSelectionPage(props: {
  componentType: SelectableComponentRouteSlug;
  catalogs: BuilderCatalogs;
  marketOffers?: Record<string, BuilderPublicMarketOffer>;
  families?: SelectionFamilies;
}) {
  return (
    <Suspense fallback={<ComponentSelectionPageLoading />}>
      <ComponentSelectionPageContent {...props} />
    </Suspense>
  );
}
