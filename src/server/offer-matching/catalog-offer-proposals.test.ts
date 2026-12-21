import { afterEach, describe, expect, it, vi } from "vitest";
import type { AliExpressProductRecord } from "../aliexpress/aliexpress-schemas";
import { ALIEXPRESS_OPERATIONS } from "../aliexpress/aliexpress-operations";
import {
  countProposals,
  findOfferProposals,
  OfferProposalsFileSchema,
  proposalMatchRows,
  readCloudTargetsWithoutOffers,
  summarizeProposals,
  toProposalsFileItem,
  type CloudGet,
  type OfferProposalSearch,
  type OfferProposalTarget,
  type OfferProposalsFile,
} from "./catalog-offer-proposals";

const now = new Date("2026-11-01T12:00:00.000Z");
const fresh = "2026-10-31T05:00:00.000Z";
const stale = "2026-10-20T05:00:00.000Z";

// A fake affiliate link: the global guard (config/vitest/setup.affiliate-guard.ts)
// throws if anything tries to follow it, and the test spies on fetch too.
const AFFILIATE = "https://s.click.aliexpress.com/e/_fake";

function record(id: string, title: string, amount = "36.39"): AliExpressProductRecord {
  return {
    rawProduct: { product_id: id, promotion_link: AFFILIATE, shop_name: "Some Store" },
    normalized: {
      externalId: id,
      title,
      imageUrl: null,
      productUrl: `https://www.aliexpress.com/item/${id}.html`,
      price: { amount, currency: "EUR" },
    },
  };
}

const phoenix: OfferProposalTarget = {
  kind: "component",
  id: "c1",
  slug: "runcam-phoenix-2-sp",
  category: "fpv-camera",
  brand: "RunCam",
  model: "Phoenix 2 SP",
  specifications: {},
  knownExternalIds: ["1005012514422962"],
  lastKnownPrice: "47.99",
};

afterEach(() => vi.restoreAllMocks());

describe("fiches du cloud sans offre proposable (clé publique, lecture seule)", () => {
  const cloud: Record<string, unknown[]> = {
    components: [
      { id: "c1", slug: "runcam-phoenix-2-sp", brand: "RunCam", model: "Phoenix 2 SP", specifications: {}, component_categories: { slug: "fpv-camera" } },
      { id: "c2", slug: "fresh-motor", brand: "Brand", model: "Motor", specifications: {}, component_categories: { slug: "motor" } },
      { id: "c3", slug: "gone-vtx", brand: "Brand", model: "VTX", specifications: {}, component_categories: { slug: "video-transmitter" } },
    ],
    component_market_offers: [
      { public_component_id: "c1", external_product_id: "1005012514422962", country_code: "FR", availability_status: "unknown", price_amount: "47.99", current_observed_at: stale },
      { public_component_id: "c2", external_product_id: "1", country_code: "FR", availability_status: "unknown", price_amount: "20.00", current_observed_at: fresh },
      { public_component_id: "c3", external_product_id: "2", country_code: "FR", availability_status: "unavailable", price_amount: "15.00", current_observed_at: fresh },
    ],
    component_bundles: [{ id: "b1", slug: "some-stack", brand: "SpeedyBee", model: "F405 V4 Stack" }],
    component_bundle_market_offers: [],
  };
  const get: CloudGet = async (path) => {
    expect(path).not.toMatch(/insert|update|delete/i);
    return cloud[path.split("?")[0]!] as Record<string, unknown>[];
  };

  it("garde les fiches sans offre fraîche, disponible et chiffrée — composants comme stacks", async () => {
    const state = await readCloudTargetsWithoutOffers(get, now);

    expect(state.activeItemCount).toBe(4);
    expect(state.targets.map((target) => target.slug)).toEqual(["some-stack", "runcam-phoenix-2-sp", "gone-vtx"]);
  });

  it("reprend la catégorie, les annonces déjà connues et le dernier prix", async () => {
    const { targets } = await readCloudTargetsWithoutOffers(get, now);
    const target = targets.find((item) => item.slug === "runcam-phoenix-2-sp")!;

    expect(target).toMatchObject({ kind: "component", category: "fpv-camera", knownExternalIds: ["1005012514422962"], lastKnownPrice: "47.99" });
    expect(targets.find((item) => item.slug === "some-stack")).toMatchObject({ kind: "bundle", category: "fc-esc-stack", lastKnownPrice: null });
  });
});

