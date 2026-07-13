import { describe, expect, it } from "vitest";
import {
  BatterySpecificationsValidationError,
  mapBatteryRow,
  mapBatteryRows,
  type ComponentBatteryRow,
} from "./battery-catalog";

const validSpecifications = {
  chemistry: "LiPo",
  cell_count: 4,
  capacity_mah: 1500,
  continuous_discharge_c: 100,
  burst_discharge_c: 200,
  connector_type: "XT60",
  battery_weight_grams: 185,
};

function createBatteryRow(
  overrides: Partial<ComponentBatteryRow> = {},
): ComponentBatteryRow {
  return {
    id: "battery-1",
    brand: "ByFPV Demo",
    model: "ByFPV Demo Battery 4S 1500mAh",
    slug: "byfpv-demo-battery-4s-1500mah",
    description: "Donnee fictive de demonstration.",
    image_url: null,
    price_cents: null,
    specifications: validSpecifications,
    ...overrides,
  };
}

describe("mapBatteryRow", () => {
  it("transforme une ligne Supabase valide", () => {
    const battery = mapBatteryRow(createBatteryRow());

    expect(battery.specifications).toEqual(validSpecifications);
  });

  it("transforme image_url en imageUrl", () => {
    const battery = mapBatteryRow(
      createBatteryRow({ image_url: "https://example.test/battery.webp" }),
    );

    expect(battery.imageUrl).toBe("https://example.test/battery.webp");
  });

  it("conserve les champs d'affichage attendus", () => {
    const battery = mapBatteryRow(createBatteryRow());

    expect(battery).toMatchObject({
      id: "battery-1",
      brand: "ByFPV Demo",
      model: "ByFPV Demo Battery 4S 1500mAh",
      slug: "byfpv-demo-battery-4s-1500mah",
      description: "Donnee fictive de demonstration.",
    });
  });

  it("refuse des specifications invalides", () => {
    expect(() =>
      mapBatteryRow(
        createBatteryRow({
          specifications: {
            ...validSpecifications,
            burst_discharge_c: 90,
          },
        }),
      ),
    ).toThrow(BatterySpecificationsValidationError);
  });

  it("refuse une propriete supplementaire dans specifications", () => {
    expect(() =>
      mapBatteryRow(
        createBatteryRow({
          specifications: {
            ...validSpecifications,
            nominal_voltage_v: 14.8,
          },
        }),
      ),
    ).toThrow(BatterySpecificationsValidationError);
  });

  it("associe l'erreur de validation au slug concerne", () => {
    let caughtError: unknown;

    try {
      mapBatteryRow(
        createBatteryRow({
          slug: "byfpv-demo-battery-invalid",
          specifications: {
            ...validSpecifications,
            cell_count: 0,
          },
        }),
      );
    } catch (error) {
      caughtError = error;
    }

    expect(caughtError).toBeInstanceOf(BatterySpecificationsValidationError);
    expect((caughtError as BatterySpecificationsValidationError).slug).toBe(
      "byfpv-demo-battery-invalid",
    );
    expect((caughtError as Error).message).toContain(
      "byfpv-demo-battery-invalid",
    );
  });
});

describe("mapBatteryRows", () => {
  it("conserve l'ordre de plusieurs lignes", () => {
    const rows = [
      createBatteryRow({ id: "battery-a", model: "A" }),
      createBatteryRow({ id: "battery-b", model: "B" }),
    ];

    expect(mapBatteryRows(rows).map((battery) => battery.model)).toEqual([
      "A",
      "B",
    ]);
  });

  it("accepte une liste vide", () => {
    expect(mapBatteryRows([])).toEqual([]);
  });
});
