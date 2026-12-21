import { describe, expect, it } from "vitest";
import {
  createRefreshBudget,
  isRotationDay,
  planRefreshUnits,
  REFRESH_ROTATION_DAYS,
  rotationSlot,
  type PlannableOffer,
} from "./refresh-plan";

const DAY_MS = 24 * 60 * 60 * 1000;

function offer(overrides: Partial<PlannableOffer> & { id: string }): PlannableOffer {
  return {
    slug: overrides.id,
    externalProductId: `p-${overrides.id}`,
    countryCode: "FR",
    offerScope: "listing",
    availabilityStatus: "unknown",
    observedAt: new Date("2026-12-20T10:00:00Z"),
    ...overrides,
  };
}

/** A day on which `key` is (or is not) on its rotation day. */
function dayFor(key: string, onRotation: boolean) {
  const base = Math.floor(Date.parse("2026-12-21T12:00:00Z") / DAY_MS);
  for (let day = base; day < base + REFRESH_ROTATION_DAYS; day += 1) {
    const now = new Date(day * DAY_MS + 12 * 60 * 60 * 1000);
    if (isRotationDay(key, now) === onRotation) return now;
  }
  throw new Error("unreachable");
}

describe("rotationSlot", () => {
  it("donne à chaque clé un jour stable de la semaine", () => {
    expect(rotationSlot("abc")).toBe(rotationSlot("abc"));
    expect(rotationSlot("abc")).toBeGreaterThanOrEqual(0);
    expect(rotationSlot("abc")).toBeLessThan(REFRESH_ROTATION_DAYS);
  });

  it("répartit les offres sur toute la semaine", () => {
    const slots = new Set(Array.from({ length: 200 }, (_, index) => rotationSlot(`offer-${index}`)));
    expect(slots.size).toBe(REFRESH_ROTATION_DAYS);
  });

  it("revient exactement une fois tous les 7 jours", () => {
    const start = Date.parse("2026-12-21T05:00:00Z");
    const days = Array.from({ length: 14 }, (_, index) => isRotationDay("x", new Date(start + index * DAY_MS)));
    expect(days.filter(Boolean)).toHaveLength(2);
  });
});

describe("planRefreshUnits", () => {
  it("relit une offre indisponible seulement le jour de sa rotation", () => {
    const unavailable = offer({ id: "gone", availabilityStatus: "unavailable" });

    const off = planRefreshUnits([unavailable], dayFor("gone", false));
    expect(off.units).toEqual([]);
    expect(off.skippedUnavailable).toBe(1);

    const on = planRefreshUnits([unavailable], dayFor("gone", true));
    expect(on.units).toEqual([{ kind: "listing", offer: unavailable, checkSingleVariant: true }]);
  });

  it("relit chaque jour une offre proposable, avec la vérification « une seule variante » le jour de sa rotation", () => {
    const alive = offer({ id: "alive" });
    expect(planRefreshUnits([alive], dayFor("alive", false)).units).toEqual([
      { kind: "listing", offer: alive, checkSingleVariant: false },
    ]);
    expect(planRefreshUnits([alive], dayFor("alive", true)).units).toEqual([
      { kind: "listing", offer: alive, checkSingleVariant: true },
    ]);
  });

  it("regroupe les offres de variante par annonce et par marché", () => {
    const a = offer({ id: "a", offerScope: "variant", externalProductId: "100" });
    const b = offer({ id: "b", offerScope: "variant", externalProductId: "100" });
    const c = offer({ id: "c", offerScope: "variant", externalProductId: "200" });
    const { units } = planRefreshUnits([a, b, c], new Date());
    expect(units).toHaveLength(2);
    expect(units).toContainEqual({ kind: "variant-listing", offers: [a, b] });
    expect(units).toContainEqual({ kind: "variant-listing", offers: [c] });
  });

  it("garde chaque jour une annonce de variantes dont une offre reste proposable", () => {
    const gone = offer({ id: "a", offerScope: "variant", externalProductId: "100", availabilityStatus: "unavailable" });
    const alive = offer({ id: "b", offerScope: "variant", externalProductId: "100" });
    const { units } = planRefreshUnits([gone, alive], dayFor("100|FR", false));
    expect(units).toEqual([{ kind: "variant-listing", offers: [gone, alive] }]);
  });

  it("met en tête l'observation la plus ancienne : une exécution coupée reprend là le lendemain", () => {
    const recent = offer({ id: "recent", observedAt: new Date("2026-12-20T10:00:00Z") });
    const old = offer({ id: "old", offerScope: "variant", observedAt: new Date("2026-12-13T19:00:00Z") });
    const never = offer({ id: "never", observedAt: null });
    const order = planRefreshUnits([recent, old, never], new Date()).units.map((unit) =>
      unit.kind === "listing" ? unit.offer.id : unit.offers[0]!.id,
    );
    expect(order).toEqual(["never", "old", "recent"]);
  });

  it("respecte --scope", () => {
    const listing = offer({ id: "l" });
    const variant = offer({ id: "v", offerScope: "variant" });
    expect(planRefreshUnits([listing, variant], new Date(), { scope: "listing" }).units).toHaveLength(1);
    expect(planRefreshUnits([listing, variant], new Date(), { scope: "variant" }).units).toEqual([
      { kind: "variant-listing", offers: [variant] },
    ]);
  });
});

describe("createRefreshBudget", () => {
  it("s'arrête au nombre d'appels", () => {
    const budget = createRefreshBudget({ maxCalls: 2, deadlineMinutes: 30, startedAt: 0, clock: () => 0 });
    budget.spend();
    expect(budget.stopReason()).toBeNull();
    budget.spend();
    expect(budget.calls).toBe(2);
    expect(budget.stopReason()).toBe("calls");
  });

  it("s'arrête à l'échéance", () => {
    let now = 0;
    const budget = createRefreshBudget({ maxCalls: 500, deadlineMinutes: 30, startedAt: 0, clock: () => now });
    now = 29 * 60 * 1000;
    expect(budget.stopReason()).toBeNull();
    now = 30 * 60 * 1000;
    expect(budget.stopReason()).toBe("deadline");
  });
});
