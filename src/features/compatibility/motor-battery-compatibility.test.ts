import { describe, expect, it } from "vitest";
import type { BatterySpecifications } from "@/features/catalog/battery-specifications";
import type { MotorSpecifications } from "@/features/catalog/motor-specifications";
import {
  MOTOR_BATTERY_COMPATIBILITY_CODES,
  checkMotorBatteryCompatibility,
} from "./motor-battery-compatibility";

type MotorWithNullableBatteryRange = Omit<
  MotorSpecifications,
  "min_battery_cells" | "max_battery_cells"
> & {
  min_battery_cells: number | null;
  max_battery_cells: number | null;
};

type BatteryWithNullableCellCount = Omit<BatterySpecifications, "cell_count"> & {
  cell_count: number | null;
};

const createMotorSpecifications = (
  overrides: Partial<MotorWithNullableBatteryRange> = {},
): MotorWithNullableBatteryRange => ({
  stator_width_mm: 22,
  stator_height_mm: 7,
  kv: 1950,
  mount_pattern_mm: "16x16",
  propeller_mount_type: "standard-shaft",
  shaft_diameter_mm: 5,
  motor_weight_grams: 33,
  min_battery_cells: 3,
  max_battery_cells: 6,
  ...overrides,
});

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

describe("checkMotorBatteryCompatibility", () => {
  it("indique qu'une batterie sous la limite minimale est incompatible", () => {
    const result = checkMotorBatteryCompatibility(
      createMotorSpecifications({ min_battery_cells: 3, max_battery_cells: 6 }),
      createBatterySpecifications({ cell_count: 2 }),
    );

    expect(result.compatible).toBe(false);
  });

  it("accepte une batterie égale à la limite minimale", () => {
    const result = checkMotorBatteryCompatibility(
      createMotorSpecifications({ min_battery_cells: 3, max_battery_cells: 6 }),
      createBatterySpecifications({ cell_count: 3 }),
    );

    expect(result.compatible).toBe(true);
  });

  it("accepte une batterie au milieu de la plage", () => {
    const result = checkMotorBatteryCompatibility(
      createMotorSpecifications({ min_battery_cells: 3, max_battery_cells: 6 }),
      createBatterySpecifications({ cell_count: 4 }),
    );

    expect(result.compatible).toBe(true);
  });

  it("accepte une batterie égale à la limite maximale", () => {
    const result = checkMotorBatteryCompatibility(
      createMotorSpecifications({ min_battery_cells: 3, max_battery_cells: 6 }),
      createBatterySpecifications({ cell_count: 6 }),
    );

    expect(result.compatible).toBe(true);
  });

  it("indique qu'une batterie au-dessus de la limite maximale est incompatible", () => {
    const result = checkMotorBatteryCompatibility(
      createMotorSpecifications({ min_battery_cells: 3, max_battery_cells: 6 }),
      createBatterySpecifications({ cell_count: 7 }),
    );

    expect(result.compatible).toBe(false);
  });

  it("retourne le code compatible attendu", () => {
    const result = checkMotorBatteryCompatibility(
      createMotorSpecifications(),
      createBatterySpecifications({ cell_count: 4 }),
    );

    expect(result.code).toBe(
      MOTOR_BATTERY_COMPATIBILITY_CODES.fitsMotorRange,
    );
  });

  it("retourne le code incompatible attendu", () => {
    const result = checkMotorBatteryCompatibility(
      createMotorSpecifications({ min_battery_cells: 3, max_battery_cells: 6 }),
      createBatterySpecifications({ cell_count: 2 }),
    );

    expect(result.code).toBe(
      MOTOR_BATTERY_COMPATIBILITY_CODES.outsideMotorRange,
    );
  });

  it("retourne le nombre de cellules de la batterie", () => {
    const result = checkMotorBatteryCompatibility(
      createMotorSpecifications(),
      createBatterySpecifications({ cell_count: 5 }),
    );

    expect(result.batteryCellCount).toBe(5);
  });

  it("retourne la limite minimale moteur", () => {
    const result = checkMotorBatteryCompatibility(
      createMotorSpecifications({ min_battery_cells: 3 }),
      createBatterySpecifications(),
    );

    expect(result.motorMinBatteryCells).toBe(3);
  });

  it("retourne la limite maximale moteur", () => {
    const result = checkMotorBatteryCompatibility(
      createMotorSpecifications({ max_battery_cells: 6 }),
      createBatterySpecifications(),
    );

    expect(result.motorMaxBatteryCells).toBe(6);
  });

  it("inclut la batterie et la plage dans le message compatible", () => {
    const result = checkMotorBatteryCompatibility(
      createMotorSpecifications({ min_battery_cells: 3, max_battery_cells: 6 }),
      createBatterySpecifications({ cell_count: 4 }),
    );

    expect(result.message).toContain("4S");
    expect(result.message).toContain("3S-6S");
    expect(result.message).toContain("compatible");
  });

  it("inclut la batterie et la plage dans le message incompatible", () => {
    const result = checkMotorBatteryCompatibility(
      createMotorSpecifications({ min_battery_cells: 3, max_battery_cells: 6 }),
      createBatterySpecifications({ cell_count: 2 }),
    );

    expect(result.message).toContain("2S");
    expect(result.message).toContain("3S-6S");
    expect(result.message).toContain("hors plage");
  });

  it("ignore la capacité lorsque le nombre de cellules ne change pas", () => {
    const motor = createMotorSpecifications();
    const baseResult = checkMotorBatteryCompatibility(
      motor,
      createBatterySpecifications({ cell_count: 4, capacity_mah: 850 }),
    );
    const changedResult = checkMotorBatteryCompatibility(
      motor,
      createBatterySpecifications({ cell_count: 4, capacity_mah: 1500 }),
    );

    expect(changedResult.compatible).toBe(baseResult.compatible);
    expect(changedResult.code).toBe(baseResult.code);
  });

  it("ignore le connecteur lorsque le nombre de cellules ne change pas", () => {
    const motor = createMotorSpecifications();
    const baseResult = checkMotorBatteryCompatibility(
      motor,
      createBatterySpecifications({ cell_count: 4, connector_type: "XT30" }),
    );
    const changedResult = checkMotorBatteryCompatibility(
      motor,
      createBatterySpecifications({ cell_count: 4, connector_type: "XT60" }),
    );

    expect(changedResult.compatible).toBe(baseResult.compatible);
    expect(changedResult.code).toBe(baseResult.code);
  });

  it("ignore le KV moteur lorsque la plage batterie ne change pas", () => {
    const battery = createBatterySpecifications({ cell_count: 4 });
    const baseResult = checkMotorBatteryCompatibility(
      createMotorSpecifications({
        min_battery_cells: 3,
        max_battery_cells: 6,
        kv: 1950,
      }),
      battery,
    );
    const changedResult = checkMotorBatteryCompatibility(
      createMotorSpecifications({
        min_battery_cells: 3,
        max_battery_cells: 6,
        kv: 2450,
      }),
      battery,
    );

    expect(changedResult.compatible).toBe(baseResult.compatible);
    expect(changedResult.code).toBe(baseResult.code);
  });

  it("ne modifie pas les spécifications du moteur", () => {
    const motor = createMotorSpecifications();
    const initialMotor = structuredClone(motor);

    checkMotorBatteryCompatibility(motor, createBatterySpecifications());

    expect(motor).toEqual(initialMotor);
  });

  it("ne modifie pas les spécifications de la batterie", () => {
    const battery = createBatterySpecifications();
    const initialBattery = structuredClone(battery);

    checkMotorBatteryCompatibility(createMotorSpecifications(), battery);

    expect(battery).toEqual(initialBattery);
  });

  it("associe compatible true et false uniquement à leurs codes respectifs", () => {
    const compatibleResult = checkMotorBatteryCompatibility(
      createMotorSpecifications({ min_battery_cells: 3, max_battery_cells: 6 }),
      createBatterySpecifications({ cell_count: 4 }),
    );
    const incompatibleResult = checkMotorBatteryCompatibility(
      createMotorSpecifications({ min_battery_cells: 3, max_battery_cells: 6 }),
      createBatterySpecifications({ cell_count: 2 }),
    );

    expect(compatibleResult.compatible).toBe(true);
    expect(compatibleResult.code).toBe(
      MOTOR_BATTERY_COMPATIBILITY_CODES.fitsMotorRange,
    );
    expect(incompatibleResult.compatible).toBe(false);
    expect(incompatibleResult.code).toBe(
      MOTOR_BATTERY_COMPATIBILITY_CODES.outsideMotorRange,
    );
  });

  describe("données manquantes", () => {
    it("retourne missing-data quand cell_count de la batterie est null", () => {
      const result = checkMotorBatteryCompatibility(
        createMotorSpecifications(),
        createBatterySpecifications({ cell_count: null }),
      );

      expect(result.verdict).toBe("missing-data");
      expect(result.compatible).toBe(false);
      expect(result.code).toBe(MOTOR_BATTERY_COMPATIBILITY_CODES.missingData);
      if (result.verdict !== "missing-data") throw new Error("unreachable");
      expect(result.missingFields).toContainEqual({
        component: "battery",
        field: "cell_count",
      });
    });

    it("retourne missing-data quand min_battery_cells du moteur est null", () => {
      const result = checkMotorBatteryCompatibility(
        createMotorSpecifications({ min_battery_cells: null }),
        createBatterySpecifications(),
      );

      expect(result.verdict).toBe("missing-data");
      expect(result.compatible).toBe(false);
      if (result.verdict !== "missing-data") throw new Error("unreachable");
      expect(result.missingFields).toContainEqual({
        component: "motor",
        field: "min_battery_cells",
      });
    });

    it("retourne missing-data quand max_battery_cells du moteur est null", () => {
      const result = checkMotorBatteryCompatibility(
        createMotorSpecifications({ max_battery_cells: null }),
        createBatterySpecifications(),
      );

      expect(result.verdict).toBe("missing-data");
      expect(result.compatible).toBe(false);
      if (result.verdict !== "missing-data") throw new Error("unreachable");
      expect(result.missingFields).toContainEqual({
        component: "motor",
        field: "max_battery_cells",
      });
    });

    it("cumule tous les champs manquants quand plusieurs sont absents", () => {
      const result = checkMotorBatteryCompatibility(
        createMotorSpecifications({
          min_battery_cells: null,
          max_battery_cells: null,
        }),
        createBatterySpecifications({ cell_count: null }),
      );

      expect(result.verdict).toBe("missing-data");
      if (result.verdict !== "missing-data") throw new Error("unreachable");
      expect(result.missingFields).toHaveLength(3);
    });

    it("pose verdict compatible sur le cas compatible", () => {
      const result = checkMotorBatteryCompatibility(
        createMotorSpecifications({ min_battery_cells: 3, max_battery_cells: 6 }),
        createBatterySpecifications({ cell_count: 4 }),
      );

      expect(result.verdict).toBe("compatible");
    });

    it("pose verdict incompatible sur le cas hors plage, jamais missing-data à tort", () => {
      const result = checkMotorBatteryCompatibility(
        createMotorSpecifications({ min_battery_cells: 3, max_battery_cells: 6 }),
        createBatterySpecifications({ cell_count: 2 }),
      );

      expect(result.verdict).toBe("incompatible");
      expect(result.verdict).not.toBe("missing-data");
    });
  });
});
