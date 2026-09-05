import { describe, expect, it } from "vitest";
import type { CatalogBattery } from "@/features/catalog/battery-catalog";
import type { CatalogEsc } from "@/features/catalog/esc-catalog";
import type { CatalogFlightController } from "@/features/catalog/flight-controller-catalog";
import type { CatalogMotor } from "@/features/catalog/motor-catalog";
import { getBatteryStepState } from "./builder-battery-selection";
import { getEscStepState } from "./builder-esc-selection";
import { getFlightControllerStepState } from "./builder-flight-controller-selection";
import { testFrenchCompatTranslator } from "../../../features/compatibility/test-compat-translator";

const createMotor = (
  overrides: Partial<CatalogMotor["specifications"]> = {},
): CatalogMotor => ({
  id: "motor-3-6s",
  brand: "ByFPV Demo",
  model: "ByFPV Demo Motor 2207 1950KV",
  slug: "byfpv-demo-motor-2207-1950kv",
  description: "Donnée fictive de démonstration.",
  imageUrl: null,
  priceCents: null,
  specifications: {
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
  },
});

const createBattery = ({
  id,
  cellCount,
}: {
  id: string;
  cellCount: number;
}): CatalogBattery => ({
  id,
  brand: "ByFPV Demo",
  model: `ByFPV Demo Battery ${cellCount}S 1300mAh`,
  slug: `byfpv-demo-battery-${cellCount}s-1300mah`,
  description: "Donnée fictive de démonstration.",
  imageUrl: null,
  priceCents: null,
  specifications: {
    chemistry: "LiPo",
    cell_count: cellCount,
    capacity_mah: 1300,
    continuous_discharge_c: 100,
    burst_discharge_c: 200,
    connector_type: "XT60",
    battery_weight_grams: 200,
  },
});

const createEsc = ({
  id,
  minBatteryCells,
  maxBatteryCells,
  mountPatternMm = "20x20",
  motorOutputCount = 4,
}: {
  id: string;
  minBatteryCells: number;
  maxBatteryCells: number;
  mountPatternMm?: string;
  motorOutputCount?: number;
}): CatalogEsc => ({
  id,
  brand: "ByFPV Demo",
  model: `ByFPV Demo ESC ${id}`,
  slug: `byfpv-demo-esc-${id}`,
  description: "Donnée fictive de démonstration.",
  imageUrl: null,
  priceCents: null,
  specifications: {
    esc_type: "4-in-1",
    motor_output_count: motorOutputCount,
    continuous_current_amps: 45,
    burst_current_amps: 55,
    min_battery_cells: minBatteryCells,
    max_battery_cells: maxBatteryCells,
    mount_pattern_mm: mountPatternMm,
    firmware: "AM32",
    power_connector_type: "XT60",
    esc_weight_grams: 14,
  },
});

const createFlightController = ({
  id,
  minBatteryCells = 3,
  maxBatteryCells = 6,
  mountPatternMm = "20x20",
  motorOutputCount = 4,
}: {
  id: string;
  minBatteryCells?: number;
  maxBatteryCells?: number;
  mountPatternMm?: string;
  motorOutputCount?: number;
}): CatalogFlightController => ({
  id,
  brand: "ByFPV Demo",
  model: `ByFPV Demo FC ${id}`,
  slug: `byfpv-demo-fc-${id}`,
  description: "Donnée fictive de démonstration.",
  imageUrl: null,
  priceCents: null,
  specifications: {
    controller_type: "Standalone FC",
    mcu: "F405",
    gyro: "ICM42688P",
    uart_count: 5,
    motor_output_count: motorOutputCount,
    min_battery_cells: minBatteryCells,
    max_battery_cells: maxBatteryCells,
    mount_pattern_mm: mountPatternMm,
    firmware: "Betaflight",
    has_osd: true,
    blackbox_storage_mb: 16,
    has_barometer: false,
    fc_weight_grams: 6.5,
  },
});

const motor = createMotor();
const batteryBelowRange = createBattery({ id: "battery-2s", cellCount: 2 });
const batteryCompatible = createBattery({ id: "battery-4s", cellCount: 4 });
const batteryAboveRange = createBattery({ id: "battery-7s", cellCount: 7 });
const batteries = [batteryBelowRange, batteryCompatible, batteryAboveRange];

