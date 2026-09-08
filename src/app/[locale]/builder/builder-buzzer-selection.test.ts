import { describe, expect, it } from "vitest";
import type { CatalogBattery } from "@/features/catalog/battery-catalog";
import type { CatalogBuzzer } from "@/features/catalog/buzzer-catalog";
import { BATTERY_BUZZER_COMPATIBILITY_CODES } from "../../../features/compatibility/battery-buzzer-compatibility";
import {
  BUILDER_SELECTION_STEPS,
  getBuilderConfigurationCompleteness,
  updateSelectionAfterFrameChange,
  updateSelectionAfterMotorChange,
  updateSelectionAfterPropellerChange,
} from "./builder-battery-selection";
import {
  getBatteryBuzzerCompatibilityResult,
  getBuzzerStepState,
  getBuzzerSummaryValues,
  NO_COMPATIBLE_BUZZER_MESSAGE,
  SELECT_BATTERY_BEFORE_BUZZER_MESSAGE,
  updateSelectionAfterBuzzerChange,
} from "./builder-buzzer-selection";
import { updateSelectionAfterBatteryChange } from "./builder-esc-selection";
import { updateSelectionAfterEscChange } from "./builder-flight-controller-selection";
import { updateSelectionAfterFpvCameraChange } from "./builder-fpv-camera-selection";
import { updateSelectionAfterGpsModuleChange } from "./builder-gps-module-selection";
import { updateSelectionAfterFlightControllerChange } from "./builder-radio-receiver-selection";
import {
  updateSelectionAfterRadioReceiverChange,
  updateSelectionAfterVideoTransmitterChange,
} from "./builder-video-transmitter-selection";
import { updateSelectionAfterVideoAntennaChange } from "./builder-video-antenna-selection";
import { testFrenchCompatTranslator } from "../../../features/compatibility/test-compat-translator";

const createBattery = (cellCount: number): CatalogBattery => ({
  id: `battery-${cellCount}s`,
  brand: "ByFPV Demo",
  model: `ByFPV Demo Battery ${cellCount}S`,
  slug: `byfpv-demo-battery-${cellCount}s`,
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
    battery_weight_grams: 185,
  },
});

const createBuzzer = ({
  id,
  minBatteryCells,
  maxBatteryCells,
  lowVoltageAlarmSupported = true,
}: {
  id: string;
  minBatteryCells: number;
  maxBatteryCells: number;
  lowVoltageAlarmSupported?: boolean;
}): CatalogBuzzer => ({
  id,
  brand: "ByFPV Demo",
  model: `ByFPV Demo Buzzer ${id}`,
  slug: `byfpv-demo-buzzer-${id}`,
  description: "Donnée fictive de démonstration.",
  imageUrl: null,
  priceCents: null,
  specifications: {
    buzzer_type: "Autonomous lost model buzzer",
    power_source: "Main battery with backup cell",
    min_battery_cells: minBatteryCells,
    max_battery_cells: maxBatteryCells,
    control_interface: "Flight controller buzzer pad",
    self_powered: true,
    backup_battery_capacity_mah: 20,
    backup_runtime_minutes: 120,
    sound_level_db: 110,
    lost_model_alarm_supported: true,
    low_voltage_alarm_supported: lowVoltageAlarmSupported,
    mounting_style: "Adhesive pad",
    buzzer_weight_grams: 8.5,
  },
});

const battery = createBattery(4);
const lowCellBattery = createBattery(2);
const compatibleBuzzer = createBuzzer({
  id: "compatible",
  minBatteryCells: 3,
  maxBatteryCells: 6,
});
const minExactBuzzer = createBuzzer({
  id: "min-exact",
  minBatteryCells: 4,
  maxBatteryCells: 6,
});
const maxExactBuzzer = createBuzzer({
  id: "max-exact",
  minBatteryCells: 2,
  maxBatteryCells: 4,
});
const belowMinimumBuzzer = createBuzzer({
  id: "below-minimum",
  minBatteryCells: 5,
  maxBatteryCells: 8,
});
const aboveMaximumBuzzer = createBuzzer({
  id: "above-maximum",
  minBatteryCells: 1,
  maxBatteryCells: 3,
  lowVoltageAlarmSupported: false,
});
const buzzers = [
  belowMinimumBuzzer,
  compatibleBuzzer,
  minExactBuzzer,
  maxExactBuzzer,
  aboveMaximumBuzzer,
];

