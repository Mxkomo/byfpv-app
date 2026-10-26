import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("../../lib/supabase/server", () => ({ createClient: vi.fn() }));

import { createClient } from "../../lib/supabase/server";
import { createPostgresBuilderPublicMarketOffersRepository } from "./postgres-builder-public-market-offers-repository";

const offerRow = {
  id: "11111111-1111-4111-8111-111111111111",
  public_component_id: "22222222-2222-4222-8222-222222222222",
  offer_scope: "listing",
  provider_variant_id: null,
  provider: "aliexpress",
  external_product_id: "1005006201205529",
  country_code: "FR",
  availability_status: "available",
  price_amount: "59.90",
  price_currency: "EUR",
  affiliate_url: "https://affiliate.example.test/offer",
  updated_at: "2026-08-06T10:00:00.000Z",
  current_observed_at: "2026-08-06T09:00:00.000Z",
};

const bundleOfferRow = {
  id: "44444444-4444-4444-8444-444444444444",
  public_bundle_id: "55555555-5555-4555-8555-555555555555",
  offer_scope: "catalog-item",
  provider_variant_id: null,
  provider: "aliexpress",
  external_product_id: "1005011593815844",
  country_code: "FR",
  availability_status: "available",
  price_amount: "94.90",
  price_currency: "EUR",
  affiliate_url: null,
  updated_at: "2026-08-05T10:00:00.000Z",
  current_observed_at: "2026-08-05T09:00:00.000Z",
};

/** Offer tables are read page by page (fetchAllRows): honours .range() and
 * reports the exact count, like PostgREST with `count: "exact"`. */
function pagedTable(
  rows: readonly unknown[] | null,
  error: unknown,
  eqCalls: [string, unknown][],
  rangeCalls: [number, number][],
  selectCalls: string[],
) {
  let range: [number, number] | null = null;
  const node = {
    select: (columns: string) => {
      selectCalls.push(columns);
      return node;
    },
    eq: (column: string, value: unknown) => {
      eqCalls.push([column, value]);
      return node;
    },
    order: () => node,
    range: (from: number, to: number) => {
      rangeCalls.push([from, to]);
      range = [from, to];
      return node;
    },
    then(resolve: (value: unknown) => unknown) {
      const data =
        rows === null ? null : range ? rows.slice(range[0], range[1] + 1) : rows;
      return Promise.resolve({
        data,
        error,
        count: rows === null ? null : rows.length,
      }).then(resolve);
    },
  };
  return node;
}

function mockSupabase({
  offers = [offerRow],
  offersError = null as unknown,
  components = [{ id: offerRow.public_component_id, catalog_status: "active" }],
  bundleOffers = [] as readonly (typeof bundleOfferRow)[],
  bundleOffersError = null as unknown,
  bundles = [] as readonly { id: string; catalog_status: string }[],
}: {
  offers?: readonly (typeof offerRow)[];
  offersError?: unknown;
  components?: readonly { id: string; catalog_status: string }[];
  bundleOffers?: readonly (typeof bundleOfferRow)[];
  bundleOffersError?: unknown;
  bundles?: readonly { id: string; catalog_status: string }[];
} = {}) {
  const eqCalls: [string, unknown][] = [];
  const rangeCalls: [number, number][] = [];
  const selectCalls: string[] = [];
  // Each target's status comes embedded in the offer row (RLS hides
  // withdrawn targets from the public client, hence null when unknown).
  const embed = <Row extends Record<string, unknown>>(
    rows: readonly Row[],
    key: "components" | "component_bundles",
    targetColumn: string,
    targets: readonly { id: string; catalog_status: string }[],
  ) =>
    rows.map((row) => ({
      ...row,
      [key]:
        targets
          .filter((target) => target.id === row[targetColumn])
          .map(({ catalog_status }) => ({ catalog_status }))[0] ?? null,
    }));
  const from = vi.fn((table: string) => {
    if (table === "component_market_offers") {
      return pagedTable(
        offersError ? null : embed(offers, "components", "public_component_id", components),
        offersError,
        eqCalls,
        rangeCalls,
        selectCalls,
      );
    }
    if (table === "component_bundle_market_offers") {
      return pagedTable(
        bundleOffersError
          ? null
          : embed(bundleOffers, "component_bundles", "public_bundle_id", bundles),
        bundleOffersError,
        eqCalls,
        rangeCalls,
        selectCalls,
      );
    }
    // A separate lookup of the targets (formerly `.in("id", [...])`) must
    // never come back: its URL outgrew the limit at ~1000 targets.
    throw new Error(`unexpected table ${table}`);
  });

  vi.mocked(createClient).mockResolvedValue({ from } as never);

  return { eqCalls, rangeCalls, selectCalls, from };
}

