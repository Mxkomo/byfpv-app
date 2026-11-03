"use client";

import { useLocale, useTranslations } from "next-intl";
import { Link } from "../../../../../i18n/navigation";
import { Suspense, useMemo } from "react";
import { useRouter } from "../../../../../i18n/navigation";
import {
  removeFcEscStack,
  selectFcEscStack,
} from "../../builder-fc-esc-stack-selection";
import type { BuilderCatalogs } from "../../load-builder-catalogs";
import { useBuilderSelection } from "../../builder-selection-provider";
import { useSanitizedBuilderSelection } from "../../use-sanitized-builder-selection";
import {
  evaluateFcEscStackCompatibility,
  type FcEscStackCompatibility,
} from "../../fc-esc-stack-compatibility";
import {
  createBuilderPublicMarketOfferTargetKey,
  getBestKnownBuilderPublicMarketOfferPriceCents,
  type BuilderPublicMarketOffer,
} from "../../../../../features/builder/builder-public-market-offer";
import type { CatalogFcEscStack } from "@/features/catalog/get-fc-esc-stacks";
import {
  buildFilterRows,
  chooseDisplayedEntry,
  describeFacets,
  filterRows,
  sanitizeFilterState,
  sortDisplayedRows,
  type FilterEntryBase,
} from "@/features/catalog-filters/catalog-filter-engine";
import {
  FC_ESC_STACK_FILTERS,
  LEGACY_FILTER_URL_KEYS,
} from "@/features/catalog-filters/category-filter-definitions";
import { CatalogFilterLayout } from "@/features/catalog-filters/ui/catalog-filter-layout";
import { CatalogListingCard, type ListingCardTone } from "@/features/catalog-filters/ui/catalog-listing-card";
import { useCatalogFilterUrlState } from "@/features/catalog-filters/ui/use-catalog-filter-url-state";
import { FcEscStackSelectionEmptyState } from "./stack-selection-empty-state";
import { BuilderComparisonToggle } from "../../builder-comparison-entrypoints";
import { getSelectionPriceCents, SelectionPrice } from "../selection-price";
import { SelectionResultGroups, type SelectionGroupKey } from "../selection-result-groups";

/** Combines the current selection with the catalog's compatibility rules
 * for one stack and would otherwise run directly in a `.map()` over every
 * visible stack — same failure mode as `sanitizeBuilderSelectionIds`
 * (use-sanitized-builder-selection.ts), one card among many. React does
 * not isolate a `.map()`'d child's render exception from its siblings on
 * its own, so the try/catch has to wrap each stack's own computation for
 * one stack's bad data to fail without taking the whole page (and every
 * other stack card) down with it. */
export function evaluateFcEscStackCompatibilitySafely(
  params: Parameters<typeof evaluateFcEscStackCompatibility>[0],
): { compatibility: FcEscStackCompatibility; hadError: false } | { compatibility: null; hadError: true } {
  try {
    return { compatibility: evaluateFcEscStackCompatibility(params), hadError: false };
  } catch (error) {
    console.error(
      `Échec du calcul de compatibilité pour la stack ${params.stack.id} :`,
      error,
    );
    return { compatibility: null, hadError: true };
  }
}

function FcEscStackSelectionLoading() {
  const t = useTranslations("Builder.selectionPage.stack");

  return (
    <main className="byfpv-builder-page px-5 py-8 sm:px-8">
      <section className="byfpv-builder-container">
        <p role="status" className="text-[var(--byfpv-muted)]">
          {t("loading")}
        </p>
      </section>
    </main>
  );
}

type StackEntry = FilterEntryBase & {
  component: CatalogFcEscStack;
  offer: BuilderPublicMarketOffer | null;
  evaluation: ReturnType<typeof evaluateFcEscStackCompatibilitySafely>;
};

const STACK_STATUS: Record<FcEscStackCompatibility["status"], { group: SelectionGroupKey; tone: ListingCardTone; rank: number }> = {
  compatible: { group: "compatible", tone: "compatible", rank: 0 },
  // Avertissement (prise à remplacer…) : « à vérifier », avec son message,
  // comme les antennes avec adaptateur.
  warning: { group: "review", tone: "review", rank: 1 },
  indeterminate: { group: "review", tone: "review", rank: 1 },
  incompatible: { group: "incompatible", tone: "incompatible", rank: 2 },
};

/** Une stack dont le calcul de compatibilité a échoué reste visible (avec
 * son message d'erreur) dans « à vérifier ». */
function stackStatus(entry: StackEntry) {
  return entry.evaluation.compatibility ? STACK_STATUS[entry.evaluation.compatibility.status] : STACK_STATUS.indeterminate;
}

