"use client";

import { useLocale, useTranslations } from "next-intl";
import { Suspense, useMemo, useState } from "react";
import { Link } from "../../../../i18n/navigation";
import {
  createBuilderPublicMarketOfferTargetKey,
  getBestKnownBuilderPublicMarketOfferPriceCents,
  type BuilderPublicMarketOffer,
} from "@/features/builder/builder-public-market-offer";
import { createComponentFamilyPath, sortComponentFamilyVariants } from "@/features/catalog/component-families";
import type { CatalogFcEscStack } from "@/features/catalog/get-fc-esc-stacks";
import {
  buildFilterRows,
  chooseDisplayedEntry,
  describeFacets,
  filterRows,
  sanitizeFilterState,
  sortDisplayedRows,
  type FilterDefinition,
  type FilterEntryBase,
  type FilterFamilyRef,
  type FilterRow,
} from "@/features/catalog-filters/catalog-filter-engine";
import {
  FC_ESC_STACK_FILTERS,
  getCategoryFilterDefinitions,
  LEGACY_FILTER_URL_KEYS,
} from "@/features/catalog-filters/category-filter-definitions";
import { CatalogFilterLayout } from "@/features/catalog-filters/ui/catalog-filter-layout";
import { CatalogListingCard } from "@/features/catalog-filters/ui/catalog-listing-card";
import { useCatalogFilterUrlState } from "@/features/catalog-filters/ui/use-catalog-filter-url-state";
import { useFamilyVariantLabel } from "@/features/catalog-filters/ui/use-family-variant-label";
import { BuilderComparisonToggle } from "../../builder/builder-comparison-entrypoints";
import { createBuilderComponentDetailPath } from "../../builder/builder-component-detail";
import { getFallbackPrimaryDetails, type BuilderCatalogComponent } from "../../builder/builder-selection-adapters";
import { getSelectionPriceCents, SelectionPrice } from "../../builder/select/selection-price";
import type { CatalogCategoryItems } from "../load-catalog-category";

type ListingComponent = BuilderCatalogComponent | CatalogFcEscStack;

type ListingEntry = FilterEntryBase & {
  component: ListingComponent;
  offer: BuilderPublicMarketOffer | null;
  specsLine: string;
  detailPath: string;
};

/** Specs d'une fiche (une stack n'en a pas : ses axes de famille n'existent pas). */
function specificationsOf(component: ListingComponent): Record<string, unknown> {
  return "specifications" in component ? (component.specifications as unknown as Record<string, unknown>) : {};
}

const linkButtonClassName =
  "flex min-h-10 flex-1 items-center justify-center rounded-lg border border-[color:var(--byfpv-accent)]/40 bg-[color:var(--byfpv-accent)]/10 px-3 text-sm font-semibold text-[var(--byfpv-text)] outline-none transition-colors hover:border-[var(--byfpv-accent)] hover:bg-[color:var(--byfpv-accent)]/20 hover:text-[var(--byfpv-accent-text)] focus:ring-2 focus:ring-[var(--byfpv-accent)]";

function ListingCard({
  category,
  row,
  matching,
  displayed,
  variantLabel,
  onShowVariant,
}: {
  category: string;
  row: FilterRow<ListingEntry>;
  matching: readonly ListingEntry[];
  displayed: ListingEntry;
  variantLabel: (entry: ListingEntry, row: FilterRow<ListingEntry>) => string;
  onShowVariant: (rowKey: string, slug: string) => void;
}) {
  const tCommon = useTranslations("Common");
  const tCard = useTranslations("CatalogComponentCard");
  const { component } = displayed;
  // Titre : la page de la famille (canonique) ; bouton : la variante affichée.
  const titlePath = row.family ? createComponentFamilyPath({ categorySlug: category, slug: row.family.slug }) : displayed.detailPath;
  const orderedVariants = row.family
    ? sortComponentFamilyVariants(
        category,
        row.entries.map((entry) => ({ slug: entry.component.slug, model: entry.component.model, specifications: specificationsOf(entry.component) })),
      )
    : [];

  return (
    <CatalogListingCard
      headingId={`product-${row.key}`}
      brand={component.brand}
      title={row.family ? row.family.name : component.model}
      renderTitleLink={(title) => (
        <Link href={titlePath} className="underline-offset-4 hover:underline">
          {title}
        </Link>
      )}
      imageUrl={component.imageUrl}
      imageAlt={tCommon("componentImageAlt", { brand: component.brand, model: component.model })}
      imagePlaceholder={tCard("imageComingSoon")}
      familyName={row.family?.name ?? null}
      displayedVariantLabel={row.family ? variantLabel(displayed, row) : null}
      specsLine={displayed.specsLine}
      variants={orderedVariants.map((variant) => {
        const entry = row.entries.find((candidate) => candidate.component.slug === variant.slug)!;
        return {
          key: variant.slug,
          label: variantLabel(entry, row),
          isDisplayed: entry === displayed,
          matchesFilters: matching.includes(entry),
          onSelect: () => onShowVariant(row.key, variant.slug),
        };
      })}
      status={null}
      messages={[]}
      price={<SelectionPrice offer={displayed.offer} fallbackPriceCents={component.priceCents} />}
      actions={
        <>
          <Link href={displayed.detailPath} className={linkButtonClassName}>
            {tCard("viewDetails")}
          </Link>
          {category === "digital-vtx-system" ? null : (
            <BuilderComparisonToggle
              compact
              product={{
                category: category as Parameters<typeof BuilderComparisonToggle>[0]["product"]["category"],
                slug: component.slug,
                brand: component.brand,
                model: component.model,
              }}
            />
          )}
        </>
      }
    />
  );
}

