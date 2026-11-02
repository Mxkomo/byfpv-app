import type { BuilderComponentRouteSlug } from "../../../features/builder/builder-component-routes";
import type { BuilderCatalogComponent, SelectionPageState } from "./builder-selection-adapters";

// État d'une fiche face à la configuration courante, tel que l'affiche le
// comparateur (/builder/compare). Reste de l'ancien catalogue du Builder
// (/builder/catalog, redirigé vers /components/<catégorie>).

export type BuilderCatalogEntry = {
  categorySlug: BuilderComponentRouteSlug;
  categoryLabel: string;
  componentId: string;
  componentSlug: string;
  brand: string;
  model: string;
  description: string;
  imageUrl: string | null;
  priceCents: number | null;
  weightGrams: number | null;
  formattedWeight: string | null;
  detailPath: string;
};

export type BuilderCatalogEntryState = {
  entry: BuilderCatalogEntry;
  option: BuilderCatalogComponent | null;
  isSelected: boolean;
  isCompatible: boolean;
  isDisabled: boolean;
  canSelect: boolean;
  isIncompatible: boolean;
  isUnavailable: boolean;
  messages: string[];
};

export function resolveBuilderCatalogEntryState(
  entry: BuilderCatalogEntry,
  pageState: SelectionPageState | undefined,
): BuilderCatalogEntryState {
  const option =
    pageState?.options.find(
      (candidate) => candidate.component.id === entry.componentId,
    ) ?? null;
  const isSelected = Boolean(option?.isSelected);
  const isCompatible = Boolean(option?.isCompatible);
  const isDisabled = Boolean(option?.isDisabled ?? true);
  const canSelect =
    option !== null && option.isCompatible && !option.isDisabled && !option.isSelected;
  const isIncompatible = option !== null && !option.isCompatible;
  const isUnavailable = !isSelected && !canSelect && !isIncompatible;
  const messages = isIncompatible
    ? option.incompatibilityMessages
    : isUnavailable && pageState?.message
      ? [pageState.message]
      : [];

  return {
    entry,
    option: option?.component ?? null,
    isSelected,
    isCompatible,
    isDisabled,
    canSelect,
    isIncompatible,
    isUnavailable,
    messages,
  };
}
