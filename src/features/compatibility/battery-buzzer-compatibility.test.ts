import { describe, expect, it } from "vitest";
import type { BatterySpecifications } from "@/features/catalog/battery-specifications";
import type { BuzzerSpecifications } from "@/features/catalog/buzzer-specifications";
import {
  BATTERY_BUZZER_COMPATIBILITY_CODES,
  checkBatteryBuzzerCompatibility,
} from "./battery-buzzer-compatibility";

const createBatterySpecifications = (
  overrides: Partial<BatterySpecifications> = {},
): BatterySpecifications => ({
  chemistry: "LiPo",
  cell_count: 4,
  capacity_mah: 1500,
  continuous_discharge_c: 100,
  burst_discharge_c: 200,
  connector_type: "XT60",
  battery_weight_grams: 185,
  ...overrides,
});

const createBuzzerSpecifications = (
  overrides: Partial<BuzzerSpecifications> = {},
): BuzzerSpecifications => ({
  buzzer_type: "Autonomous lost model buzzer",
  power_source: "Main battery with backup cell",
  min_battery_cells: 2,
  max_battery_cells: 6,
  control_interface: "Flight controller buzzer pad",
  self_powered: true,
  backup_battery_capacity_mah: 30,
  backup_runtime_minutes: 30,
  sound_level_db: 90,
  lost_model_alarm_supported: true,
  low_voltage_alarm_supported: true,
  mounting_style: "Adhesive pad",
  buzzer_weight_grams: 4,
  ...overrides,
});

