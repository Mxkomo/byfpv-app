import { describe, expect, it } from "vitest";
import type { BatterySpecifications } from "@/features/catalog/battery-specifications";
import type { EscSpecifications } from "@/features/catalog/esc-specifications";
import type { FlightControllerSpecifications } from "@/features/catalog/flight-controller-specifications";
import {
  BATTERY_FC_ESC_STACK_COMPATIBILITY_CODES,
  checkBatteryFcEscStackCompatibility,
} from "./battery-fc-esc-stack-compatibility";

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

type EscWithNullableBatteryRange = Omit<
  EscSpecifications,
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

const createEscSpecifications = (
  overrides: Partial<EscWithNullableBatteryRange> = {},
): EscWithNullableBatteryRange => ({
  esc_type: "4-in-1",
  motor_output_count: 4,
  continuous_current_amps: 45,
  burst_current_amps: 55,
  min_battery_cells: 3,
  max_battery_cells: 6,
  mount_pattern_mm: "20x20",
  firmware: "AM32",
  power_connector_type: "XT60",
  esc_weight_grams: 14,
  ...overrides,
});

describe("checkBatteryFcEscStackCompatibility", () => {
  it("indique qu'une batterie dans les deux plages est compatible", () => {
    const result = checkBatteryFcEscStackCompatibility(
      createBatterySpecifications({ cell_count: 4 }),
      createFlightControllerSpecifications({
        min_battery_cells: 3,
        max_battery_cells: 6,
      }),
      createEscSpecifications({ min_battery_cells: 3, max_battery_cells: 6 }),
    );

    expect(result.compatible).toBe(true);
    expect(result.verdict).toBe("compatible");
    expect(result.code).toBe(
      BATTERY_FC_ESC_STACK_COMPATIBILITY_CODES.fitsBothRanges,
    );
  });

  it("accepte une batterie aux bornes exactes des deux plages", () => {
    const result = checkBatteryFcEscStackCompatibility(
      createBatterySpecifications({ cell_count: 6 }),
      createFlightControllerSpecifications({
        min_battery_cells: 3,
        max_battery_cells: 6,
      }),
      createEscSpecifications({ min_battery_cells: 4, max_battery_cells: 6 }),
    );

    expect(result.compatible).toBe(true);
  });

  it("indique qu'une batterie hors plage FC uniquement est incompatible", () => {
    const result = checkBatteryFcEscStackCompatibility(
      createBatterySpecifications({ cell_count: 2 }),
      createFlightControllerSpecifications({
        min_battery_cells: 3,
        max_battery_cells: 6,
      }),
      createEscSpecifications({ min_battery_cells: 1, max_battery_cells: 6 }),
    );

    expect(result.compatible).toBe(false);
    expect(result.verdict).toBe("incompatible");
    expect(result.code).toBe(
      BATTERY_FC_ESC_STACK_COMPATIBILITY_CODES.outsideFlightControllerRange,
    );
    if (result.verdict !== "incompatible") throw new Error("unreachable");
    expect(result.incompatibilityMessages).toHaveLength(1);
    expect(result.incompatibilityMessages[0]).toContain("FC");
  });

  it("indique qu'une batterie hors plage ESC uniquement est incompatible", () => {
    const result = checkBatteryFcEscStackCompatibility(
      createBatterySpecifications({ cell_count: 2 }),
      createFlightControllerSpecifications({
        min_battery_cells: 1,
        max_battery_cells: 6,
      }),
      createEscSpecifications({ min_battery_cells: 3, max_battery_cells: 6 }),
    );

    expect(result.compatible).toBe(false);
    expect(result.code).toBe(
      BATTERY_FC_ESC_STACK_COMPATIBILITY_CODES.outsideEscRange,
    );
    if (result.verdict !== "incompatible") throw new Error("unreachable");
    expect(result.incompatibilityMessages[0]).toContain("ESC");
  });

  it("indique qu'une batterie hors des deux plages est incompatible avec les deux messages", () => {
    const result = checkBatteryFcEscStackCompatibility(
      createBatterySpecifications({ cell_count: 8 }),
      createFlightControllerSpecifications({
        min_battery_cells: 3,
        max_battery_cells: 6,
      }),
      createEscSpecifications({ min_battery_cells: 3, max_battery_cells: 6 }),
    );

    expect(result.compatible).toBe(false);
    expect(result.code).toBe(
      BATTERY_FC_ESC_STACK_COMPATIBILITY_CODES.outsideBothRanges,
    );
    if (result.verdict !== "incompatible") throw new Error("unreachable");
    expect(result.incompatibilityMessages[0]).toContain("FC");
    expect(result.incompatibilityMessages[0]).toContain("ESC");
  });

  describe("données manquantes", () => {
    it("retourne missing-data quand cell_count de la batterie est null", () => {
      const result = checkBatteryFcEscStackCompatibility(
        createBatterySpecifications({ cell_count: null }),
        createFlightControllerSpecifications(),
        createEscSpecifications(),
      );

      expect(result.verdict).toBe("missing-data");
      expect(result.compatible).toBe(false);
      expect(result.code).toBe(
        BATTERY_FC_ESC_STACK_COMPATIBILITY_CODES.missingData,
      );
      if (result.verdict !== "missing-data") throw new Error("unreachable");
      expect(result.missingFields).toContainEqual({
        component: "battery",
        field: "cell_count",
      });
    });

    it("retourne missing-data quand min_battery_cells du FC est null", () => {
      const result = checkBatteryFcEscStackCompatibility(
        createBatterySpecifications(),
        createFlightControllerSpecifications({ min_battery_cells: null }),
        createEscSpecifications(),
      );

      expect(result.verdict).toBe("missing-data");
      if (result.verdict !== "missing-data") throw new Error("unreachable");
      expect(result.missingFields).toContainEqual({
        component: "flightController",
        field: "min_battery_cells",
      });
    });

    it("retourne missing-data quand max_battery_cells du FC est null", () => {
      const result = checkBatteryFcEscStackCompatibility(
        createBatterySpecifications(),
        createFlightControllerSpecifications({ max_battery_cells: null }),
        createEscSpecifications(),
      );

      expect(result.verdict).toBe("missing-data");
      if (result.verdict !== "missing-data") throw new Error("unreachable");
      expect(result.missingFields).toContainEqual({
        component: "flightController",
        field: "max_battery_cells",
      });
    });

    it("retourne missing-data quand min_battery_cells de l'ESC est null", () => {
      const result = checkBatteryFcEscStackCompatibility(
        createBatterySpecifications(),
        createFlightControllerSpecifications(),
        createEscSpecifications({ min_battery_cells: null }),
      );

      expect(result.verdict).toBe("missing-data");
      if (result.verdict !== "missing-data") throw new Error("unreachable");
      expect(result.missingFields).toContainEqual({
        component: "esc",
        field: "min_battery_cells",
      });
    });

    it("retourne missing-data quand max_battery_cells de l'ESC est null", () => {
      const result = checkBatteryFcEscStackCompatibility(
        createBatterySpecifications(),
        createFlightControllerSpecifications(),
        createEscSpecifications({ max_battery_cells: null }),
      );

      expect(result.verdict).toBe("missing-data");
      if (result.verdict !== "missing-data") throw new Error("unreachable");
      expect(result.missingFields).toContainEqual({
        component: "esc",
        field: "max_battery_cells",
      });
    });

    it("cumule tous les champs manquants quand plusieurs sont absents", () => {
      const result = checkBatteryFcEscStackCompatibility(
        createBatterySpecifications({ cell_count: null }),
        createFlightControllerSpecifications({ min_battery_cells: null }),
        createEscSpecifications({ max_battery_cells: null }),
      );

      expect(result.verdict).toBe("missing-data");
      if (result.verdict !== "missing-data") throw new Error("unreachable");
      expect(result.missingFields).toHaveLength(3);
    });

    it("ne retombe jamais sur incompatible quand une donnée manque, même hors plage par ailleurs", () => {
      const result = checkBatteryFcEscStackCompatibility(
        createBatterySpecifications({ cell_count: 12 }),
        createFlightControllerSpecifications({ min_battery_cells: null }),
        createEscSpecifications({ min_battery_cells: 3, max_battery_cells: 6 }),
      );

      expect(result.verdict).toBe("missing-data");
      expect(result.verdict).not.toBe("incompatible");
    });
  });

  it("ne modifie pas les spécifications de la batterie", () => {
    const battery = createBatterySpecifications();
    const initialBattery = structuredClone(battery);

    checkBatteryFcEscStackCompatibility(
      battery,
      createFlightControllerSpecifications(),
      createEscSpecifications(),
    );

    expect(battery).toEqual(initialBattery);
  });

  it("ne modifie pas les spécifications du FC ni de l'ESC", () => {
    const flightController = createFlightControllerSpecifications();
    const esc = createEscSpecifications();
    const initialFlightController = structuredClone(flightController);
    const initialEsc = structuredClone(esc);

    checkBatteryFcEscStackCompatibility(
      createBatterySpecifications(),
      flightController,
      esc,
    );

    expect(flightController).toEqual(initialFlightController);
    expect(esc).toEqual(initialEsc);
  });
});
