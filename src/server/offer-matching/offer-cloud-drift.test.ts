import { describe, expect, it } from "vitest";
import { type DriftCloudOffer, type DriftLocalOffer, findOfferCloudDrift } from "./offer-cloud-drift";

const now = new Date("2026-11-17T12:00:00Z");
const local = (overrides: Partial<DriftLocalOffer>): DriftLocalOffer => ({
  kind: "component",
  slug: "foxeer-lollipop-4-v4-mmcx",
  externalProductId: "1005011766931671",
  countryCode: "FR",
  offerScope: "variant",
  acceptedAt: new Date("2026-11-06T09:00:00Z"),
  publishedAt: new Date("2026-11-06T09:00:00Z"),
  ...overrides,
});
const cloud = (overrides: Partial<DriftCloudOffer>): DriftCloudOffer => ({
  kind: "component",
  slug: "foxeer-lollipop-4-v4-mmcx",
  externalProductId: "1005011766931671",
  countryCode: "FR",
  offerScope: "variant",
  ...overrides,
});
const items = new Set(["component foxeer-lollipop-4-v4-mmcx", "bundle sologood-f405-55a-stack"]);

describe("offres acceptées en local et absentes du cloud", () => {
  it("rien à signaler quand le cloud a la même offre au même niveau", () => {
    expect(findOfferCloudDrift({ local: [local({})], cloud: [cloud({})], cloudItems: items, now })).toEqual({ drift: [], recentCount: 0 });
  });

  it("signale une offre de variante acceptée le 2026-11-06 et jamais exportée (cas du 2026-11-17)", () => {
    const { drift } = findOfferCloudDrift({ local: [local({})], cloud: [], cloudItems: items, now });
    expect(drift).toHaveLength(1);
    expect(drift[0]).toMatchObject({ problem: "absent", since: new Date("2026-11-06T09:00:00Z") });
  });

  it("signale une offre de variante restée au niveau de l'annonce dans le cloud", () => {
    const { drift } = findOfferCloudDrift({ local: [local({})], cloud: [cloud({ offerScope: "listing" })], cloudItems: items, now });
    expect(drift[0]?.problem).toBe("listing-in-cloud");
  });

  it("une offre d'annonce locale face à une offre de variante du cloud n'est pas en retard", () => {
    expect(findOfferCloudDrift({ local: [local({ offerScope: "listing" })], cloud: [cloud({})], cloudItems: items, now }).drift).toEqual([]);
  });

  it("attend 2 jours après l'acceptation avant de signaler", () => {
    const recent = local({ acceptedAt: new Date("2026-11-16T12:00:00Z") });
    expect(findOfferCloudDrift({ local: [recent], cloud: [], cloudItems: items, now })).toEqual({ drift: [], recentCount: 1 });
    expect(findOfferCloudDrift({ local: [recent], cloud: [], cloudItems: items, now: new Date("2026-11-18T12:00:01Z") }).drift).toHaveLength(1);
  });

  it("sans acceptation enregistrée, date de publication (les 2 stacks du 2026-08-13)", () => {
    const stack = local({ kind: "bundle", slug: "sologood-f405-55a-stack", externalProductId: "1005009312026375", offerScope: "listing", acceptedAt: null, publishedAt: new Date("2026-08-13T20:04:38Z") });
    const { drift } = findOfferCloudDrift({ local: [stack], cloud: [], cloudItems: items, now });
    expect(drift[0]).toMatchObject({ problem: "absent", since: new Date("2026-08-13T20:04:38Z") });
  });

  it("distingue la fiche absente du cloud, et ne confond pas composant et stack de même slug", () => {
    const aio = local({ slug: "jhemcu-ghf405aio-hd", externalProductId: "1005010740863890", offerScope: "listing" });
    const stackOffer = cloud({ kind: "bundle", slug: "jhemcu-ghf405aio-hd", externalProductId: "1005010740863890", offerScope: "listing" });
    const { drift } = findOfferCloudDrift({ local: [aio], cloud: [stackOffer], cloudItems: new Set(["bundle jhemcu-ghf405aio-hd"]), now });
    expect(drift[0]?.problem).toBe("item-absent");
  });
});
