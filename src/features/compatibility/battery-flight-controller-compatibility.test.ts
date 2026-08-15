import { describe, expect, it } from "vitest";
import type { BatterySpecifications } from "@/features/catalog/battery-specifications";
import type { FlightControllerSpecifications } from "@/features/catalog/flight-controller-specifications";
import {
  BATTERY_FLIGHT_CONTROLLER_COMPATIBILITY_CODES,
  checkBatteryFlightControllerCompatibility,
} from "./battery-flight-controller-compatibility";

type BatteryWithNullableCellCount = Omit<BatterySpecifications, "cell_count"> & {
  cell_count: number | null;
};

type FlightControllerWithNullableBatteryRange = Omit<
  FlightControllerSpecifications,
  "min_battery_cells" | "max_battery_cells"
> & {
  min_battery_cells: number | null;
  max_battery_cells: number | null;
};

const createBatterySpecifications = (
  overrides: Partial<BatteryWithNullableCellCount> = {},
): BatteryWithNullableCellCount => ({
  chemistry: "LiPo",
  cell_count: 4,
  capacity_mah: 1500,
  continuous_discharge_c: 100,
  burst_discharge_c: 200,
  connector_type: "XT60",
  battery_weight_grams: 185,
  ...overrides,
});

const createFlightControllerSpecifications = (
  overrides: Partial<FlightControllerWithNullableBatteryRange> = {},
): FlightControllerWithNullableBatteryRange => ({
  controller_type: "Standalone FC",
  mcu: "F405",
  gyro: "MPU6000",
  uart_count: 5,
  motor_output_count: 4,
  min_battery_cells: 3,
  max_battery_cells: 6,
  mount_pattern_mm: "20x20",
  firmware: "Betaflight",
  has_osd: true,
  blackbox_storage_mb: 16,
  has_barometer: false,
  fc_weight_grams: 6.5,
  ...overrides,
});

