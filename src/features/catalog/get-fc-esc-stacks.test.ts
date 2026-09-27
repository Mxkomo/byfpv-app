import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("../../lib/supabase/server", () => ({ createClient: vi.fn() }));

import { createClient } from "../../lib/supabase/server";
import {
  FcEscStackCatalogSupabaseError,
  getFcEscStacks,
  mapFcEscStackRow,
} from "./get-fc-esc-stacks";

function createBundleQuery(data: unknown[]) {
  const eqCalls: [string, unknown][] = [];
  const query = {
    select: () => query,
    eq: (column: string, value: unknown) => {
      eqCalls.push([column, value]);
      return query;
    },
    order: () => query,
    range: () => Promise.resolve({ data, error: null, count: data.length }),
  };
  return { query, eqCalls };
}

// Offers come embedded in the bundle query: any other table read (such as
// the former `.in("public_bundle_id", ids)` offers query) is a regression.
function createOffersQuery(): never {
  throw new Error("offers must be embedded in the component_bundles query");
}

const bundleId = "11111111-1111-4111-8111-111111111111";

function completeRow() {
  return {
    id: bundleId,
    brand: "ByFPV Test Lab",
    model: "Core F7 55A Stack",
    slug: "byfpv-test-lab-core-f7-55a-stack",
    description: "Stack fictive",
    image_url: null,
    total_weight_grams: 25,
    catalog_status: "active",
    component_bundle_items: [
      {
        role: "flight-controller",
        specifications: {
          controller_type: "F7",
          mcu: "STM32F722",
          gyro: "ICM42688P",
          uart_count: 6,
          motor_output_count: 8,
          min_battery_cells: 3,
          max_battery_cells: 6,
          mount_pattern_mm: "30.5x30.5",
          firmware: "Betaflight",
          has_osd: true,
          blackbox_storage_mb: 16,
          has_barometer: true,
          fc_weight_grams: 8,
        },
      },
      {
        role: "esc",
        specifications: {
          esc_type: "4-in-1",
          motor_output_count: 4,
          continuous_current_amps: 55,
          burst_current_amps: 65,
          min_battery_cells: 3,
          max_battery_cells: 6,
          mount_pattern_mm: "30.5x30.5",
          firmware: "AM32",
          power_connector_type: "XT60",
          esc_weight_grams: 16,
        },
      },
    ],
  };
}

describe("FC + ESC stack catalog contract", () => {
  it("maps both complete snapshots to correlated builder members", () => {
    const members = mapFcEscStackRow(completeRow(), {
      offer: {
        public_bundle_id: bundleId,
        country_code: "FR",
        availability_status: "available",
        price_amount: "94.90",
        price_currency: "EUR",
      },
      market: "FR",
    });

    expect(members.flightController.specifications).toEqual(
      completeRow().component_bundle_items[0]?.specifications,
    );
    expect(members.esc.specifications).toEqual(
      completeRow().component_bundle_items[1]?.specifications,
    );
    expect(members.flightController.bundleMembership).toMatchObject({
      bundleId,
      role: "flight-controller",
      counterpartId: `bundle:${bundleId}:esc`,
      totalWeightGrams: 25,
      priceCents: 9490,
      catalogStatus: "active",
    });
    expect(members.esc.bundleMembership).toMatchObject({
      bundleId,
      role: "esc",
      counterpartId: `bundle:${bundleId}:flight-controller`,
      totalWeightGrams: 25,
      priceCents: 9490,
      catalogStatus: "active",
    });
  });

  it("keeps a missing bundle offer as an unknown price", () => {
    const members = mapFcEscStackRow(completeRow());

    expect(members.esc.priceCents).toBeNull();
    expect(members.flightController.priceCents).toBeNull();
    expect(members.esc.bundleMembership?.priceCents).toBeNull();
  });

  it("keeps the public schemas strict and rejects extra or missing members", () => {
    expect(() =>
      mapFcEscStackRow({ ...completeRow(), unexpected: true }),
    ).toThrow(FcEscStackCatalogSupabaseError);
    expect(() =>
      mapFcEscStackRow({
        ...completeRow(),
        component_bundle_items: completeRow().component_bundle_items.slice(0, 1),
      }),
    ).toThrow(FcEscStackCatalogSupabaseError);
  });
});