function StackCard({
  entry,
  replacesStandalone,
  isSelected,
  onSelect,
}: {
  entry: StackEntry;
  /** Un ESC et/ou un FC seuls sont déjà choisis : la stack les remplacera. */
  replacesStandalone: boolean;
  isSelected: boolean;
  onSelect: () => void;
}) {
  const t = useTranslations("Builder.selectionPage");
  const tCommon = useTranslations("Common");
  const tCard = useTranslations("CatalogComponentCard");
  const stack = entry.component;
  const compatibility = entry.evaluation.compatibility;
  const status = stackStatus(entry);
  const isIncompatible = compatibility?.status === "incompatible";
  const detailPath = `/builder/components/fc-esc-stack/${stack.slug}`;

  return (
    <CatalogListingCard
      headingId={`stack-${stack.id}`}
      brand={stack.brand}
      title={stack.model}
      renderTitleLink={(title) => (
        <Link href={detailPath} className="underline-offset-4 hover:underline">
          {title}
        </Link>
      )}
      imageUrl={stack.imageUrl}
      imageAlt={tCommon("componentImageAlt", { brand: stack.brand, model: stack.model })}
      imagePlaceholder={tCard("imageComingSoon")}
      familyName={null}
      displayedVariantLabel={null}
      specsLine={`${stack.mountPatternMm} · ${stack.fcEscConnection} · ${stack.totalWeightGrams} g`}
      variants={[]}
      status={
        compatibility
          ? {
              tone: status.tone,
              label: t(`compatibilityStatus.${compatibility.status === "indeterminate" ? "warning" : compatibility.status}`),
            }
          : null
      }
      messages={
        compatibility
          ? compatibility.messages.map((text) => ({ text, tone: status.tone }))
          : [{ text: t("stack.loadError"), tone: "incompatible" }]
      }
      price={<SelectionPrice offer={entry.offer} fallbackPriceCents={stack.priceCents} />}
      isDimmed={isIncompatible}
      actions={
        <>
          <button
            type="button"
            disabled={isIncompatible || !compatibility}
            aria-pressed={isSelected}
            onClick={onSelect}
            className={`flex min-h-10 basis-full items-center justify-center rounded-lg px-3 text-sm font-semibold outline-none sm:flex-1 sm:basis-auto transition-colors focus:ring-2 focus:ring-[var(--byfpv-accent)] disabled:cursor-not-allowed disabled:opacity-50 ${
              isSelected
                ? "bg-[var(--byfpv-accent)] text-[var(--byfpv-bg)]"
                : "border border-[color:var(--byfpv-accent)]/40 bg-[color:var(--byfpv-accent)]/10 text-[var(--byfpv-text)] hover:border-[var(--byfpv-accent)] hover:bg-[color:var(--byfpv-accent)]/20 hover:text-[var(--byfpv-accent-text)]"
            }`}
          >
            {isSelected ? t("selected") : replacesStandalone ? t("stack.selectReplacing") : t("select")}
          </button>
          <Link
            href={detailPath}
            className="flex min-h-10 flex-1 items-center justify-center whitespace-nowrap rounded-lg border border-[var(--byfpv-border)] px-3 text-sm font-semibold text-[var(--byfpv-muted)] sm:flex-none outline-none transition-colors hover:border-[var(--byfpv-accent)] hover:text-[var(--byfpv-accent-text)] focus:ring-2 focus:ring-[var(--byfpv-accent)]"
          >
            {t("viewSheet")}
          </Link>
          <BuilderComparisonToggle
            compact
            product={{ category: "fc-esc-stack", slug: stack.slug, brand: stack.brand, model: stack.model }}
          />
        </>
      }
    />
  );
}

