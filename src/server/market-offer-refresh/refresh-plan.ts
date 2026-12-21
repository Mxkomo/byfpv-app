// Plan of the daily refresh (scripts/refresh-market-offers.ts). The job must
// fit well inside its 45-minute GitHub timeout even on days when AliExpress
// throttles (ApiCallLimit pauses of 10–80 s): from 2026-12-07 to 2026-12-20 it
// was cancelled 11 times out of 14, up to 38 of its 45 minutes spent in pauses,
// and the variant pass (last) was never reached — every variant offer went
// past the 7-day freshness rule. Three rules keep the call count low and make
// a cut run harmless:
//
// 1. An offer already unavailable (MISSING_PRODUCT_STREAK_THRESHOLD reached)
//    is re-read once every REFRESH_ROTATION_DAYS days, on its own day, not
//    daily: ~117 listings answering « no product » for weeks cost 2 calls
//    each every day. Its rotation day still lets it come back.
// 2. The single-variant check of a listing offer (one SKU API call,
//    decideSingleVariantListingOffer) runs on the offer's rotation day, not
//    daily: a listing rarely drops to one variant overnight.
// 3. Work is ordered oldest observation first and stops at a call budget or a
//    deadline: what a run did not reach is the first thing read the next day.

export const REFRESH_ROTATION_DAYS = 7;
export const DEFAULT_REFRESH_MAX_CALLS = 500;
export const DEFAULT_REFRESH_DEADLINE_MINUTES = 30;

const DAY_MS = 24 * 60 * 60 * 1000;

export type PlannableOffer = {
  id: string;
  slug: string;
  externalProductId: string;
  countryCode: string;
  offerScope: "listing" | "variant";
  availabilityStatus: "available" | "unavailable" | "unknown";
  observedAt: Date | null;
};

export type RefreshUnit<T extends PlannableOffer> =
  | { kind: "listing"; offer: T; checkSingleVariant: boolean }
  /** Every variant offer of one listing and market: one SKU API call serves them all. */
  | { kind: "variant-listing"; offers: T[] };

export type RefreshPlan<T extends PlannableOffer> = {
  units: RefreshUnit<T>[];
  /** Unavailable offers left for their rotation day. */
  skippedUnavailable: number;
};

/** A stable day slot in [0, days) for a key (FNV-1a), so each offer's weekly
 * day never moves between runs. */
export function rotationSlot(key: string, days: number = REFRESH_ROTATION_DAYS) {
  let hash = 0x811c9dc5;
  for (let index = 0; index < key.length; index += 1) {
    hash ^= key.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash % days;
}

export function isRotationDay(key: string, now: Date, days: number = REFRESH_ROTATION_DAYS) {
  return Math.floor(now.getTime() / DAY_MS) % days === rotationSlot(key, days);
}

function oldestObservation<T extends PlannableOffer>(unit: RefreshUnit<T>) {
  const offers = unit.kind === "listing" ? [unit.offer] : unit.offers;
  // Never read (null) comes first.
  return Math.min(...offers.map((offer) => offer.observedAt?.getTime() ?? Number.NEGATIVE_INFINITY));
}

function unitSlug<T extends PlannableOffer>(unit: RefreshUnit<T>) {
  return unit.kind === "listing" ? unit.offer.slug : unit.offers[0]!.slug;
}

export function planRefreshUnits<T extends PlannableOffer>(
  offers: readonly T[],
  now: Date,
  options: { scope?: "listing" | "variant" | null } = {},
): RefreshPlan<T> {
  const units: RefreshUnit<T>[] = [];
  let skippedUnavailable = 0;

  if (options.scope !== "variant") {
    for (const offer of offers) {
      if (offer.offerScope !== "listing") continue;
      const rotationDay = isRotationDay(offer.id, now);
      if (offer.availabilityStatus === "unavailable" && !rotationDay) {
        skippedUnavailable += 1;
        continue;
      }
      units.push({ kind: "listing", offer, checkSingleVariant: rotationDay });
    }
  }

  if (options.scope !== "listing") {
    const byListing = new Map<string, T[]>();
    for (const offer of offers) {
      if (offer.offerScope !== "variant") continue;
      const key = `${offer.externalProductId}|${offer.countryCode}`;
      byListing.set(key, [...(byListing.get(key) ?? []), offer]);
    }
    for (const [key, group] of byListing) {
      if (group.every((offer) => offer.availabilityStatus === "unavailable") && !isRotationDay(key, now)) {
        skippedUnavailable += group.length;
        continue;
      }
      units.push({ kind: "variant-listing", offers: group });
    }
  }

  units.sort((a, b) => oldestObservation(a) - oldestObservation(b) || unitSlug(a).localeCompare(unitSlug(b)));
  return { units, skippedUnavailable };
}

/** Counts every API attempt (retries after ApiCallLimit included) and says
 * when the run must stop starting new work. */
export function createRefreshBudget(input: {
  maxCalls: number;
  deadlineMinutes: number;
  startedAt: number;
  clock?: () => number;
}) {
  const clock = input.clock ?? Date.now;
  let calls = 0;
  return {
    spend() {
      calls += 1;
    },
    get calls() {
      return calls;
    },
    /** Null while work may go on, else why it stops. */
    stopReason(): "calls" | "deadline" | null {
      if (calls >= input.maxCalls) return "calls";
      if (clock() - input.startedAt >= input.deadlineMinutes * 60 * 1000) return "deadline";
      return null;
    },
  };
}
