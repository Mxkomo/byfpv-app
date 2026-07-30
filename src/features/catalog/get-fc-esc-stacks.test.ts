import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
import {
  FcEscStackCatalogSupabaseError,
  mapFcEscStackRow,
} from "./get-fc-esc-stacks";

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
