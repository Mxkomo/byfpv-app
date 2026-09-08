import { describe, expect, it } from "vitest";
import type { CatalogBattery } from "@/features/catalog/battery-catalog";
import type { CatalogMotor } from "@/features/catalog/motor-catalog";
import {
  BUILDER_SELECTION_STEPS,
  NO_COMPATIBLE_BATTERY_MESSAGE,
  SELECT_MOTOR_BEFORE_BATTERY_MESSAGE,
  getBatteryStepState,
  getBatterySummaryValues,
  updateSelectionAfterFrameChange,
  updateSelectionAfterMotorChange,
} from "./builder-battery-selection";

const createMotor = (
  overrides: Partial<CatalogMotor["specifications"]> = {},
): CatalogMotor => ({
  id: "motor-1",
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

const belowRangeBattery = createBattery({ id: "battery-2s", cellCount: 2 });
const inRangeBattery = createBattery({ id: "battery-4s", cellCount: 4 });
const aboveRangeBattery = createBattery({ id: "battery-7s", cellCount: 7 });

describe("builder battery integration", () => {
  it("transmet les batteries à l'état de l'étape Batterie", () => {
    const state = getBatteryStepState({
      selectedMotor: createMotor(),
      batteries: [inRangeBattery],
      selectedBatteryId: "",
    });

    expect(state.batteryOptions.map((option) => option.battery)).toEqual([
      inRangeBattery,
    ]);
  });

  it("place l'étape Batterie après le moteur", () => {
    expect(BUILDER_SELECTION_STEPS).toEqual([
      "Frame",
      "Hélice",
      "Moteur",
      "Batterie",
      "ESC",
      "Contrôleur de vol",
      "Récepteur radio",
      "Émetteur vidéo",
      "Module GPS",
      "Buzzer",
      "Caméra FPV",
      "Antenne vidéo",
    ]);
    expect(BUILDER_SELECTION_STEPS.indexOf("Batterie")).toBe(
      BUILDER_SELECTION_STEPS.indexOf("Moteur") + 1,
    );
  });

  it("ne permet pas de choisir une batterie sans moteur", () => {
    const state = getBatteryStepState({
      selectedMotor: undefined,
      batteries: [inRangeBattery],
      selectedBatteryId: inRangeBattery.id,
    });

    expect(state.isDisabled).toBe(true);
    expect(state.batteryOptions).toEqual([]);
    expect(state.compatibleBatteries).toEqual([]);
    expect(state.selectedBattery).toBeUndefined();
  });

  it("demande de sélectionner d'abord un moteur", () => {
    const state = getBatteryStepState({
      selectedMotor: undefined,
      batteries: [inRangeBattery],
      selectedBatteryId: "",
    });

    expect(state.message).toBe(SELECT_MOTOR_BEFORE_BATTERY_MESSAGE);
  });

  it("conserve toutes les batteries et identifie les compatibles avec le moteur", () => {
    const state = getBatteryStepState({
      selectedMotor: createMotor(),
      batteries: [belowRangeBattery, inRangeBattery, aboveRangeBattery],
      selectedBatteryId: "",
    });

    expect(state.batteryOptions.map((option) => option.battery)).toEqual([
      belowRangeBattery,
      inRangeBattery,
      aboveRangeBattery,
    ]);
    expect(state.compatibleBatteries).toEqual([inRangeBattery]);
  });

  it("désactive une batterie sous la plage du moteur", () => {
    const state = getBatteryStepState({
      selectedMotor: createMotor(),
      batteries: [belowRangeBattery, inRangeBattery],
      selectedBatteryId: "",
    });

    const option = state.batteryOptions.find(
      ({ battery }) => battery.id === belowRangeBattery.id,
    );

    expect(option?.compatibility.compatible).toBe(false);
    expect(option?.isDisabled).toBe(true);
  });

  it("active une batterie dans la plage du moteur", () => {
    const state = getBatteryStepState({
      selectedMotor: createMotor(),
      batteries: [inRangeBattery],
      selectedBatteryId: "",
    });

    expect(state.batteryOptions[0]?.battery).toBe(inRangeBattery);
    expect(state.batteryOptions[0]?.isCompatible).toBe(true);
    expect(state.batteryOptions[0]?.isDisabled).toBe(false);
  });

  it("désactive une batterie au-dessus de la plage du moteur", () => {
    const state = getBatteryStepState({
      selectedMotor: createMotor(),
      batteries: [inRangeBattery, aboveRangeBattery],
      selectedBatteryId: "",
    });

    const option = state.batteryOptions.find(
      ({ battery }) => battery.id === aboveRangeBattery.id,
    );

    expect(option?.compatibility.compatible).toBe(false);
    expect(option?.isDisabled).toBe(true);
  });

  it("permet de sélectionner une batterie compatible", () => {
    const state = getBatteryStepState({
      selectedMotor: createMotor(),
      batteries: [inRangeBattery],
      selectedBatteryId: inRangeBattery.id,
    });

    expect(state.selectedBattery).toBe(inRangeBattery);
  });

  it("expose la batterie sélectionnée pour le récapitulatif", () => {
    expect(getBatterySummaryValues(inRangeBattery)).toEqual({
      model: "ByFPV Demo Battery 4S 1300mAh",
      cellCount: "4S",
      capacity: "1300 mAh",
      connector: "XT60",
    });
  });

  it("réinitialise la batterie quand le moteur change", () => {
    const nextSelection = updateSelectionAfterMotorChange(
      {
        frameId: "frame-1",
        propellerId: "propeller-1",
        motorId: "motor-1",
        batteryId: "battery-4s",
    fcEscStackId: "",
        escId: "esc-1",
        flightControllerId: "fc-1",
        radioReceiverId: "rx-1",
        videoTransmitterId: "vtx-1",
        gpsModuleId: "gps-1",
        buzzerId: "buzzer-1",
        fpvCameraId: "camera-1",
        videoAntennaId: "antenna-1",
        digitalVtxSystemId: "",
      },
      "motor-2",
    );

    expect(nextSelection.motorId).toBe("motor-2");
    expect(nextSelection.batteryId).toBe("");
    expect(nextSelection.buzzerId).toBe("");
    expect(nextSelection.escId).toBe("");
    expect(nextSelection.flightControllerId).toBe("");
    expect(nextSelection.radioReceiverId).toBe("");
    expect(nextSelection.videoTransmitterId).toBe("");
    expect(nextSelection.gpsModuleId).toBe("");
    expect(nextSelection.fpvCameraId).toBe("");
    expect(nextSelection.videoAntennaId).toBe("");
  });

  it("réinitialise aussi la batterie quand une sélection amont réinitialise le moteur", () => {
    const nextSelection = updateSelectionAfterFrameChange(
      {
        frameId: "frame-1",
        propellerId: "propeller-1",
        motorId: "motor-1",
        batteryId: "battery-4s",
    fcEscStackId: "",
        escId: "esc-1",
        flightControllerId: "fc-1",
        radioReceiverId: "rx-1",
        videoTransmitterId: "vtx-1",
        gpsModuleId: "gps-1",
        buzzerId: "buzzer-1",
        fpvCameraId: "camera-1",
        videoAntennaId: "antenna-1",
        digitalVtxSystemId: "",
      },
      "frame-2",
    );

    expect(nextSelection.frameId).toBe("frame-2");
    expect(nextSelection.motorId).toBe("");
    expect(nextSelection.batteryId).toBe("");
    expect(nextSelection.buzzerId).toBe("");
    expect(nextSelection.escId).toBe("");
    expect(nextSelection.flightControllerId).toBe("");
    expect(nextSelection.radioReceiverId).toBe("");
    expect(nextSelection.videoTransmitterId).toBe("");
    expect(nextSelection.gpsModuleId).toBe("");
    expect(nextSelection.fpvCameraId).toBe("");
    expect(nextSelection.videoAntennaId).toBe("");
  });

  it("affiche un état vide lorsqu'aucune batterie n'est compatible", () => {
    const state = getBatteryStepState({
      selectedMotor: createMotor({ min_battery_cells: 5, max_battery_cells: 6 }),
      batteries: [belowRangeBattery, inRangeBattery],
      selectedBatteryId: "",
    });

    expect(state.batteryOptions.map((option) => option.battery)).toEqual([
      belowRangeBattery,
      inRangeBattery,
    ]);
    expect(state.compatibleBatteries).toEqual([]);
    expect(state.message).toBe(NO_COMPATIBLE_BATTERY_MESSAGE);
  });

  it("ne modifie pas les objets moteur et batterie", () => {
    const motor = createMotor();
    const batteries = [belowRangeBattery, inRangeBattery, aboveRangeBattery];
    const initialMotor = structuredClone(motor);
    const initialBatteries = structuredClone(batteries);

    getBatteryStepState({
      selectedMotor: motor,
      batteries,
      selectedBatteryId: inRangeBattery.id,
    });

    expect(motor).toEqual(initialMotor);
    expect(batteries).toEqual(initialBatteries);
  });
});
