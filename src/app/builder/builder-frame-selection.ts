import type { CatalogFrame } from "@/features/catalog/frame-catalog";

export const FRAME_SEARCH_PLACEHOLDER = "Rechercher une frame";

export const NO_FRAME_SEARCH_RESULTS_MESSAGE =
  "Aucune frame ne correspond à cette recherche";

export function filterFramesBySearch(
  frames: CatalogFrame[],
  searchQuery: string,
): CatalogFrame[] {
  const normalizedQuery = searchQuery.trim().toLocaleLowerCase("fr-FR");

  if (normalizedQuery === "") {
    return frames;
  }

  return frames.filter((frame) => {
    const brand = frame.brand.toLocaleLowerCase("fr-FR");
    const model = frame.model.toLocaleLowerCase("fr-FR");

    return brand.includes(normalizedQuery) || model.includes(normalizedQuery);
  });
}