const escAboveBatteryRange = createEsc({
  id: "5-8s",
  minBatteryCells: 5,
  maxBatteryCells: 8,
});
const escCompatible = createEsc({
  id: "3-6s",
  minBatteryCells: 3,
  maxBatteryCells: 6,
});
const escBelowBatteryRange = createEsc({
  id: "2-3s",
  minBatteryCells: 2,
  maxBatteryCells: 3,
});
const escs = [escAboveBatteryRange, escCompatible, escBelowBatteryRange];

const fcCompatible = createFlightController({ id: "compatible" });
const fcBatteryIncompatible = createFlightController({
  id: "battery-mismatch",
  minBatteryCells: 5,
  maxBatteryCells: 6,
});
const fcEscIncompatible = createFlightController({
  id: "mount-mismatch",
  mountPatternMm: "30.5x30.5",
});
const fcBothIncompatible = createFlightController({
  id: "both-mismatch",
  minBatteryCells: 5,
  maxBatteryCells: 6,
  mountPatternMm: "30.5x30.5",
});
const flightControllers = [
  fcBatteryIncompatible,
  fcCompatible,
  fcEscIncompatible,
  fcBothIncompatible,
];

function getBatteryOption(id: string) {
  const state = getBatteryStepState({
    selectedMotor: motor,
    batteries,
    selectedBatteryId: "",
  });

  return state.batteryOptions.find((option) => option.battery.id === id);
}

function getEscOption(id: string) {
  const state = getEscStepState({
    selectedBattery: batteryCompatible,
    escs,
    selectedEscId: "",
  });

  return state.escOptions.find((option) => option.esc.id === id);
}

function getFlightControllerOption(id: string) {
  const state = getFlightControllerStepState({
    selectedBattery: batteryCompatible,
    selectedEsc: escCompatible,
    flightControllers,
    selectedFlightControllerId: "",
  t: testFrenchCompatTranslator,
  });

  return state.flightControllerOptions.find(
    (option) => option.flightController.id === id,
  );
}

