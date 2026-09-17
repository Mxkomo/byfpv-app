import type { BuilderResult } from "../../../../features/builder/builder-result";
import { getBuilderResult } from "../../../../features/builder/builder-result";
import type { CompatTranslator } from "../../../../features/compatibility/resolve-compatibility-message";
import type { BuilderSelectionIds } from "../builder-battery-selection";
import {
  resolveBuilderResultSelection,
  type BuilderSharedSelectionResolution,
} from "../builder-selection-share";
import type { BuilderCatalogs } from "../load-builder-catalogs";

/** Resolving the shared/local selection and computing the compatibility
 * result both combine a selection (local, or from an untrusted `?build=`
 * URL param — a visitor's first contact with the app, per
 * BYFPV_BUILDER_SHARE_QUERY_KEY) with the current catalog's rules, and
 * would otherwise run directly in the result page's render body — same
 * failure mode as `sanitizeBuilderSelectionIds`
 * (use-sanitized-builder-selection.ts). Left unguarded, any exception here
 * crashed the whole result page to Next's generic error boundary, for
 * local builds and shared links alike. */
export function resolveBuilderResultPageStateSafely({
  localSelection,
  searchParams,
  catalogs,
  t,
}: {
  localSelection: BuilderSelectionIds;
  searchParams: URLSearchParams;
  catalogs: BuilderCatalogs;
  t: CompatTranslator;
}):
  | {
      sharedResolution: BuilderSharedSelectionResolution;
      baseResult: BuilderResult;
      hadError: false;
    }
  | { sharedResolution: null; baseResult: null; hadError: true } {
  try {
    const sharedResolution = resolveBuilderResultSelection({
      localSelection,
      searchParams,
      catalogs,
    });

    return {
      sharedResolution,
      baseResult: getBuilderResult(
        sharedResolution.displayedSelection,
        catalogs,
        t,
      ),
      hadError: false,
    };
  } catch (error) {
    console.error("Échec du calcul du résultat du builder :", error);
    return { sharedResolution: null, baseResult: null, hadError: true };
  }
}
