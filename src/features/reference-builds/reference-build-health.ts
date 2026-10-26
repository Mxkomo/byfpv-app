// Health of a reference build, recomputed on every render from the live
// catalog and offers. A reference build page must never show a dead link or
// a wrong total, so it degrades instead:
//   - "healthy": every part resolves, every compatibility check is strictly
//     "compatible" (a warning or missing data is not), and every required
//     part has a live offer with a fresh price (read ≤ 7 days ago), a lot of
//     known content and a merchant link — only then is a total shown;
//   - "partial-price": the parts and compatibility hold, but at least one
//     required part lacks such an offer — that line says why, carries no
//     link unless its offer is live and fresh, and the page shows a partial
//     subtotal (n/m parts), never a total, and no price in its title;
//   - "under-review": a part was withdrawn from the catalog or a check is no
//     longer strictly compatible — no total at all, the page says the build
//     is being updated.

import type { BuilderSelectionIds } from "../../app/[locale]/builder/builder-battery-selection";
import { resolveBuilderResultLineOffer } from "../../app/[locale]/builder/builder-selection-adapters";
import { createEmptyBuilderSelectionIds } from "../../app/[locale]/builder/builder-selection-state";
import type { BuilderCatalogs } from "../../app/[locale]/builder/load-builder-catalogs";
import type { CompatTranslator } from "../compatibility/resolve-compatibility-message";
import {
  createBuilderPublicMarketOfferPath,
  isBuilderPublicMarketOfferPriceFresh,
  type BuilderPublicMarketOffer,
} from "../builder/builder-public-market-offer";
import {
  applyBuilderPublicMarketOfferPrices,
  getBuilderResult,
  type BuilderResult,
  type BuilderResultComponentLine,
} from "../builder/builder-result";
import type { ReferenceBuild } from "./reference-builds";

export type ReferenceBuildStatus = "healthy" | "partial-price" | "under-review";

/**
 * - "ok": live, fresh, known cost for the build, merchant link;
 * - "no-link": live and fresh, but no merchant link (price indicative);
 * - "unverified-pack": live and fresh, lot of unknown content (no cost);
 * - "stale": the price was last read more than 7 days ago (no link: the
 *   listing stopped answering the daily refresh);
 * - "no-offer": no proposable offer, or no price.
 */
export type ReferenceBuildLineState =
  | "ok"
  | "no-link"
  | "unverified-pack"
  | "stale"
  | "no-offer";

export type ReferenceBuildLine = Readonly<{
  line: BuilderResultComponentLine;
  offer: BuilderPublicMarketOffer | null;
  optional: boolean;
  state: ReferenceBuildLineState;
  /** /out/offer/<id>, only for a live, fresh offer with a merchant link. */
  offerPath: string | null;
}>;

export type ReferenceBuildEvaluation = Readonly<{
  status: ReferenceBuildStatus;
  selection: BuilderSelectionIds;
  /** Slots whose catalog slug no longer resolves (withdrawn part). */
  missingComponents: readonly string[];
  result: BuilderResult;
  checkCount: number;
  compatibleCheckCount: number;
  lines: readonly ReferenceBuildLine[];
  /** Total of the required parts — healthy builds only. */
  totalCents: number | null;
  /** Required parts priced "ok"/"no-link", for a partial-price page. */
  partialSubtotal: Readonly<{ cents: number; pricedCount: number; requiredCount: number }>;
  /** The build's ceiling, when the healthy total is at or below it. */
  titlePriceCeilingCents: number | null;
}>;

const SELECTION_CATALOGS: Readonly<Record<keyof BuilderSelectionIds, keyof BuilderCatalogs>> = {
  frameId: "frames",
  propellerId: "propellers",
  motorId: "motors",
  batteryId: "batteries",
  fcEscStackId: "fcEscStacks",
  escId: "escs",
  flightControllerId: "flightControllers",
  radioReceiverId: "radioReceivers",
  videoTransmitterId: "videoTransmitters",
  gpsModuleId: "gpsModules",
  buzzerId: "buzzers",
  fpvCameraId: "fpvCameras",
  videoAntennaId: "videoAntennas",
  digitalVtxSystemId: "digitalVtxSystems",
};