describe("propositions pour une fiche", () => {
  it("score, source et prix ; une annonce des hot products n'est jamais « auto » ; jamais de lien suivi", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const search: OfferProposalSearch = async (_keywords, operation) =>
      operation === ALIEXPRESS_OPERATIONS.searchProducts
        ? [record("1005012147686144", "RunCam Phoenix 2 SP Fenghuang 1500TVL Freestyle FPV Camera")]
        : [record("1005006776787224", "RunCam Phoenix 2 SP 1500tvl Freestyle FPV Camera", "35.59")];

    const result = await findOfferProposals(phoenix, search, { keep: 3 });

    expect(result.failed).toBe(false);
    const byId = Object.fromEntries(result.proposals.map((proposal) => [proposal.externalProductId, proposal]));
    expect(byId["1005012147686144"]).toMatchObject({ via: "search", decision: "auto", priceAmount: "36.39", priceCurrency: "EUR", affiliateUrl: AFFILIATE });
    expect(byId["1005006776787224"]).toMatchObject({ via: "hot", decision: "to-validate", priceAmount: "35.59" });
    expect(byId["1005012147686144"]!.score).toBeGreaterThan(0.9);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("ignore une annonce déjà rattachée à la fiche", async () => {
    const search: OfferProposalSearch = async () => [record("1005012514422962", "RunCam Phoenix 2 SP FPV Camera")];

    const result = await findOfferProposals(phoenix, search, { keep: 3 });

    expect(result.proposals).toEqual([]);
    expect(result.newResultCount).toBe(0);
  });

  it("signale une fiche dont toutes les recherches échouent", async () => {
    const search: OfferProposalSearch = async () => {
      throw new Error("ApiCallLimit");
    };

    const result = await findOfferProposals(phoenix, search, { keep: 3 });

    expect(result.failed).toBe(true);
    expect(result.errors[0]).toContain("ApiCallLimit");
    expect(toProposalsFileItem(phoenix, result).status).toBe("error");
  });
});

describe("fichier de propositions, résumé et import", () => {
  async function file(): Promise<OfferProposalsFile> {
    const search: OfferProposalSearch = async (_keywords, operation) =>
      operation === ALIEXPRESS_OPERATIONS.searchProducts ? [record("1005012147686144", "RunCam Phoenix 2 SP Fenghuang 1500TVL Freestyle FPV Camera")] : [];
    const empty: OfferProposalTarget = { ...phoenix, slug: "nothing-found", brand: "Nobody", model: "Ghost 9000", category: "buzzer", lastKnownPrice: null };
    return {
      version: 1,
      generatedAt: now.toISOString(),
      country: "FR",
      activeItemCount: 350,
      withoutOfferCount: 2,
      items: [
        toProposalsFileItem(phoenix, await findOfferProposals(phoenix, search, { keep: 3 })),
        toProposalsFileItem(empty, await findOfferProposals(empty, async () => [], { keep: 3 })),
      ],
    };
  }

  it("relit le fichier écrit par l'Action (JSON) et compte fiches et propositions", async () => {
    const parsed = OfferProposalsFileSchema.parse(JSON.parse(JSON.stringify(await file())));

    expect(countProposals(parsed)).toMatchObject({ activeItems: 350, itemsWithoutOffer: 2, itemsWithProposals: 1, itemsWithoutListing: 1, proposals: 1, exact: 1 });
  });

  it("résumé lisible : les comptes puis chaque proposition avec score, source et prix", async () => {
    const summary = summarizeProposals(await file());

    expect(summary).toContain("Fiches sans offre proposable : **2**");
    expect(summary).toContain("Propositions : **1**");
    expect(summary).toMatch(/\| RunCam Phoenix 2 SP \| 1\.00 ✓ \| search \| 36\.39 EUR \| 1005012147686144/);
    expect(summary).toContain("Rien n'est publié");
  });

  it("l'import écrit tout « à valider », en gardant le verdict du scoreur", async () => {
    const rows = proposalMatchRows(await file());

    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      slug: "runcam-phoenix-2-sp",
      decision: "to-validate",
      scoreDetails: { via: "search", scorerDecision: "auto", weeklyProposalRun: now.toISOString() },
    });
  });

  it("refuse un fichier qui n'a pas la forme attendue", () => {
    expect(OfferProposalsFileSchema.safeParse({ version: 2, items: [] }).success).toBe(false);
  });
});
