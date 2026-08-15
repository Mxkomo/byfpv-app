import { describe, expect, it } from "vitest";
import type { BatterySpecifications } from "@/features/catalog/battery-specifications";
import type { EscSpecifications } from "@/features/catalog/esc-specifications";
import {
  BATTERY_ESC_COMPATIBILITY_CODES,
  checkBatteryEscCompatibility,
} from "./battery-esc-compatibility";

type BatteryWithNullableCellCount = Omit<BatterySpecifications, "cell_count"> & {
  cell_count: number | null;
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

describe("checkBatteryEscCompatibility", () => {
  it("indique qu'une batterie sous la limite minimale est incompatible", () => {
    const result = checkBatteryEscCompatibility(
      createBatterySpecifications({ cell_count: 2 }),
      createEscSpecifications({ min_battery_cells: 3, max_battery_cells: 6 }),
    );

    expect(result.compatible).toBe(false);
  });

  it("accepte une batterie égale à la limite minimale", () => {
    const result = checkBatteryEscCompatibility(
      createBatterySpecifications({ cell_count: 3 }),
      createEscSpecifications({ min_battery_cells: 3, max_battery_cells: 6 }),
    );

    expect(result.compatible).toBe(true);
  });

  it("accepte une batterie au milieu de la plage", () => {
    const result = checkBatteryEscCompatibility(
      createBatterySpecifications({ cell_count: 4 }),
      createEscSpecifications({ min_battery_cells: 3, max_battery_cells: 6 }),
    );

    expect(result.compatible).toBe(true);
  });

  it("accepte une batterie égale à la limite maximale", () => {
    const result = checkBatteryEscCompatibility(
      createBatterySpecifications({ cell_count: 6 }),
      createEscSpecifications({ min_battery_cells: 3, max_battery_cells: 6 }),
    );

    expect(result.compatible).toBe(true);
  });

  it("indique qu'une batterie au-dessus de la limite maximale est incompatible", () => {
    const result = checkBatteryEscCompatibility(
      createBatterySpecifications({ cell_count: 7 }),
      createEscSpecifications({ min_battery_cells: 3, max_battery_cells: 6 }),
    );

    expect(result.compatible).toBe(false);
  });

  it("retourne le code compatible attendu", () => {
    const result = checkBatteryEscCompatibility(
      createBatterySpecifications({ cell_count: 4 }),
      createEscSpecifications(),
    );

    expect(result.code).toBe(BATTERY_ESC_COMPATIBILITY_CODES.fitsEscRange);
  });

  it("retourne le code incompatible attendu", () => {
    const result = checkBatteryEscCompatibility(
      createBatterySpecifications({ cell_count: 2 }),
      createEscSpecifications({ min_battery_cells: 3, max_battery_cells: 6 }),
    );

    expect(result.code).toBe(BATTERY_ESC_COMPATIBILITY_CODES.outsideEscRange);
  });

  it("retourne le nombre de cellules de la batterie", () => {
    const result = checkBatteryEscCompatibility(
      createBatterySpecifications({ cell_count: 5 }),
      createEscSpecifications(),
    );

    expect(result.batteryCellCount).toBe(5);
  });

  it("retourne la limite minimale ESC", () => {
    const result = checkBatteryEscCompatibility(
      createBatterySpecifications(),
      createEscSpecifications({ min_battery_cells: 3 }),
    );

    expect(result.escMinBatteryCells).toBe(3);
  });

  it("retourne la limite maximale ESC", () => {
    const result = checkBatteryEscCompatibility(
      createBatterySpecifications(),
      createEscSpecifications({ max_battery_cells: 6 }),
    );

    expect(result.escMaxBatteryCells).toBe(6);
  });

  it("inclut la batterie et la plage dans le message compatible", () => {
    const result = checkBatteryEscCompatibility(
      createBatterySpecifications({ cell_count: 4 }),
      createEscSpecifications({ min_battery_cells: 3, max_battery_cells: 6 }),
    );

    expect(result.message).toContain("4S");
    expect(result.message).toContain("3S-6S");
    expect(result.message).toContain("compatible");
  });

  it("inclut la batterie et la plage dans le message incompatible", () => {
    const result = checkBatteryEscCompatibility(
      createBatterySpecifications({ cell_count: 2 }),
      createEscSpecifications({ min_battery_cells: 3, max_battery_cells: 6 }),
    );

    expect(result.message).toContain("2S");
    expect(result.message).toContain("3S-6S");
    expect(result.message).toContain("hors plage");
  });

  it("ignore la capacité lorsque le nombre de cellules ne change pas", () => {
    const esc = createEscSpecifications();
    const baseResult = checkBatteryEscCompatibility(
      createBatterySpecifications({ cell_count: 4, capacity_mah: 850 }),
      esc,
    );
    const changedResult = checkBatteryEscCompatibility(
      createBatterySpecifications({ cell_count: 4, capacity_mah: 1500 }),
      esc,
    );

    expect(changedResult.compatible).toBe(baseResult.compatible);
    expect(changedResult.code).toBe(baseResult.code);
  });

  it("ignore le connecteur batterie lorsque le nombre de cellules ne change pas", () => {
    const esc = createEscSpecifications();
    const baseResult = checkBatteryEscCompatibility(
      createBatterySpecifications({ cell_count: 4, connector_type: "XT30" }),
      esc,
    );
    const changedResult = checkBatteryEscCompatibility(
      createBatterySpecifications({ cell_count: 4, connector_type: "XT60" }),
      esc,
    );

    expect(changedResult.compatible).toBe(baseResult.compatible);
    expect(changedResult.code).toBe(baseResult.code);
  });

  it("ignore le courant ESC lorsque la plage batterie ne change pas", () => {
    const battery = createBatterySpecifications({ cell_count: 4 });
    const baseResult = checkBatteryEscCompatibility(
      battery,
      createEscSpecifications({
        continuous_current_amps: 35,
        burst_current_amps: 45,
        min_battery_cells: 3,
        max_battery_cells: 6,
      }),
    );
    const changedResult = checkBatteryEscCompatibility(
      battery,
      createEscSpecifications({
        continuous_current_amps: 60,
        burst_current_amps: 70,
        min_battery_cells: 3,
        max_battery_cells: 6,
      }),
    );

    expect(changedResult.compatible).toBe(baseResult.compatible);
    expect(changedResult.code).toBe(baseResult.code);
  });

  it("ne modifie pas les spécifications de la batterie", () => {
    const battery = createBatterySpecifications();
    const initialBattery = structuredClone(battery);

    checkBatteryEscCompatibility(battery, createEscSpecifications());

    expect(battery).toEqual(initialBattery);
  });

  it("ne modifie pas les spécifications de l'ESC", () => {
    const esc = createEscSpecifications();
    const initialEsc = structuredClone(esc);

    checkBatteryEscCompatibility(createBatterySpecifications(), esc);

    expect(esc).toEqual(initialEsc);
  });

  it("associe compatible true et false uniquement à leurs codes respectifs", () => {
    const compatibleResult = checkBatteryEscCompatibility(
      createBatterySpecifications({ cell_count: 4 }),
      createEscSpecifications({ min_battery_cells: 3, max_battery_cells: 6 }),
    );
    const incompatibleResult = checkBatteryEscCompatibility(
      createBatterySpecifications({ cell_count: 2 }),
      createEscSpecifications({ min_battery_cells: 3, max_battery_cells: 6 }),
    );

    expect(compatibleResult.compatible).toBe(true);
    expect(compatibleResult.code).toBe(
      BATTERY_ESC_COMPATIBILITY_CODES.fitsEscRange,
    );
    expect(incompatibleResult.compatible).toBe(false);
    expect(incompatibleResult.code).toBe(
      BATTERY_ESC_COMPATIBILITY_CODES.outsideEscRange,
    );
  });

  describe("données manquantes", () => {
    it("retourne missing-data quand cell_count de la batterie est null", () => {
      const result = checkBatteryEscCompatibility(
        createBatterySpecifications({ cell_count: null }),
        createEscSpecifications(),
      );

      expect(result.verdict).toBe("missing-data");
      expect(result.compatible).toBe(false);
      expect(result.code).toBe(BATTERY_ESC_COMPATIBILITY_CODES.missingData);
      if (result.verdict !== "missing-data") throw new Error("unreachable");
      expect(result.missingFields).toContainEqual({
        component: "battery",
        field: "cell_count",
      });
    });

    it("retourne missing-data quand min_battery_cells de l'ESC est null", () => {
      const result = checkBatteryEscCompatibility(
        createBatterySpecifications(),
        createEscSpecifications({ min_battery_cells: null }),
      );

      expect(result.verdict).toBe("missing-data");
      expect(result.compatible).toBe(false);
      if (result.verdict !== "missing-data") throw new Error("unreachable");
      expect(result.missingFields).toContainEqual({
        component: "esc",
        field: "min_battery_cells",
      });
    });

    it("retourne missing-data quand max_battery_cells de l'ESC est null", () => {
      const result = checkBatteryEscCompatibility(
        createBatterySpecifications(),
        createEscSpecifications({ max_battery_cells: null }),
      );

      expect(result.verdict).toBe("missing-data");
      expect(result.compatible).toBe(false);
      if (result.verdict !== "missing-data") throw new Error("unreachable");
      expect(result.missingFields).toContainEqual({
        component: "esc",
        field: "max_battery_cells",
      });
    });

    it("pose verdict compatible sur le cas compatible", () => {
      const result = checkBatteryEscCompatibility(
        createBatterySpecifications({ cell_count: 4 }),
        createEscSpecifications({ min_battery_cells: 3, max_battery_cells: 6 }),
      );

      expect(result.verdict).toBe("compatible");
    });

    it("pose verdict incompatible sur le cas hors plage", () => {
      const result = checkBatteryEscCompatibility(
        createBatterySpecifications({ cell_count: 2 }),
        createEscSpecifications({ min_battery_cells: 3, max_battery_cells: 6 }),
      );

      expect(result.verdict).toBe("incompatible");
    });
  });
});
