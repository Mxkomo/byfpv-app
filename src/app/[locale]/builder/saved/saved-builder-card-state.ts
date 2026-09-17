import {
  applyBuilderPublicMarketOfferPrices,
  getBuilderResult,
  type BuilderResult,
} from "../../../../features/builder/builder-result";
import {
  createBuilderPublicMarketOfferPath,
  type BuilderPublicMarketOffer,
} from "../../../../features/builder/builder-public-market-offer";
import type { CompatTranslator } from "../../../../features/compatibility/resolve-compatibility-message";
import { getBuilderSelectionProgress } from "../builder-dashboard-state";
import { resolveBuilderResultLineOffer } from "../builder-selection-adapters";
import { createBuilderSharePath } from "../builder-selection-share";
import type { BuilderCatalogs } from "../load-builder-catalogs";
import {
  resolveSavedBuilderConfiguration,
  type SavedBuilderConfiguration,
  type SavedBuilderConfigurationResolution,
} from "../saved-builder-configurations";

export type SavedBuildCardState = {
  resolution: SavedBuilderConfigurationResolution;
  baseResult: BuilderResult;
  resultLineOffers: (BuilderPublicMarketOffer | null)[];
  result: BuilderResult;
  progress: ReturnType<typeof getBuilderSelectionProgress>;
  offerPaths: string[];
  sharePath: string | null;
  canUse: boolean;
};

/** Resolving one saved build's persisted selection and computing its
 * result card combine that build's own stored selection with the current
 * catalog's compatibility rules and would otherwise run directly in
 * SavedBuildCard's render body — same failure mode as
 * `sanitizeBuilderSelectionIds` (use-sanitized-builder-selection.ts), one
 * card among a `.map()`. React does not isolate a `.map()`'d child's
 * render exception from its siblings on its own — the try/catch has to
 * live inside the per-card component (SavedBuildCard, which is what
 * calls this) for one corrupted saved build to fail without taking the
 * whole /builder/saved page (and every other card) down with it. */
export function resolveSavedBuildCardStateSafely({
  build,
  catalogs,
  marketOffers,
  t,
}: {
  build: SavedBuilderConfiguration;
  catalogs: BuilderCatalogs;
  marketOffers: Record<string, BuilderPublicMarketOffer>;
  t: CompatTranslator;
}): { state: SavedBuildCardState; hadError: false } | { state: null; hadError: true } {
  try {
    const resolution = resolveSavedBuilderConfiguration(build, catalogs);
    const baseResult = getBuilderResult(resolution.sanitizedSelection, catalogs, t);
    const resultLineOffers = baseResult.lines.map((line) =>
      resolveBuilderResultLineOffer({ line, catalogs, marketOffers }),
    );
    const result = applyBuilderPublicMarketOfferPrices({
      result: baseResult,
      offers: resultLineOffers,
    });
    const progress = getBuilderSelectionProgress(resolution.sanitizedSelection);
    const offerPaths = resultLineOffers
      .map((offer) => createBuilderPublicMarketOfferPath(offer))
      .filter((path): path is string => path !== null);
    const sharePath = createBuilderSharePath(resolution.sanitizedSelection);
    const canUse = !resolution.isUnavailable && resolution.withdrawnStack === null;

    return {
      state: {
        resolution,
        baseResult,
        resultLineOffers,
        result,
        progress,
        offerPaths,
        sharePath,
        canUse,
      },
      hadError: false,
    };
  } catch (error) {
    console.error(
      `Échec du calcul de la carte de build enregistrée ${build.id} :`,
      error,
    );
    return { state: null, hadError: true };
  }
}