const completeSelection = {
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
};

function getState(selectedBuzzerId = "") {
  return getBuzzerStepState({
    selectedBattery: battery,
    buzzers,
    selectedBuzzerId,
    t: testFrenchCompatTranslator,
  });
}

function getOption(id: string) {
  return getState().buzzerOptions.find((option) => option.buzzer.id === id);
}

describe("builder buzzer integration", () => {
  it("place l'étape Buzzer après GPS et avant Caméra FPV", () => {
    expect(BUILDER_SELECTION_STEPS.indexOf("Buzzer")).toBe(
      BUILDER_SELECTION_STEPS.indexOf("Module GPS") + 1,
    );
    expect(BUILDER_SELECTION_STEPS.indexOf("Caméra FPV")).toBe(
      BUILDER_SELECTION_STEPS.indexOf("Buzzer") + 1,
    );
  });

  it("désactive l'étape sans batterie et ne produit aucune option", () => {
    const state = getBuzzerStepState({
      selectedBattery: undefined,
      buzzers,
      selectedBuzzerId: compatibleBuzzer.id,
    t: testFrenchCompatTranslator,
    });

    expect(state.isDisabled).toBe(true);
    expect(state.buzzerOptions).toEqual([]);
    expect(state.compatibleBuzzers).toEqual([]);
    expect(state.selectedBuzzer).toBeUndefined();
  });

  it("affiche le message de dépendance exact", () => {
    const state = getBuzzerStepState({
      selectedBattery: undefined,
      buzzers,
      selectedBuzzerId: "",
    t: testFrenchCompatTranslator,
    });

    expect(state.message).toBe(SELECT_BATTERY_BEFORE_BUZZER_MESSAGE);
  });

  it("conserve tous les buzzers lorsque la batterie existe", () => {
    expect(getState().buzzerOptions.map((option) => option.buzzer)).toEqual(
      buzzers,
    );
  });

  it("conserve l'ordre du catalogue buzzer", () => {
    expect(getState().buzzerOptions.map((option) => option.buzzer.id)).toEqual([
      belowMinimumBuzzer.id,
      compatibleBuzzer.id,
      minExactBuzzer.id,
      maxExactBuzzer.id,
      aboveMaximumBuzzer.id,
    ]);
  });

  it("expose une option compatible au milieu de la plage", () => {
    expect(getOption(compatibleBuzzer.id)?.compatibility.compatible).toBe(true);
  });

  it("expose une option compatible à la limite minimale exacte", () => {
    expect(getOption(minExactBuzzer.id)?.compatibility.compatible).toBe(true);
  });

  it("expose une option compatible à la limite maximale exacte", () => {
    expect(getOption(maxExactBuzzer.id)?.compatibility.compatible).toBe(true);
  });

  it("expose une option incompatible sous le minimum", () => {
    const state = getBuzzerStepState({
      selectedBattery: lowCellBattery,
      buzzers: [compatibleBuzzer],
      selectedBuzzerId: "",
    t: testFrenchCompatTranslator,
    });

    const compatibility = state.buzzerOptions[0]?.compatibility;
    if (
      !compatibility ||
      compatibility.code === BATTERY_BUZZER_COMPATIBILITY_CODES.missingData
    ) {
      throw new Error("Unexpected missing-data verdict.");
    }
    expect(compatibility.compatible).toBe(false);
    expect(compatibility.meetsMinimumCellCount).toBe(false);
  });

  it("expose une option incompatible au-dessus du maximum", () => {
    const option = getOption(aboveMaximumBuzzer.id);
    const compatibility = option?.compatibility;
    if (
      !compatibility ||
      compatibility.code === BATTERY_BUZZER_COMPATIBILITY_CODES.missingData
    ) {
      throw new Error("Unexpected missing-data verdict.");
    }

    expect(compatibility.compatible).toBe(false);
    expect(compatibility.doesNotExceedMaximumCellCount).toBe(false);
  });

  it("active une option compatible", () => {
    expect(getOption(compatibleBuzzer.id)?.isDisabled).toBe(false);
  });

  it("désactive une option incompatible et expose les raisons de la règle", () => {
    const option = getOption(belowMinimumBuzzer.id);

    expect(option?.isDisabled).toBe(true);
    expect(option?.compatibility.incompatibilityMessages).toHaveLength(1);
    expect(option?.incompatibilityMessages).toHaveLength(1);
  });

  it("affiche l'état sans buzzer compatible sans masquer les options", () => {
    const state = getBuzzerStepState({
      selectedBattery: battery,
      buzzers: [belowMinimumBuzzer, aboveMaximumBuzzer],
      selectedBuzzerId: "",
    t: testFrenchCompatTranslator,
    });

    expect(state.message).toBe(NO_COMPATIBLE_BUZZER_MESSAGE);
    expect(state.buzzerOptions.map((option) => option.buzzer)).toEqual([
      belowMinimumBuzzer,
      aboveMaximumBuzzer,
    ]);
  });

  it("permet de sélectionner un buzzer compatible", () => {
    expect(getState(compatibleBuzzer.id).selectedBuzzer).toBe(
      compatibleBuzzer,
    );
  });

  it("ignore un ID buzzer incompatible", () => {
    expect(getState(belowMinimumBuzzer.id).selectedBuzzer).toBeUndefined();
  });

  it("ignore un ID buzzer absent", () => {
    expect(getState("missing-buzzer").selectedBuzzer).toBeUndefined();
  });

  it("expose tous les formats buzzer attendus pour le récapitulatif", () => {
    expect(getBuzzerSummaryValues(compatibleBuzzer)).toEqual({
      model: "ByFPV Demo Buzzer compatible",
      type: "Autonomous lost model buzzer",
      powerSource: "Main battery with backup cell",
      batteryRange: "3–6S",
      controlInterface: "Flight controller buzzer pad",
      selfPowered: "Oui",
      backupCapacity: "20 mAh",
      backupRuntime: "120 min",
      soundLevel: "110 dB",
      lostModelAlarm: "Oui",
      lowVoltageAlarm: "Oui",
      mountingStyle: "Adhesive pad",
      weight: "8.5 g",
    });
  });

  it("réinitialise le buzzer quand la batterie change", () => {
    const nextSelection = updateSelectionAfterBatteryChange(
      completeSelection,
      "battery-6s",
    );

    expect(nextSelection.batteryId).toBe("battery-6s");
    expect(nextSelection.buzzerId).toBe("");
  });

  it("réinitialise le buzzer quand frame, hélice ou moteur réinitialisent la batterie", () => {
    const afterFrameChange = updateSelectionAfterFrameChange(
      completeSelection,
      "frame-2",
    );
    const afterPropellerChange = updateSelectionAfterPropellerChange(
      completeSelection,
      "propeller-2",
    );
    const afterMotorChange = updateSelectionAfterMotorChange(
      completeSelection,
      "motor-2",
    );

    expect(afterFrameChange.batteryId).toBe("");
    expect(afterFrameChange.buzzerId).toBe("");
    expect(afterPropellerChange.batteryId).toBe("");
    expect(afterPropellerChange.buzzerId).toBe("");
    expect(afterMotorChange.batteryId).toBe("");
    expect(afterMotorChange.buzzerId).toBe("");
  });

  it("conserve le buzzer quand ESC, FC ou récepteur changent", () => {
    expect(updateSelectionAfterEscChange(completeSelection, "esc-2").buzzerId).toBe(
      "buzzer-1",
    );
    expect(
      updateSelectionAfterFlightControllerChange(completeSelection, "fc-2")
        .buzzerId,
    ).toBe("buzzer-1");
    expect(
      updateSelectionAfterRadioReceiverChange(completeSelection, "rx-2")
        .buzzerId,
    ).toBe("buzzer-1");
  });

  it("conserve le buzzer quand le VTX change et réinitialise GPS, caméra et antenne", () => {
    const nextSelection = updateSelectionAfterVideoTransmitterChange(
      completeSelection,
      "vtx-2",
    );

    expect(nextSelection.buzzerId).toBe("buzzer-1");
    expect(nextSelection.gpsModuleId).toBe("");
    expect(nextSelection.fpvCameraId).toBe("");
    expect(nextSelection.videoAntennaId).toBe("");
  });

  it("conserve le buzzer et les composants indépendants quand GPS, caméra ou antenne changent", () => {
    const afterGpsChange = updateSelectionAfterGpsModuleChange(
      completeSelection,
      "gps-2",
    );
    const afterCameraChange = updateSelectionAfterFpvCameraChange(
      completeSelection,
      "camera-2",
    );
    const afterAntennaChange = updateSelectionAfterVideoAntennaChange(
      completeSelection,
      "antenna-2",
    );

    expect(afterGpsChange.buzzerId).toBe("buzzer-1");
    expect(afterGpsChange.fpvCameraId).toBe("camera-1");
    expect(afterGpsChange.videoAntennaId).toBe("antenna-1");
    expect(afterCameraChange.buzzerId).toBe("buzzer-1");
    expect(afterCameraChange.gpsModuleId).toBe("gps-1");
    expect(afterCameraChange.videoAntennaId).toBe("antenna-1");
    expect(afterAntennaChange.buzzerId).toBe("buzzer-1");
    expect(afterAntennaChange.gpsModuleId).toBe("gps-1");
    expect(afterAntennaChange.fpvCameraId).toBe("camera-1");
  });

  it("changer le buzzer conserve GPS, caméra et antenne ; le buzzer est optionnel et n'affecte jamais la complétude", () => {
    const nextSelection = updateSelectionAfterBuzzerChange(
      completeSelection,
      "buzzer-2",
    );
    const selectedComponentsBeforeBuzzer = {
      fcEscStackId: "",
      selectedFrame: { id: "frame-1" },
      selectedPropeller: { id: "propeller-1" },
      selectedMotor: { id: "motor-1" },
      selectedBattery: battery,
      selectedEsc: { id: "esc-1" },
      selectedFlightController: { id: "fc-1" },
      selectedRadioReceiver: { id: "rx-1" },
      selectedVideoTransmitter: { id: "vtx-1" },
      selectedGpsModule: { id: "gps-1" },
      selectedFpvCamera: { id: "camera-1" },
      selectedVideoAntenna: { id: "antenna-1" },
    };
    const configurationWithoutBuzzer = getBuilderConfigurationCompleteness({
      ...selectedComponentsBeforeBuzzer,
      selectedBuzzer: undefined,
    });
    const completeConfiguration = getBuilderConfigurationCompleteness({
      ...selectedComponentsBeforeBuzzer,
      selectedBuzzer: compatibleBuzzer,
    });

    expect(nextSelection.buzzerId).toBe("buzzer-2");
    expect(nextSelection.gpsModuleId).toBe("gps-1");
    expect(nextSelection.fpvCameraId).toBe("camera-1");
    expect(nextSelection.videoAntennaId).toBe("antenna-1");
    expect(configurationWithoutBuzzer.isComplete).toBe(true);
    expect(configurationWithoutBuzzer.missingCompatibleComponents).toEqual([]);
    expect(completeConfiguration.isComplete).toBe(true);
    expect(completeConfiguration.missingCompatibleComponents).not.toContain(
      "un buzzer compatible",
    );
  });

  it("expose la relation Batterie - Buzzer structurée sans muter les catalogues", () => {
    const initialBattery = structuredClone(battery);
    const initialBuzzers = structuredClone(buzzers);
    const relation = getBatteryBuzzerCompatibilityResult({
      selectedBattery: battery,
      selectedBuzzer: compatibleBuzzer,
    });
    const state = getState(compatibleBuzzer.id);

    expect(relation?.name).toBe("Batterie - Buzzer");
    expect(relation?.result.batteryCellCount).toBe(4);
    expect(relation?.result.buzzerMinBatteryCells).toBe(3);
    expect(relation?.result.buzzerMaxBatteryCells).toBe(6);
    if (
      !relation ||
      relation.result.code === BATTERY_BUZZER_COMPATIBILITY_CODES.missingData
    ) {
      throw new Error("Unexpected missing-data verdict.");
    }
    expect(relation.result.meetsMinimumCellCount).toBe(true);
    expect(relation.result.doesNotExceedMaximumCellCount).toBe(true);
    expect(relation.result.isWithinSupportedCellRange).toBe(true);
    expect(state.buzzerOptions.map((option) => option.buzzer)).toEqual(
      buzzers,
    );
    expect(battery).toEqual(initialBattery);
    expect(buzzers).toEqual(initialBuzzers);
  });
});
