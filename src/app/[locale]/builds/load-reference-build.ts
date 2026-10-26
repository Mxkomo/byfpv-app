import "server-only";

import { cache } from "react";
import { createFrenchCompatTranslator } from "../builder/builder-component-comparison";
import { loadBuilderCatalogs } from "../builder/load-builder-catalogs";
import { getActiveMarketCountryCode } from "@/lib/market/market-server";
import { loadBestMarketOffersSafely } from "@/server/builder-public-market-offers";
import { evaluateReferenceBuild } from "@/features/reference-builds/reference-build-health";
import type { ReferenceBuild } from "@/features/reference-builds/reference-builds";

/** A reference build against the live catalog and offers, once per request
 * (generateMetadata needs the healthy total for the title's price, the page
 * everything else). The compatibility messages themselves are not shown
 * (only the checks' category pairs and verdicts), so the French translator
 * is enough here. */
export const loadReferenceBuildEvaluation = cache(async (build: ReferenceBuild) => {
  const [catalogs, marketOffers] = await Promise.all([
    loadBuilderCatalogs(),
    getActiveMarketCountryCode().then(loadBestMarketOffersSafely),
  ]);

  return {
    catalogs,
    evaluation: evaluateReferenceBuild({
      build,
      catalogs,
      marketOffers,
      now: new Date(),
      t: createFrenchCompatTranslator(),
    }),
  };
});
