// Offers accepted in the LOCAL database that never reached the cloud: the
// export is a manual step, and on 2026-11-17 51 variant offers accepted on
// 2026-11-05/06 were found missing there (step 4 of a deploy checklist never
// run). Pure: the local and cloud reads are done by offer-cloud-drift-check.ts
// (the /review banner) and scripts/check-offer-cloud-drift.ts
// (npm run offers:cloud-drift).
//
// An offer of an item active locally drifts when, more than
// OFFER_CLOUD_DRIFT_GRACE_DAYS after its acceptance (or its publication when
// no acceptance is recorded):
//   - "absent": the cloud has no offer of that item on that listing;
//   - "listing-in-cloud": local offer at the variant level, cloud offer still
//     at the listing level (the variant export did not run);
//   - "item-absent": the item itself is not in the cloud.

export const OFFER_CLOUD_DRIFT_GRACE_DAYS = 2;

export type OfferKind = "component" | "bundle";
export type OfferScope = "listing" | "variant";

export type DriftLocalOffer = Readonly<{
  kind: OfferKind;
  slug: string;
  externalProductId: string;
  countryCode: string;
  offerScope: OfferScope;
  /** Latest acceptance recorded for the pair (offer match or variant proposal). */
  acceptedAt: Date | null;
  publishedAt: Date;
}>;

export type DriftCloudOffer = Readonly<{
  kind: OfferKind;
  slug: string;
  externalProductId: string;
  countryCode: string;
  offerScope: OfferScope;
}>;

export type OfferCloudDriftProblem = "absent" | "listing-in-cloud" | "item-absent";

export type OfferCloudDrift = DriftLocalOffer &
  Readonly<{
    problem: OfferCloudDriftProblem;
    /** When the offer became the local one: acceptance, else publication. */
    since: Date;
  }>;

export type OfferCloudDriftReport = Readonly<{
  drift: readonly OfferCloudDrift[];
  /** Offers that differ too, but were accepted less than the grace period ago. */
  recentCount: number;
}>;

const DAY_MS = 24 * 60 * 60 * 1000;
const key = (offer: { kind: OfferKind; slug: string; externalProductId: string; countryCode: string }) =>
  `${offer.kind} ${offer.slug} ${offer.externalProductId} ${offer.countryCode}`;

export function findOfferCloudDrift(input: {
  local: readonly DriftLocalOffer[];
  cloud: readonly DriftCloudOffer[];
  /** "component slug" / "bundle slug" of every item the cloud has. */
  cloudItems: ReadonlySet<string>;
  now: Date;
  graceDays?: number;
}): OfferCloudDriftReport {
  const graceMs = (input.graceDays ?? OFFER_CLOUD_DRIFT_GRACE_DAYS) * DAY_MS;
  const cloud = new Map(input.cloud.map((offer) => [key(offer), offer]));
  const drift: OfferCloudDrift[] = [];
  let recentCount = 0;

  for (const offer of input.local) {
    const inCloud = cloud.get(key(offer));
    const problem: OfferCloudDriftProblem | null = !input.cloudItems.has(`${offer.kind} ${offer.slug}`)
      ? "item-absent"
      : !inCloud
        ? "absent"
        : offer.offerScope === "variant" && inCloud.offerScope === "listing"
          ? "listing-in-cloud"
          : null;
    if (!problem) continue;
    const since = offer.acceptedAt ?? offer.publishedAt;
    if (input.now.getTime() - since.getTime() < graceMs) {
      recentCount += 1;
      continue;
    }
    drift.push({ ...offer, problem, since });
  }

  drift.sort((a, b) => a.since.getTime() - b.since.getTime() || a.slug.localeCompare(b.slug) || a.externalProductId.localeCompare(b.externalProductId));
  return { drift, recentCount };
}

export const OFFER_CLOUD_DRIFT_PROBLEM_LABELS: Readonly<Record<OfferCloudDriftProblem, string>> = {
  absent: "absente du cloud",
  "listing-in-cloud": "au niveau de l'annonce dans le cloud",
  "item-absent": "fiche absente du cloud",
};