beforeEach(() => {
  vi.mocked(createClient).mockReset();
});

describe("component offers via the public Supabase client", () => {
  it("reads component_market_offers through createClient", async () => {
    mockSupabase();
    const repository = createPostgresBuilderPublicMarketOffersRepository();

    const rows = await repository.loadForMarket("FR");

    expect(rows).toEqual([
      {
        offer_id: offerRow.id,
        target_type: "component",
        target_id: offerRow.public_component_id,
        offer_scope: "listing",
        provider_variant_id: null,
        provider: "aliexpress",
        external_product_id: "1005006201205529",
        country_code: "FR",
        availability_status: "available",
        price_amount: "59.90",
        price_currency: "EUR",
        affiliate_url: "https://affiliate.example.test/offer",
        updated_at: new Date("2026-08-06T10:00:00.000Z"),
        observed_at: new Date("2026-08-06T09:00:00.000Z"),
        target_is_active: true,
        target_category: null,
      },
    ]);
  });

  it("reads the lot content and the target's category, which says how many parts a build needs", async () => {
    const selectCalls: string[] = [];
    const embeddedRows: Record<string, unknown[]> = {
      component_market_offers: [
        {
          ...offerRow,
          pack_unit_count: 4,
          components: { catalog_status: "active", component_categories: { slug: "propeller" } },
        },
      ],
      component_bundle_market_offers: [],
    };
    vi.mocked(createClient).mockResolvedValue({
      from: (table: string) => ({
        select: (columns: string) => {
          selectCalls.push(columns);
          const query = {
            eq: () => query,
            order: () => query,
            range: async () => ({
              data: embeddedRows[table] ?? [],
              error: null,
              count: embeddedRows[table]?.length ?? 0,
            }),
          };
          return query;
        },
      }),
    } as never);
    const repository = createPostgresBuilderPublicMarketOffersRepository();

    const rows = await repository.loadForMarket("FR");

    expect(selectCalls.join(" ")).toContain("pack_unit_count, components(catalog_status, component_categories(slug))");
    expect(rows.find((row) => row.target_type === "component")).toMatchObject({
      pack_unit_count: 4,
      target_category: "propeller",
      target_is_active: true,
    });
  });

  it("reads every offer past PostgREST's 1000-row cap instead of truncating", async () => {
    const offers = Array.from({ length: 2500 }, (_, index) => ({
      ...offerRow,
      id: `11111111-1111-4111-8111-${String(index).padStart(12, "0")}`,
    }));
    const { rangeCalls } = mockSupabase({ offers });
    const repository = createPostgresBuilderPublicMarketOffersRepository();

    const rows = await repository.loadForMarket("FR");

    expect(rows).toHaveLength(2500);
    // Three pages of component offers, plus the single (empty) page of
    // bundle offers that loadForMarket also reads.
    expect(rangeCalls).toHaveLength(4);
    expect(rangeCalls).toContainEqual([1000, 1999]);
    expect(rangeCalls).toContainEqual([2000, 2999]);
  });

  it("reads each target's status embedded in the offer request, not in a second query", async () => {
    const { selectCalls } = mockSupabase();
    const repository = createPostgresBuilderPublicMarketOffersRepository();

    await repository.loadForMarket("FR");

    expect(selectCalls).toEqual(
      expect.arrayContaining([
        expect.stringContaining("components(catalog_status, component_categories(slug))"),
        expect.stringContaining("component_bundles(catalog_status)"),
      ]),
    );
  });

  it("filters by country_code on loadForMarket", async () => {
    const { eqCalls } = mockSupabase();
    const repository = createPostgresBuilderPublicMarketOffersRepository();

    await repository.loadForMarket("FR");

    expect(eqCalls).toContainEqual(["country_code", "FR"]);
  });

  it("filters by id on loadRedirectSource", async () => {
    const { eqCalls } = mockSupabase();
    const repository = createPostgresBuilderPublicMarketOffersRepository();

    await repository.loadRedirectSource(offerRow.id);

    expect(eqCalls).toContainEqual(["id", offerRow.id]);
  });

  it("filters by component id and market on loadForTarget", async () => {
    const { eqCalls } = mockSupabase();
    const repository = createPostgresBuilderPublicMarketOffersRepository();

    const rows = await repository.loadForTarget({
      targetType: "component",
      targetId: offerRow.public_component_id,
      market: "FR",
    });

    expect(eqCalls).toContainEqual([
      "public_component_id",
      offerRow.public_component_id,
    ]);
    expect(eqCalls).toContainEqual(["country_code", "FR"]);
    expect(rows).toHaveLength(1);
  });

  it("marks the offer inactive when the component is withdrawn", async () => {
    mockSupabase({
      components: [
        { id: offerRow.public_component_id, catalog_status: "withdrawn" },
      ],
    });
    const repository = createPostgresBuilderPublicMarketOffersRepository();

    const [row] = await repository.loadForMarket("FR");

    expect(row?.target_is_active).toBe(false);
  });

  it("returns an empty set when Supabase returns no offers, without throwing", async () => {
    mockSupabase({ offers: [] });
    const repository = createPostgresBuilderPublicMarketOffersRepository();

    await expect(repository.loadForMarket("FR")).resolves.toEqual([]);
  });

  it("wraps a Supabase read failure in a safe repository error", async () => {
    mockSupabase({ offersError: { message: "raw postgres detail" } });
    const repository = createPostgresBuilderPublicMarketOffersRepository();

    await expect(repository.loadForMarket("FR")).rejects.toMatchObject({
      code: "repository-error",
    });
  });
});