describe("builder disabled incompatible options", () => {
  it("conserve toutes les batteries après sélection d'un moteur", () => {
    const state = getBatteryStepState({
      selectedMotor: motor,
      batteries,
      selectedBatteryId: "",
    });

    expect(state.batteryOptions.map((option) => option.battery)).toEqual(
      batteries,
    );
  });

  it("active une batterie compatible", () => {
    const option = getBatteryOption(batteryCompatible.id);

    expect(option?.compatibility.compatible).toBe(true);
    expect(option?.isCompatible).toBe(true);
    expect(option?.isDisabled).toBe(false);
  });

  it("désactive une batterie incompatible", () => {
    const option = getBatteryOption(batteryBelowRange.id);

    expect(option?.compatibility.compatible).toBe(false);
    expect(option?.isCompatible).toBe(false);
    expect(option?.isDisabled).toBe(true);
  });

  it("ne considère jamais une batterie incompatible comme sélectionnée", () => {
    const state = getBatteryStepState({
      selectedMotor: motor,
      batteries,
      selectedBatteryId: batteryBelowRange.id,
    });

    expect(state.selectedBattery).toBeUndefined();
  });

  it("conserve tous les ESC après sélection d'une batterie", () => {
    const state = getEscStepState({
      selectedBattery: batteryCompatible,
      escs,
      selectedEscId: "",
    });

    expect(state.escOptions.map((option) => option.esc)).toEqual(escs);
  });

  it("active un ESC compatible", () => {
    const option = getEscOption(escCompatible.id);

    expect(option?.compatibility.compatible).toBe(true);
    expect(option?.isCompatible).toBe(true);
    expect(option?.isDisabled).toBe(false);
  });

  it("désactive un ESC incompatible", () => {
    const option = getEscOption(escAboveBatteryRange.id);

    expect(option?.compatibility.compatible).toBe(false);
    expect(option?.isCompatible).toBe(false);
    expect(option?.isDisabled).toBe(true);
  });

  it("ne considère jamais un ESC incompatible comme sélectionné", () => {
    const state = getEscStepState({
      selectedBattery: batteryCompatible,
      escs,
      selectedEscId: escAboveBatteryRange.id,
    });

    expect(state.selectedEsc).toBeUndefined();
  });

  it("conserve tous les contrôleurs de vol avec batterie et ESC", () => {
    const state = getFlightControllerStepState({
      selectedBattery: batteryCompatible,
      selectedEsc: escCompatible,
      flightControllers,
      selectedFlightControllerId: "",
    t: testFrenchCompatTranslator,
    });

    expect(
      state.flightControllerOptions.map(
        (option) => option.flightController,
      ),
    ).toEqual(flightControllers);
  });

  it("active un contrôleur de vol compatible avec les deux règles", () => {
    const option = getFlightControllerOption(fcCompatible.id);

    expect(option?.batteryCompatibility.compatible).toBe(true);
    expect(option?.escCompatibility.compatible).toBe(true);
    expect(option?.isCompatible).toBe(true);
    expect(option?.isDisabled).toBe(false);
  });

  it("désactive un contrôleur de vol incompatible avec la batterie", () => {
    const option = getFlightControllerOption(fcBatteryIncompatible.id);

    expect(option?.batteryCompatibility.compatible).toBe(false);
    expect(option?.escCompatibility.compatible).toBe(true);
    expect(option?.isDisabled).toBe(true);
  });

  it("désactive un contrôleur de vol incompatible avec l'ESC", () => {
    const option = getFlightControllerOption(fcEscIncompatible.id);

    expect(option?.batteryCompatibility.compatible).toBe(true);
    expect(option?.escCompatibility.compatible).toBe(false);
    expect(option?.isDisabled).toBe(true);
  });

  it("expose deux raisons pour un contrôleur de vol doublement incompatible", () => {
    const option = getFlightControllerOption(fcBothIncompatible.id);

    expect(option?.batteryCompatibility.compatible).toBe(false);
    expect(option?.escCompatibility.compatible).toBe(false);
    expect(option?.incompatibilityMessages).toHaveLength(2);
    expect(option?.isDisabled).toBe(true);
  });

  it("ne considère jamais un contrôleur de vol incompatible comme sélectionné", () => {
    const state = getFlightControllerStepState({
      selectedBattery: batteryCompatible,
      selectedEsc: escCompatible,
      flightControllers,
      selectedFlightControllerId: fcBothIncompatible.id,
    t: testFrenchCompatTranslator,
    });

    expect(state.selectedFlightController).toBeUndefined();
  });

  it("préserve l'ordre des catalogues et ne modifie pas les objets reçus", () => {
    const initialMotor = structuredClone(motor);
    const initialBattery = structuredClone(batteryCompatible);
    const initialEsc = structuredClone(escCompatible);
    const initialBatteries = structuredClone(batteries);
    const initialEscs = structuredClone(escs);
    const initialFlightControllers = structuredClone(flightControllers);

    const batteryState = getBatteryStepState({
      selectedMotor: motor,
      batteries,
      selectedBatteryId: batteryCompatible.id,
    });
    const escState = getEscStepState({
      selectedBattery: batteryCompatible,
      escs,
      selectedEscId: escCompatible.id,
    });
    const flightControllerState = getFlightControllerStepState({
      selectedBattery: batteryCompatible,
      selectedEsc: escCompatible,
      flightControllers,
      selectedFlightControllerId: fcCompatible.id,
    t: testFrenchCompatTranslator,
    });

    expect(batteryState.batteryOptions.map((option) => option.battery)).toEqual(
      batteries,
    );
    expect(escState.escOptions.map((option) => option.esc)).toEqual(escs);
    expect(
      flightControllerState.flightControllerOptions.map(
        (option) => option.flightController,
      ),
    ).toEqual(flightControllers);
    expect(motor).toEqual(initialMotor);
    expect(batteryCompatible).toEqual(initialBattery);
    expect(escCompatible).toEqual(initialEsc);
    expect(batteries).toEqual(initialBatteries);
    expect(escs).toEqual(initialEscs);
    expect(flightControllers).toEqual(initialFlightControllers);
  });
});
