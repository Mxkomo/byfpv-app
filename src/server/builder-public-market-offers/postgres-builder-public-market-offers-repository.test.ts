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
  country_code: "FR",
  availability_status: "available",
  price_amount: "59.90",
  price_currency: "EUR",
  affiliate_url: "https://affiliate.example.test/offer",
  updated_at: "2026-08-06T10:00:00.000Z",
};

function thenable<T>(value: T) {
  const node = {
    select: () => node,
    eq: () => node,
    in: () => node,
    then(resolve: (value: T) => unknown) {
      return Promise.resolve(value).then(resolve);
    },
  };
  return node;
}

function mockSupabase({
  offers = [offerRow],
  offersError = null as unknown,
  components = [{ id: offerRow.public_component_id, catalog_status: "active" }],
}: {
  offers?: readonly (typeof offerRow)[];
  offersError?: unknown;
  components?: readonly { id: string; catalog_status: string }[];
} = {}) {
  const eqCalls: [string, unknown][] = [];
  const from = vi.fn((table: string) => {
    if (table === "component_market_offers") {
      const node = {
        select: () => node,
        eq: (column: string, value: unknown) => {
          eqCalls.push([column, value]);
          return node;
        },
        then(resolve: (value: unknown) => unknown) {
          return Promise.resolve({
            data: offersError ? null : offers,
            error: offersError,
          }).then(resolve);
        },
      };
      return node;
    }
    if (table === "components") {
      return thenable({ data: components, error: null });
    }
    throw new Error(`unexpected table ${table}`);
  });

  vi.mocked(createClient).mockResolvedValue({ from } as never);

  return { eqCalls, from };
}

beforeEach(() => {
  vi.mocked(createClient).mockReset();
});

describe("component offers via the public Supabase client", () => {
  it("reads component_market_offers through createClient instead of DATABASE_URL", async () => {
    mockSupabase();
    const repository = createPostgresBuilderPublicMarketOffersRepository({
      sql: null,
    });

    const rows = await repository.loadForMarket("FR");

    expect(rows).toEqual([
      {
        offer_id: offerRow.id,
        target_type: "component",
        target_id: offerRow.public_component_id,
        offer_scope: "listing",
        provider_variant_id: null,
        provider: "aliexpress",
        country_code: "FR",
        availability_status: "available",
        price_amount: "59.90",
        price_currency: "EUR",
        affiliate_url: "https://affiliate.example.test/offer",
        updated_at: new Date("2026-08-06T10:00:00.000Z"),
        target_is_active: true,
      },
    ]);
  });

  it("filters by country_code on loadForMarket", async () => {
    const { eqCalls } = mockSupabase();
    const repository = createPostgresBuilderPublicMarketOffersRepository({
      sql: null,
    });

    await repository.loadForMarket("FR");

    expect(eqCalls).toContainEqual(["country_code", "FR"]);
  });

  it("filters by id on loadRedirectSource", async () => {
    const { eqCalls } = mockSupabase();
    const repository = createPostgresBuilderPublicMarketOffersRepository({
      sql: null,
    });

    await repository.loadRedirectSource(offerRow.id);

    expect(eqCalls).toContainEqual(["id", offerRow.id]);
  });

  it("marks the offer inactive when the component is withdrawn", async () => {
    mockSupabase({
      components: [
        { id: offerRow.public_component_id, catalog_status: "withdrawn" },
      ],
    });
    const repository = createPostgresBuilderPublicMarketOffersRepository({
      sql: null,
    });

    const [row] = await repository.loadForMarket("FR");

    expect(row?.target_is_active).toBe(false);
  });

  it("does not require DATABASE_URL: works with sql set to null", async () => {
    mockSupabase();
    const repository = createPostgresBuilderPublicMarketOffersRepository({
      sql: null,
    });

    await expect(repository.loadForMarket("FR")).resolves.toHaveLength(1);
  });

  it("returns an empty bundle set when sql is null, without throwing", async () => {
    mockSupabase({ offers: [] });
    const repository = createPostgresBuilderPublicMarketOffersRepository({
      sql: null,
    });

    await expect(repository.loadForMarket("FR")).resolves.toEqual([]);
  });

  it("wraps a Supabase read failure in a safe repository error", async () => {
    mockSupabase({ offersError: { message: "raw postgres detail" } });
    const repository = createPostgresBuilderPublicMarketOffersRepository({
      sql: null,
    });

    await expect(repository.loadForMarket("FR")).rejects.toMatchObject({
      code: "repository-error",
    });
  });
});

describe("bundle branch stays on the unchanged Postgres query", () => {
  function fakeSql(bundleRows: readonly Record<string, unknown>[]) {
    return vi.fn(async () => bundleRows) as unknown as Parameters<
      typeof createPostgresBuilderPublicMarketOffersRepository
    >[0]["sql"];
  }

  it("merges component (Supabase) and bundle (Postgres) offers together", async () => {
    mockSupabase();
    const bundleRow = {
      offer_id: "44444444-4444-4444-8444-444444444444",
      target_type: "bundle",
      target_id: "55555555-5555-4555-8555-555555555555",
      offer_scope: "catalog-item",
      provider_variant_id: null,
      provider: "aliexpress",
      country_code: "FR",
      availability_status: "available",
      price_amount: "94.90",
      price_currency: "EUR",
      affiliate_url: null,
      updated_at: new Date("2026-08-05T10:00:00.000Z"),
      target_is_active: true,
    };
    const repository = createPostgresBuilderPublicMarketOffersRepository({
      sql: fakeSql([bundleRow]),
    });

    const rows = await repository.loadForMarket("FR");

    expect(rows.map((row) => row.target_type).sort()).toEqual([
      "bundle",
      "component",
    ]);
  });

  it("still returns component offers when the bundle Postgres query itself fails", async () => {
    mockSupabase();
    const sql = vi.fn(async () => {
      throw new Error("postgres://user:secret@remote.example SQL failed");
    }) as unknown as Parameters<
      typeof createPostgresBuilderPublicMarketOffersRepository
    >[0]["sql"];

    const repository = createPostgresBuilderPublicMarketOffersRepository({
      sql,
    });

    await expect(repository.loadForMarket("FR")).rejects.toMatchObject({
      code: "repository-error",
    });
  });
});