function resolveSelection(build: ReferenceBuild, catalogs: BuilderCatalogs) {
  const selection = createEmptyBuilderSelectionIds();
  const missingComponents: string[] = [];

  for (const [key, slug] of Object.entries(build.components) as Array<
    [keyof BuilderSelectionIds, string]
  >) {
    const items = catalogs[SELECTION_CATALOGS[key]] as ReadonlyArray<{ id: string; slug: string }>;
    const item = items.find((candidate) => candidate.slug === slug);
    if (item) {
      selection[key] = item.id;
    } else {
      missingComponents.push(key);
    }
  }

  return { selection, missingComponents };
}

function lineState(
  line: BuilderResultComponentLine,
  offer: BuilderPublicMarketOffer | null,
  now: Date,
): ReferenceBuildLineState {
  // The best-offer index already leaves dead offers out; checked again here
  // since a reference page must never price or link one.
  if (
    !offer ||
    !offer.isActive ||
    offer.availability === "out-of-stock" ||
    offer.priceCents === null ||
    line.priceSource === "unavailable"
  ) {
    return "no-offer";
  }
  if (!isBuilderPublicMarketOfferPriceFresh(offer, now)) return "stale";
  if (line.priceSource === "unverified-pack") return "unverified-pack";
  return createBuilderPublicMarketOfferPath(offer) ? "ok" : "no-link";
}

export function evaluateReferenceBuild({
  build,
  catalogs,
  marketOffers,
  now,
  t,
}: {
  build: ReferenceBuild;
  catalogs: BuilderCatalogs;
  marketOffers: Record<string, BuilderPublicMarketOffer>;
  now: Date;
  t: CompatTranslator;
}): ReferenceBuildEvaluation {
  const { selection, missingComponents } = resolveSelection(build, catalogs);
  const baseResult = getBuilderResult(selection, catalogs, t);
  const offers = baseResult.lines.map((line) =>
    resolveBuilderResultLineOffer({ line, catalogs, marketOffers }),
  );
  const result = applyBuilderPublicMarketOfferPrices({ result: baseResult, offers });

  const lines = result.lines.map((line, index): ReferenceBuildLine => {
    const offer = offers[index] ?? null;
    const state = lineState(line, offer, now);
    return {
      line,
      offer,
      optional: build.optionalCategories.includes(line.slug),
      state,
      offerPath:
        state === "ok" || state === "unverified-pack"
          ? createBuilderPublicMarketOfferPath(offer)
          : null,
    };
  });

  const checkCount = result.compatibilityChecks.length;
  const compatibleCheckCount = result.compatibilityChecks.filter(
    (check) => check.compatibilityStatus === "compatible",
  ).length;
  const strictlyCompatible =
    result.status === "compatible" && checkCount > 0 && compatibleCheckCount === checkCount;

  const required = lines.filter((entry) => !entry.optional);
  const priced = required.filter(
    (entry) => entry.state === "ok" || entry.state === "no-link",
  );
  const partialSubtotal = {
    cents: priced.reduce((sum, entry) => sum + (entry.line.subtotalPriceCents ?? 0), 0),
    pricedCount: priced.length,
    requiredCount: required.length,
  };

  const status: ReferenceBuildStatus =
    missingComponents.length > 0 || !strictlyCompatible
      ? "under-review"
      : required.every((entry) => entry.state === "ok")
        ? "healthy"
        : "partial-price";
  const totalCents = status === "healthy" ? partialSubtotal.cents : null;

  return {
    status,
    selection,
    missingComponents,
    result,
    checkCount,
    compatibleCheckCount,
    lines,
    totalCents,
    partialSubtotal,
    titlePriceCeilingCents:
      totalCents !== null &&
      build.titlePriceCeilingCents !== null &&
      totalCents <= build.titlePriceCeilingCents
        ? build.titlePriceCeilingCents
        : null,
  };
}