describe("checkBatteryFlightControllerCompatibility", () => {
  it("indique qu'une batterie sous la limite minimale est incompatible", () => {
    const result = checkBatteryFlightControllerCompatibility(
      createBatterySpecifications({ cell_count: 2 }),
      createFlightControllerSpecifications({
        min_battery_cells: 3,
        max_battery_cells: 6,
      }),
    );

    expect(result.compatible).toBe(false);
  });

  it("accepte une batterie égale à la limite minimale", () => {
    const result = checkBatteryFlightControllerCompatibility(
      createBatterySpecifications({ cell_count: 3 }),
      createFlightControllerSpecifications({
        min_battery_cells: 3,
        max_battery_cells: 6,
      }),
    );

    expect(result.compatible).toBe(true);
  });

  it("accepte une batterie au milieu de la plage", () => {
    const result = checkBatteryFlightControllerCompatibility(
      createBatterySpecifications({ cell_count: 4 }),
      createFlightControllerSpecifications({
        min_battery_cells: 3,
        max_battery_cells: 6,
      }),
    );

    expect(result.compatible).toBe(true);
  });

  it("accepte une batterie égale à la limite maximale", () => {
    const result = checkBatteryFlightControllerCompatibility(
      createBatterySpecifications({ cell_count: 6 }),
      createFlightControllerSpecifications({
        min_battery_cells: 3,
        max_battery_cells: 6,
      }),
    );

    expect(result.compatible).toBe(true);
  });

  it("indique qu'une batterie au-dessus de la limite maximale est incompatible", () => {
    const result = checkBatteryFlightControllerCompatibility(
      createBatterySpecifications({ cell_count: 7 }),
      createFlightControllerSpecifications({
        min_battery_cells: 3,
        max_battery_cells: 6,
      }),
    );

    expect(result.compatible).toBe(false);
  });

  it("retourne le code compatible attendu", () => {
    const result = checkBatteryFlightControllerCompatibility(
      createBatterySpecifications({ cell_count: 4 }),
      createFlightControllerSpecifications(),
    );

    expect(result.code).toBe(
      BATTERY_FLIGHT_CONTROLLER_COMPATIBILITY_CODES.fitsFlightControllerRange,
    );
  });

  it("retourne le code incompatible attendu", () => {
    const result = checkBatteryFlightControllerCompatibility(
      createBatterySpecifications({ cell_count: 2 }),
      createFlightControllerSpecifications({
        min_battery_cells: 3,
        max_battery_cells: 6,
      }),
    );

    expect(result.code).toBe(
      BATTERY_FLIGHT_CONTROLLER_COMPATIBILITY_CODES.outsideFlightControllerRange,
    );
  });

  it("retourne le nombre de cellules de la batterie", () => {
    const result = checkBatteryFlightControllerCompatibility(
      createBatterySpecifications({ cell_count: 5 }),
      createFlightControllerSpecifications(),
    );

    expect(result.batteryCellCount).toBe(5);
  });

  it("retourne la limite minimale FC", () => {
    const result = checkBatteryFlightControllerCompatibility(
      createBatterySpecifications(),
      createFlightControllerSpecifications({ min_battery_cells: 3 }),
    );

    expect(result.flightControllerMinBatteryCells).toBe(3);
  });

  it("retourne la limite maximale FC", () => {
    const result = checkBatteryFlightControllerCompatibility(
      createBatterySpecifications(),
      createFlightControllerSpecifications({ max_battery_cells: 6 }),
    );

    expect(result.flightControllerMaxBatteryCells).toBe(6);
  });

  it("inclut la batterie et la plage dans le message compatible", () => {
    const result = checkBatteryFlightControllerCompatibility(
      createBatterySpecifications({ cell_count: 4 }),
      createFlightControllerSpecifications({
        min_battery_cells: 3,
        max_battery_cells: 6,
      }),
    );

    expect(result.message).toContain("4S");
    expect(result.message).toContain("3S-6S");
    expect(result.message).toContain("compatible");
  });

  it("inclut la batterie et la plage dans le message incompatible", () => {
    const result = checkBatteryFlightControllerCompatibility(
      createBatterySpecifications({ cell_count: 2 }),
      createFlightControllerSpecifications({
        min_battery_cells: 3,
        max_battery_cells: 6,
      }),
    );

    expect(result.message).toContain("2S");
    expect(result.message).toContain("3S-6S");
    expect(result.message).toContain("hors plage");
  });

  it("ignore la capacité lorsque le nombre de cellules ne change pas", () => {
    const flightController = createFlightControllerSpecifications();
    const baseResult = checkBatteryFlightControllerCompatibility(
      createBatterySpecifications({ cell_count: 4, capacity_mah: 850 }),
      flightController,
    );
    const changedResult = checkBatteryFlightControllerCompatibility(
      createBatterySpecifications({ cell_count: 4, capacity_mah: 1500 }),
      flightController,
    );

    expect(changedResult.compatible).toBe(baseResult.compatible);
    expect(changedResult.code).toBe(baseResult.code);
  });

  it("ignore le connecteur batterie lorsque le nombre de cellules ne change pas", () => {
    const flightController = createFlightControllerSpecifications();
    const baseResult = checkBatteryFlightControllerCompatibility(
      createBatterySpecifications({ cell_count: 4, connector_type: "XT30" }),
      flightController,
    );
    const changedResult = checkBatteryFlightControllerCompatibility(
      createBatterySpecifications({ cell_count: 4, connector_type: "XT60" }),
      flightController,
    );

    expect(changedResult.compatible).toBe(baseResult.compatible);
    expect(changedResult.code).toBe(baseResult.code);
  });

  it("ignore le MCU FC lorsque la plage ne change pas", () => {
    const battery = createBatterySpecifications({ cell_count: 4 });
    const baseResult = checkBatteryFlightControllerCompatibility(
      battery,
      createFlightControllerSpecifications({
        min_battery_cells: 3,
        max_battery_cells: 6,
        mcu: "F405",
      }),
    );
    const changedResult = checkBatteryFlightControllerCompatibility(
      battery,
      createFlightControllerSpecifications({
        min_battery_cells: 3,
        max_battery_cells: 6,
        mcu: "H743",
      }),
    );

    expect(changedResult.compatible).toBe(baseResult.compatible);
    expect(changedResult.code).toBe(baseResult.code);
  });

  it("ne modifie pas les spécifications de la batterie", () => {
    const battery = createBatterySpecifications();
    const initialBattery = structuredClone(battery);

    checkBatteryFlightControllerCompatibility(
      battery,
      createFlightControllerSpecifications(),
    );

    expect(battery).toEqual(initialBattery);
  });

  it("ne modifie pas les spécifications du FC", () => {
    const flightController = createFlightControllerSpecifications();
    const initialFlightController = structuredClone(flightController);

    checkBatteryFlightControllerCompatibility(
      createBatterySpecifications(),
      flightController,
    );

    expect(flightController).toEqual(initialFlightController);
  });

  it("associe compatible true et false uniquement à leurs codes respectifs", () => {
    const compatibleResult = checkBatteryFlightControllerCompatibility(
      createBatterySpecifications({ cell_count: 4 }),
      createFlightControllerSpecifications({
        min_battery_cells: 3,
        max_battery_cells: 6,
      }),
    );
    const incompatibleResult = checkBatteryFlightControllerCompatibility(
      createBatterySpecifications({ cell_count: 2 }),
      createFlightControllerSpecifications({
        min_battery_cells: 3,
        max_battery_cells: 6,
      }),
    );

    expect(compatibleResult.compatible).toBe(true);
    expect(compatibleResult.code).toBe(
      BATTERY_FLIGHT_CONTROLLER_COMPATIBILITY_CODES.fitsFlightControllerRange,
    );
    expect(incompatibleResult.compatible).toBe(false);
    expect(incompatibleResult.code).toBe(
      BATTERY_FLIGHT_CONTROLLER_COMPATIBILITY_CODES.outsideFlightControllerRange,
    );
  });

  describe("données manquantes", () => {
    it("retourne missing-data quand cell_count de la batterie est null", () => {
      const result = checkBatteryFlightControllerCompatibility(
        createBatterySpecifications({ cell_count: null }),
        createFlightControllerSpecifications(),
      );

      expect(result.verdict).toBe("missing-data");
      expect(result.compatible).toBe(false);
      expect(result.code).toBe(
        BATTERY_FLIGHT_CONTROLLER_COMPATIBILITY_CODES.missingData,
      );
      if (result.verdict !== "missing-data") throw new Error("unreachable");
      expect(result.missingFields).toContainEqual({
        component: "battery",
        field: "cell_count",
      });
    });

    it("retourne missing-data quand min_battery_cells du FC est null", () => {
      const result = checkBatteryFlightControllerCompatibility(
        createBatterySpecifications(),
        createFlightControllerSpecifications({ min_battery_cells: null }),
      );

      expect(result.verdict).toBe("missing-data");
      expect(result.compatible).toBe(false);
      if (result.verdict !== "missing-data") throw new Error("unreachable");
      expect(result.missingFields).toContainEqual({
        component: "flightController",
        field: "min_battery_cells",
      });
    });

    it("retourne missing-data quand max_battery_cells du FC est null", () => {
      const result = checkBatteryFlightControllerCompatibility(
        createBatterySpecifications(),
        createFlightControllerSpecifications({ max_battery_cells: null }),
      );

      expect(result.verdict).toBe("missing-data");
      expect(result.compatible).toBe(false);
      if (result.verdict !== "missing-data") throw new Error("unreachable");
      expect(result.missingFields).toContainEqual({
        component: "flightController",
        field: "max_battery_cells",
      });
    });

    it("pose verdict compatible sur le cas compatible", () => {
      const result = checkBatteryFlightControllerCompatibility(
        createBatterySpecifications({ cell_count: 4 }),
        createFlightControllerSpecifications({
          min_battery_cells: 3,
          max_battery_cells: 6,
        }),
      );

      expect(result.verdict).toBe("compatible");
    });

    it("pose verdict incompatible sur le cas hors plage", () => {
      const result = checkBatteryFlightControllerCompatibility(
        createBatterySpecifications({ cell_count: 2 }),
        createFlightControllerSpecifications({
          min_battery_cells: 3,
          max_battery_cells: 6,
        }),
      );

      expect(result.verdict).toBe("incompatible");
    });
  });
});