function FcEscStackSelectionContent({
  catalogs,
  marketOffers = {},
}: {
  catalogs: BuilderCatalogs;
  marketOffers?: Record<string, BuilderPublicMarketOffer>;
}) {
  const t = useTranslations("Builder.selectionPage");
  const tFilters = useTranslations("CatalogFilters");
  const tRoot = useTranslations();
  const locale = useLocale();
  const router = useRouter();
  const { setSelection } = useBuilderSelection();
  const { selection, isReady } = useSanitizedBuilderSelection(catalogs);
  const [urlState, setFilterState] = useCatalogFilterUrlState(FC_ESC_STACK_FILTERS, {
    legacyKeys: LEGACY_FILTER_URL_KEYS["fc-esc-stack"],
  });
  const labelContext = useMemo(() => ({ t: tFilters, locale }), [tFilters, locale]);
  // Un ESC ou un FC choisis seuls ne bloquent pas : choisir une stack les
  // remplace (selectFcEscStack vide escId et flightControllerId).
  const standaloneEsc = catalogs.escs.find((esc) => esc.id === selection.escId);
  const standaloneFlightController = catalogs.flightControllers.find((fc) => fc.id === selection.flightControllerId);
  const replacesStandalone = Boolean(standaloneEsc || standaloneFlightController);
  const replacementNotice = standaloneEsc && standaloneFlightController
    ? t("stack.replacesBoth", {
        esc: `${standaloneEsc.brand} ${standaloneEsc.model}`,
        flightController: `${standaloneFlightController.brand} ${standaloneFlightController.model}`,
      })
    : standaloneEsc
      ? t("stack.replacesEsc", { esc: `${standaloneEsc.brand} ${standaloneEsc.model}` })
      : standaloneFlightController
        ? t("stack.replacesFlightController", {
            flightController: `${standaloneFlightController.brand} ${standaloneFlightController.model}`,
          })
        : null;
  const stacks = catalogs.fcEscStacks;

  if (!isReady) {
    return <FcEscStackSelectionLoading />;
  }

  const entries: StackEntry[] = stacks.map((stack) => {
    const offer = marketOffers[createBuilderPublicMarketOfferTargetKey("bundle", stack.id)] ?? null;
    return {
      component: stack,
      offer,
      priceCents: getSelectionPriceCents(offer, stack.priceCents),
      hasOffer: getBestKnownBuilderPublicMarketOfferPriceCents(offer) !== null,
      evaluation: evaluateFcEscStackCompatibilitySafely({ stack, selection, catalogs, t: tRoot }),
    };
  });
  const rows = buildFilterRows(entries, () => null);
  const state = sanitizeFilterState(urlState, describeFacets(rows, FC_ESC_STACK_FILTERS, urlState, labelContext));
  const facets = describeFacets(rows, FC_ESC_STACK_FILTERS, state, labelContext);
  const rank = (entry: StackEntry) => stackStatus(entry).rank;
  const sorted = sortDisplayedRows(
    filterRows(rows, FC_ESC_STACK_FILTERS, state).map((match) => ({
      ...match,
      displayed: chooseDisplayedEntry(match.matching),
    })),
    state.sort,
    { rank },
  );

  return (
    <main className="byfpv-builder-page px-5 py-8 sm:px-8">
      <section className="byfpv-builder-container flex flex-col gap-6">
        <header>
          <Link
            href="/builder"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--byfpv-text)] underline-offset-4 hover:text-[var(--byfpv-accent-text)] hover:underline"
          >
            <span aria-hidden="true">←</span> {t("backToConfiguration")}
          </Link>
          <h1 className="mt-6 text-[30px] font-bold sm:text-[34px]">{t("title.fc-esc-stack")}</h1>
          <p className="mt-2 max-w-3xl text-base text-[var(--byfpv-muted)]">{t("stack.description")}</p>
          {replacementNotice ? (
            <p role="status" className="byfpv-builder-panel mt-5 p-4 text-sm text-[var(--byfpv-muted)]">{replacementNotice}</p>
          ) : null}
          {selection.fcEscStackId ? (
            <button
              type="button"
              className="mt-5 rounded-[10px] border border-[var(--byfpv-border)] bg-[var(--byfpv-surface-raised)] px-4 py-2 text-sm font-semibold"
              onClick={() => setSelection(removeFcEscStack(selection))}
            >
              {t("stack.remove")}
            </button>
          ) : null}
        </header>
        {stacks.length === 0 ? (
          <FcEscStackSelectionEmptyState />
        ) : (
          <CatalogFilterLayout
            idPrefix="select-fc-esc-stack"
            facets={facets}
            state={state}
            onChange={setFilterState}
            productCount={sorted.length}
            variantCount={sorted.length}
            relevanceLabel={tFilters("sortBuilderRelevance")}
          >
            {sorted.length === 0 ? (
              <p className="rounded-xl border border-dashed border-[var(--byfpv-border)] p-5 text-sm font-semibold text-[var(--byfpv-muted)]">
                {t("stack.noResultsForFilters")}
              </p>
            ) : (
              <SelectionResultGroups
                hasVerdict
                items={sorted.map(({ displayed }) => ({
                  key: displayed.component.id,
                  group: stackStatus(displayed).group,
                  card: (
                    <StackCard
                      entry={displayed}
                      replacesStandalone={replacesStandalone}
                      isSelected={selection.fcEscStackId === displayed.component.id}
                      onSelect={() => {
                        setSelection(selectFcEscStack(selection, displayed.component.id));
                        router.push("/builder");
                      }}
                    />
                  ),
                }))}
              />
            )}
          </CatalogFilterLayout>
        )}
      </section>
    </main>
  );
}

export function FcEscStackSelectionPage(props: {
  catalogs: BuilderCatalogs;
  marketOffers?: Record<string, BuilderPublicMarketOffer>;
}) {
  return (
    <Suspense fallback={<FcEscStackSelectionLoading />}>
      <FcEscStackSelectionContent {...props} />
    </Suspense>
  );
}