describe("checkBatteryBuzzerCompatibility", () => {
  it("indique qu'une batterie au milieu de la plage est compatible", () => {
    const result = checkBatteryBuzzerCompatibility(
      createBatterySpecifications({ cell_count: 4 }),
      createBuzzerSpecifications({ min_battery_cells: 2, max_battery_cells: 6 }),
    );

    expect(result.compatible).toBe(true);
  });

  it("accepte la limite minimale exacte", () => {
    const result = checkBatteryBuzzerCompatibility(
      createBatterySpecifications({ cell_count: 2 }),
      createBuzzerSpecifications({ min_battery_cells: 2, max_battery_cells: 6 }),
    );

    expect(result.compatible).toBe(true);
  });

  it("accepte la limite maximale exacte", () => {
    const result = checkBatteryBuzzerCompatibility(
      createBatterySpecifications({ cell_count: 6 }),
      createBuzzerSpecifications({ min_battery_cells: 2, max_battery_cells: 6 }),
    );

    expect(result.compatible).toBe(true);
  });

  it("indique qu'une batterie sous le minimum est incompatible", () => {
    const result = checkBatteryBuzzerCompatibility(
      createBatterySpecifications({ cell_count: 1 }),
      createBuzzerSpecifications({ min_battery_cells: 2, max_battery_cells: 6 }),
    );

    expect(result.compatible).toBe(false);
  });

  it("indique qu'une batterie au-dessus du maximum est incompatible", () => {
    const result = checkBatteryBuzzerCompatibility(
      createBatterySpecifications({ cell_count: 7 }),
      createBuzzerSpecifications({ min_battery_cells: 2, max_battery_cells: 6 }),
    );

    expect(result.compatible).toBe(false);
  });

  it("retourne le code compatible correct", () => {
    const result = checkBatteryBuzzerCompatibility(
      createBatterySpecifications({ cell_count: 4 }),
      createBuzzerSpecifications(),
    );

    expect(result.code).toBe(
      BATTERY_BUZZER_COMPATIBILITY_CODES.batteryCellCountWithinBuzzerRange,
    );
  });

  it("retourne le code sous le minimum correct", () => {
    const result = checkBatteryBuzzerCompatibility(
      createBatterySpecifications({ cell_count: 1 }),
      createBuzzerSpecifications(),
    );

    expect(result.code).toBe(
      BATTERY_BUZZER_COMPATIBILITY_CODES.batteryCellCountBelowBuzzerMinimum,
    );
  });

  it("retourne le code au-dessus du maximum correct", () => {
    const result = checkBatteryBuzzerCompatibility(
      createBatterySpecifications({ cell_count: 7 }),
      createBuzzerSpecifications(),
    );

    expect(result.code).toBe(
      BATTERY_BUZZER_COMPATIBILITY_CODES.batteryCellCountAboveBuzzerMaximum,
    );
  });

  it("retourne les valeurs batterie, minimum et maximum", () => {
    const result = checkBatteryBuzzerCompatibility(
      createBatterySpecifications({ cell_count: 5 }),
      createBuzzerSpecifications({ min_battery_cells: 3, max_battery_cells: 8 }),
    );

    expect(result.batteryCellCount).toBe(5);
    expect(result.buzzerMinBatteryCells).toBe(3);
    expect(result.buzzerMaxBatteryCells).toBe(8);
  });

  it("retourne les trois indicateurs vrais dans la plage", () => {
    const result = checkBatteryBuzzerCompatibility(
      createBatterySpecifications({ cell_count: 4 }),
      createBuzzerSpecifications({ min_battery_cells: 2, max_battery_cells: 6 }),
    );

    if (result.code === BATTERY_BUZZER_COMPATIBILITY_CODES.missingData) {
      throw new Error("Unexpected missing-data verdict.");
    }
    expect(result.meetsMinimumCellCount).toBe(true);
    expect(result.doesNotExceedMaximumCellCount).toBe(true);
    expect(result.isWithinSupportedCellRange).toBe(true);
  });

  it("retourne les indicateurs corrects sous le minimum", () => {
    const result = checkBatteryBuzzerCompatibility(
      createBatterySpecifications({ cell_count: 1 }),
      createBuzzerSpecifications({ min_battery_cells: 2, max_battery_cells: 6 }),
    );

    if (result.code === BATTERY_BUZZER_COMPATIBILITY_CODES.missingData) {
      throw new Error("Unexpected missing-data verdict.");
    }
    expect(result.meetsMinimumCellCount).toBe(false);
    expect(result.doesNotExceedMaximumCellCount).toBe(true);
    expect(result.isWithinSupportedCellRange).toBe(false);
  });

  it("retourne les indicateurs corrects au-dessus du maximum", () => {
    const result = checkBatteryBuzzerCompatibility(
      createBatterySpecifications({ cell_count: 7 }),
      createBuzzerSpecifications({ min_battery_cells: 2, max_battery_cells: 6 }),
    );

    if (result.code === BATTERY_BUZZER_COMPATIBILITY_CODES.missingData) {
      throw new Error("Unexpected missing-data verdict.");
    }
    expect(result.meetsMinimumCellCount).toBe(true);
    expect(result.doesNotExceedMaximumCellCount).toBe(false);
    expect(result.isWithinSupportedCellRange).toBe(false);
  });

  it("retourne zéro message d'incompatibilité dans le cas compatible", () => {
    const result = checkBatteryBuzzerCompatibility(
      createBatterySpecifications({ cell_count: 4 }),
      createBuzzerSpecifications(),
    );

    expect(result.incompatibilityMessages).toHaveLength(0);
  });

  it("retourne exactement un message sous le minimum", () => {
    const result = checkBatteryBuzzerCompatibility(
      createBatterySpecifications({ cell_count: 1 }),
      createBuzzerSpecifications(),
    );

    expect(result.incompatibilityMessages).toHaveLength(1);
  });

  it("retourne exactement un message au-dessus du maximum", () => {
    const result = checkBatteryBuzzerCompatibility(
      createBatterySpecifications({ cell_count: 7 }),
      createBuzzerSpecifications(),
    );

    expect(result.incompatibilityMessages).toHaveLength(1);
  });

  it("cite les nombres attendus dans le message sous le minimum", () => {
    const result = checkBatteryBuzzerCompatibility(
      createBatterySpecifications({ cell_count: 1 }),
      createBuzzerSpecifications({ min_battery_cells: 2, max_battery_cells: 6 }),
    );

    expect(result.message).toContain("1S");
    expect(result.message).toContain("2S");
    expect(result.incompatibilityMessages[0]).toContain("1S");
    expect(result.incompatibilityMessages[0]).toContain("2S");
  });

  it("cite les nombres attendus dans le message au-dessus du maximum", () => {
    const result = checkBatteryBuzzerCompatibility(
      createBatterySpecifications({ cell_count: 7 }),
      createBuzzerSpecifications({ min_battery_cells: 2, max_battery_cells: 6 }),
    );

    expect(result.message).toContain("7S");
    expect(result.message).toContain("6S");
    expect(result.incompatibilityMessages[0]).toContain("7S");
    expect(result.incompatibilityMessages[0]).toContain("6S");
  });

  it("cite la cellule batterie et les deux limites dans le message compatible", () => {
    const result = checkBatteryBuzzerCompatibility(
      createBatterySpecifications({ cell_count: 4 }),
      createBuzzerSpecifications({ min_battery_cells: 2, max_battery_cells: 6 }),
    );

    expect(result.message).toContain("4S");
    expect(result.message).toContain("2S-6S");
  });

  it("ignore les champs descriptifs du buzzer", () => {
    const battery = createBatterySpecifications({ cell_count: 4 });
    const baseResult = checkBatteryBuzzerCompatibility(
      battery,
      createBuzzerSpecifications({
        buzzer_type: "Autonomous lost model buzzer",
        power_source: "Main battery with backup cell",
        backup_battery_capacity_mah: 20,
        backup_runtime_minutes: 20,
        sound_level_db: 85,
        lost_model_alarm_supported: true,
        low_voltage_alarm_supported: true,
        mounting_style: "Adhesive pad",
        buzzer_weight_grams: 2.5,
      }),
    );
    const changedResult = checkBatteryBuzzerCompatibility(
      battery,
      createBuzzerSpecifications({
        buzzer_type: "Long range autonomous buzzer",
        power_source: "External backup cell",
        backup_battery_capacity_mah: 80,
        backup_runtime_minutes: 120,
        sound_level_db: 110,
        lost_model_alarm_supported: false,
        low_voltage_alarm_supported: false,
        mounting_style: "Screw mount",
        buzzer_weight_grams: 10,
      }),
    );

    expect(changedResult).toEqual(baseResult);
  });

  it("ignore les champs descriptifs de la batterie", () => {
    const buzzer = createBuzzerSpecifications();
    const baseResult = checkBatteryBuzzerCompatibility(
      createBatterySpecifications({
        cell_count: 4,
        chemistry: "LiPo",
        capacity_mah: 850,
        continuous_discharge_c: 80,
        burst_discharge_c: 120,
        connector_type: "XT30",
        battery_weight_grams: 95,
      }),
      buzzer,
    );
    const changedResult = checkBatteryBuzzerCompatibility(
      createBatterySpecifications({
        cell_count: 4,
        chemistry: "LiHV",
        capacity_mah: 1500,
        continuous_discharge_c: 100,
        burst_discharge_c: 200,
        connector_type: "XT60",
        battery_weight_grams: 185,
      }),
      buzzer,
    );

    expect(changedResult).toEqual(baseResult);
  });

  it("ignore control_interface", () => {
    const battery = createBatterySpecifications({ cell_count: 4 });
    const baseResult = checkBatteryBuzzerCompatibility(
      battery,
      createBuzzerSpecifications({
        control_interface: "Flight controller buzzer pad",
      }),
    );
    const changedResult = checkBatteryBuzzerCompatibility(
      battery,
      createBuzzerSpecifications({ control_interface: "Standalone timer" }),
    );

    expect(changedResult).toEqual(baseResult);
  });

  it("ne mute ni la batterie ni le buzzer", () => {
    const battery = createBatterySpecifications();
    const buzzer = createBuzzerSpecifications();
    const initialBattery = structuredClone(battery);
    const initialBuzzer = structuredClone(buzzer);

    checkBatteryBuzzerCompatibility(battery, buzzer);

    expect(battery).toEqual(initialBattery);
    expect(buzzer).toEqual(initialBuzzer);
  });

  it("associe strictement chaque code aux indicateurs et messages attendus", () => {
    const compatibleResult = checkBatteryBuzzerCompatibility(
      createBatterySpecifications({ cell_count: 4 }),
      createBuzzerSpecifications({ min_battery_cells: 2, max_battery_cells: 6 }),
    );
    const belowResult = checkBatteryBuzzerCompatibility(
      createBatterySpecifications({ cell_count: 1 }),
      createBuzzerSpecifications({ min_battery_cells: 2, max_battery_cells: 6 }),
    );
    const aboveResult = checkBatteryBuzzerCompatibility(
      createBatterySpecifications({ cell_count: 7 }),
      createBuzzerSpecifications({ min_battery_cells: 2, max_battery_cells: 6 }),
    );

    expect(compatibleResult).toMatchObject({
      compatible: true,
      code: BATTERY_BUZZER_COMPATIBILITY_CODES.batteryCellCountWithinBuzzerRange,
      meetsMinimumCellCount: true,
      doesNotExceedMaximumCellCount: true,
      isWithinSupportedCellRange: true,
      incompatibilityMessages: [],
    });
    expect(belowResult).toMatchObject({
      compatible: false,
      code: BATTERY_BUZZER_COMPATIBILITY_CODES.batteryCellCountBelowBuzzerMinimum,
      meetsMinimumCellCount: false,
      doesNotExceedMaximumCellCount: true,
      isWithinSupportedCellRange: false,
    });
    expect(belowResult.incompatibilityMessages).toHaveLength(1);
    expect(aboveResult).toMatchObject({
      compatible: false,
      code: BATTERY_BUZZER_COMPATIBILITY_CODES.batteryCellCountAboveBuzzerMaximum,
      meetsMinimumCellCount: true,
      doesNotExceedMaximumCellCount: false,
      isWithinSupportedCellRange: false,
    });
    expect(aboveResult.incompatibilityMessages).toHaveLength(1);
  });

  it("retourne des résultats identiques pour deux appels avec les mêmes entrées", () => {
    const battery = createBatterySpecifications({ cell_count: 4 });
    const buzzer = createBuzzerSpecifications({
      min_battery_cells: 2,
      max_battery_cells: 6,
    });

    expect(checkBatteryBuzzerCompatibility(battery, buzzer)).toEqual(
      checkBatteryBuzzerCompatibility(battery, buzzer),
    );
  });
});