describe("bundle offers via the public Supabase client", () => {
  it("reads component_bundle_market_offers through createClient instead of DATABASE_URL", async () => {
    mockSupabase({
      offers: [],
      bundleOffers: [bundleOfferRow],
      bundles: [
        { id: bundleOfferRow.public_bundle_id, catalog_status: "active" },
      ],
    });
    const repository = createPostgresBuilderPublicMarketOffersRepository();

    const rows = await repository.loadForMarket("FR");

    expect(rows).toEqual([
      {
        offer_id: bundleOfferRow.id,
        target_type: "bundle",
        target_id: bundleOfferRow.public_bundle_id,
        offer_scope: "catalog-item",
        provider_variant_id: null,
        provider: "aliexpress",
        external_product_id: "1005011593815844",
        country_code: "FR",
        availability_status: "available",
        price_amount: "94.90",
        price_currency: "EUR",
        affiliate_url: null,
        updated_at: new Date("2026-08-05T10:00:00.000Z"),
        observed_at: new Date("2026-08-05T09:00:00.000Z"),
        target_is_active: true,
      },
    ]);
  });

  it("filters by bundle id and market on loadForTarget", async () => {
    const { eqCalls } = mockSupabase({
      offers: [],
      bundleOffers: [bundleOfferRow],
      bundles: [
        { id: bundleOfferRow.public_bundle_id, catalog_status: "active" },
      ],
    });
    const repository = createPostgresBuilderPublicMarketOffersRepository();

    const rows = await repository.loadForTarget({
      targetType: "bundle",
      targetId: bundleOfferRow.public_bundle_id,
      market: "FR",
    });

    expect(eqCalls).toContainEqual([
      "public_bundle_id",
      bundleOfferRow.public_bundle_id,
    ]);
    expect(rows).toHaveLength(1);
    expect(rows[0]?.target_type).toBe("bundle");
  });

  it("merges component and bundle offers together", async () => {
    mockSupabase({
      bundleOffers: [bundleOfferRow],
      bundles: [
        { id: bundleOfferRow.public_bundle_id, catalog_status: "active" },
      ],
    });
    const repository = createPostgresBuilderPublicMarketOffersRepository();

    const rows = await repository.loadForMarket("FR");

    expect(rows.map((row) => row.target_type).sort()).toEqual([
      "bundle",
      "component",
    ]);
  });

  it("marks the bundle offer inactive when the bundle is withdrawn", async () => {
    mockSupabase({
      offers: [],
      bundleOffers: [bundleOfferRow],
      bundles: [
        { id: bundleOfferRow.public_bundle_id, catalog_status: "withdrawn" },
      ],
    });
    const repository = createPostgresBuilderPublicMarketOffersRepository();

    const [row] = await repository.loadForMarket("FR");

    expect(row?.target_is_active).toBe(false);
  });

  it("returns an empty bundle set when Supabase returns no bundle offers, without throwing", async () => {
    mockSupabase({ offers: [], bundleOffers: [] });
    const repository = createPostgresBuilderPublicMarketOffersRepository();

    await expect(repository.loadForMarket("FR")).resolves.toEqual([]);
  });

  it("wraps a bundle Supabase read failure in a safe repository error", async () => {
    mockSupabase({
      offers: [],
      bundleOffersError: { message: "raw postgres detail" },
    });
    const repository = createPostgresBuilderPublicMarketOffersRepository();

    await expect(repository.loadForMarket("FR")).rejects.toMatchObject({
      code: "repository-error",
    });
  });
});