function CatalogCategoryListingContent({
  items,
  marketOffers,
  families,
}: {
  items: CatalogCategoryItems;
  marketOffers: Record<string, BuilderPublicMarketOffer>;
  families: Readonly<Record<string, FilterFamilyRef>>;
}) {
  const tRoot = useTranslations();
  const tFilters = useTranslations("CatalogFilters");
  const locale = useLocale();
  const category = items.kind === "stacks" ? "fc-esc-stack" : items.category;
  const definitions = (
    items.kind === "stacks" ? FC_ESC_STACK_FILTERS : getCategoryFilterDefinitions(items.category)
  ) as unknown as readonly FilterDefinition<ListingEntry>[];
  const [urlState, setFilterState] = useCatalogFilterUrlState(definitions, {
    legacyKeys: LEGACY_FILTER_URL_KEYS[category],
  });
  const [shownVariants, setShownVariants] = useState<Record<string, string>>({});
  const variantLabel = useFamilyVariantLabel(category);
  const labelContext = useMemo(() => ({ t: tFilters, locale }), [tFilters, locale]);

  const entries: ListingEntry[] = useMemo(() => {
    const entry = (component: ListingComponent, target: "component" | "bundle", specsLine: string, detailPath: string) => {
      const offer = marketOffers[createBuilderPublicMarketOfferTargetKey(target, component.id)] ?? null;
      return {
        component,
        offer,
        specsLine,
        detailPath,
        priceCents: getSelectionPriceCents(offer, component.priceCents),
        hasOffer: getBestKnownBuilderPublicMarketOfferPriceCents(offer) !== null,
      };
    };
    if (items.kind === "stacks") {
      return items.stacks.map((stack) =>
        entry(
          stack,
          "bundle",
          `${stack.mountPatternMm} · ${stack.fcEscConnection} · ${stack.totalWeightGrams} g`,
          `/builder/components/fc-esc-stack/${stack.slug}`,
        ),
      );
    }
    return items.components.map((component) =>
      entry(
        component,
        "component",
        getFallbackPrimaryDetails(items.category, component, tRoot)
          .map((detail) => detail.value)
          .join(" · "),
        createBuilderComponentDetailPath(items.category, component.slug) ?? `/components/${items.category}`,
      ),
    );
  }, [items, marketOffers, tRoot]);

  const rows = buildFilterRows(entries, (entry) => families[entry.component.slug] ?? null);
  const state = sanitizeFilterState(urlState, describeFacets(rows, definitions, urlState, labelContext));
  const facets = describeFacets(rows, definitions, state, labelContext);
  const sorted = sortDisplayedRows(
    filterRows(rows, definitions, state).map((match) => {
      const order = sortComponentFamilyVariants(
        category,
        match.row.entries.map((entry) => ({ slug: entry.component.slug, model: entry.component.model, specifications: specificationsOf(entry.component) })),
      ).map((variant) => variant.slug);
      const clicked = match.row.entries.find((entry) => entry.component.slug === shownVariants[match.row.key]);
      return {
        ...match,
        displayed:
          clicked ??
          chooseDisplayedEntry(match.matching, {
            fallbackOrder: (first, second) => order.indexOf(first.component.slug) - order.indexOf(second.component.slug),
          }),
      };
    }),
    state.sort,
  );

  return (
    <CatalogFilterLayout
      idPrefix={`catalog-${category}`}
      facets={facets}
      state={state}
      onChange={setFilterState}
      productCount={sorted.length}
      variantCount={sorted.reduce((count, row) => count + row.matching.length, 0)}
    >
      {sorted.length === 0 ? (
        <p className="rounded-xl border border-dashed border-[var(--byfpv-border)] p-5 text-sm font-semibold text-[var(--byfpv-muted)]">
          {tFilters("noResults")}
        </p>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {sorted.map((row) => (
            <ListingCard
              key={row.row.key}
              category={category}
              row={row.row}
              matching={row.matching}
              displayed={row.displayed}
              variantLabel={variantLabel}
              onShowVariant={(rowKey, slug) => setShownVariants((current) => ({ ...current, [rowKey]: slug }))}
            />
          ))}
        </div>
      )}
    </CatalogFilterLayout>
  );
}

/** Liste filtrable d'une catégorie du catalogue (/components/<catégorie>) :
 * une carte par produit (famille ou fiche seule), sans verdict de
 * compatibilité — c'est le rôle des pages de sélection du Builder. */
export function CatalogCategoryListing(props: {
  items: CatalogCategoryItems;
  marketOffers: Record<string, BuilderPublicMarketOffer>;
  families: Readonly<Record<string, FilterFamilyRef>>;
}) {
  return (
    <Suspense fallback={null}>
      <CatalogCategoryListingContent {...props} />
    </Suspense>
  );
}