function completeCatalogRow() {
  return {
    ...completeRow(),
    mount_pattern_mm: "30.5x30.5",
    fc_esc_connection: "8-pin",
    stack_height_mm: 12,
  };
}

describe("getFcEscStacks market offers", () => {
  it("prices each stack from its offer embedded in the same request", async () => {
    const { query: bundleQuery, eqCalls } = createBundleQuery([
      {
        ...completeCatalogRow(),
        component_bundle_market_offers: [
          {
            public_bundle_id: bundleId,
            country_code: "FR",
            availability_status: "available",
            price_amount: "94.90",
            price_currency: "EUR",
          },
        ],
      },
    ]);
    vi.mocked(createClient).mockResolvedValue({
      from: (table: string) =>
        table === "component_bundles" ? bundleQuery : createOffersQuery(),
    } as never);

    const [stack] = await getFcEscStacks({ market: "FR" });

    expect(stack?.priceCents).toBe(9490);
    expect(eqCalls).toContainEqual([
      "component_bundle_market_offers.country_code",
      "FR",
    ]);
  });

  it("keeps a stack without any offer, unpriced", async () => {
    const { query: bundleQuery } = createBundleQuery([
      { ...completeCatalogRow(), component_bundle_market_offers: [] },
    ]);
    vi.mocked(createClient).mockResolvedValue({
      from: (table: string) =>
        table === "component_bundles" ? bundleQuery : createOffersQuery(),
    } as never);

    const stacks = await getFcEscStacks({ market: "FR" });

    expect(stacks).toHaveLength(1);
    expect(stacks[0]?.priceCents).toBeNull();
  });
});

describe("getFcEscStacks catalog_status filter", () => {
  it("queries only active stacks by default, like every other catalog getter", async () => {
    const { query: bundleQuery, eqCalls } = createBundleQuery([]);
    vi.mocked(createClient).mockResolvedValue({
      from: (table: string) =>
        table === "component_bundles" ? bundleQuery : createOffersQuery(),
    } as never);

    await getFcEscStacks({ market: "FR" });

    expect(eqCalls).toContainEqual(["catalog_status", "active"]);
    expect(eqCalls).not.toContainEqual(["catalog_status", "withdrawn"]);
  });

  it("queries withdrawn stacks only when explicitly requested for historical resolution", async () => {
    const { query: bundleQuery, eqCalls } = createBundleQuery([]);
    vi.mocked(createClient).mockResolvedValue({
      from: (table: string) =>
        table === "component_bundles" ? bundleQuery : createOffersQuery(),
    } as never);

    await getFcEscStacks({ market: "FR", catalogStatus: "withdrawn" });

    expect(eqCalls).toContainEqual(["catalog_status", "withdrawn"]);
    expect(eqCalls).not.toContainEqual(["catalog_status", "active"]);
  });
});

describe("getFcEscStacks is_fixture filter", () => {
  it("excludes fixture stacks, active or withdrawn, so test/QA data never reaches the Builder", async () => {
    const { query: activeQuery, eqCalls: activeEqCalls } = createBundleQuery(
      [],
    );
    vi.mocked(createClient).mockResolvedValue({
      from: (table: string) =>
        table === "component_bundles" ? activeQuery : createOffersQuery(),
    } as never);
    await getFcEscStacks({ market: "FR" });
    expect(activeEqCalls).toContainEqual(["is_fixture", false]);

    const { query: withdrawnQuery, eqCalls: withdrawnEqCalls } =
      createBundleQuery([]);
    vi.mocked(createClient).mockResolvedValue({
      from: (table: string) =>
        table === "component_bundles" ? withdrawnQuery : createOffersQuery(),
    } as never);
    await getFcEscStacks({ market: "FR", catalogStatus: "withdrawn" });
    expect(withdrawnEqCalls).toContainEqual(["is_fixture", false]);
  });
});
