import { describe, expect, it } from "vitest";
import type { CatalogBattery } from "@/features/catalog/battery-catalog";
import type { CatalogBuzzer } from "@/features/catalog/buzzer-catalog";
import {
  BUILDER_SELECTION_STEPS,
  getBuilderConfigurationCompleteness,
  updateSelectionAfterFrameChange,
  updateSelectionAfterMotorChange,
  updateSelectionAfterPropellerChange,
} from "./builder-battery-selection";
import {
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
  minBatteryCells: number | null;
  maxBatteryCells: number | null;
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
// Reflète la réalité du catalogue (voir l'audit du 2026-09-18) : les
// buzzers réels n'ont jamais de plage de cellules renseignée (alimentés
// par le rail 5V du FC), les valeurs numériques ci-dessous ne servent
// qu'à vérifier qu'elles restent purement informatives et n'influencent
// plus jamais le badge de compatibilité.
const compatibleRangeBuzzer = createBuzzer({
  id: "compatible-range",
  minBatteryCells: 3,
  maxBatteryCells: 6,
});
const outOfRangeBuzzer = createBuzzer({
  id: "out-of-range",
  minBatteryCells: 5,
  maxBatteryCells: 8,
});
const noDataBuzzer = createBuzzer({
  id: "no-data",
  minBatteryCells: null,
  maxBatteryCells: null,
});
const buzzers = [outOfRangeBuzzer, compatibleRangeBuzzer, noDataBuzzer];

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
      selectedBuzzerId: compatibleRangeBuzzer.id,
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
      outOfRangeBuzzer.id,
      compatibleRangeBuzzer.id,
      noDataBuzzer.id,
    ]);
  });

  // Plus aucune vérification de compatibilité batterie↔buzzer (voir
  // l'audit du 2026-09-18) : tous les buzzers sont "compatible" par
  // défaut, quelle que soit leur plage de cellules déclarée (dans la
  // plage, hors plage, ou absente) — la plage reste uniquement affichée
  // comme donnée informative (voir getBuzzerSummaryValues plus bas).
  it("expose tous les buzzers comme compatibles, y compris ceux hors plage ou sans donnée", () => {
    for (const buzzer of buzzers) {
      const option = getOption(buzzer.id);

      expect(option?.compatibilityStatus).toBe("compatible");
      expect(option?.isCompatible).toBe(true);
      expect(option?.isDisabled).toBe(false);
      expect(option?.incompatibilityMessages).toEqual([]);
    }
  });

  it("expose tous les buzzers comme compatibles même avec une batterie dont le nombre de cellules est hors de toutes les plages déclarées", () => {
    const state = getBuzzerStepState({
      selectedBattery: lowCellBattery,
      buzzers: [outOfRangeBuzzer],
      selectedBuzzerId: "",
    });

    expect(state.buzzerOptions[0]?.compatibilityStatus).toBe("compatible");
    expect(state.buzzerOptions[0]?.isCompatible).toBe(true);
  });

  it("n'affiche jamais le message 'aucun buzzer compatible' tant que le catalogue en contient", () => {
    const state = getBuzzerStepState({
      selectedBattery: battery,
      buzzers: [outOfRangeBuzzer],
      selectedBuzzerId: "",
    });

    expect(state.message).not.toBe(NO_COMPATIBLE_BUZZER_MESSAGE);
    expect(state.compatibleBuzzers).toEqual([outOfRangeBuzzer]);
  });

  it("permet de sélectionner n'importe quel buzzer, y compris un dont la plage de cellules déclarée ne correspond pas à la batterie", () => {
    expect(getState(outOfRangeBuzzer.id).selectedBuzzer).toBe(
      outOfRangeBuzzer,
    );
  });

  it("ignore un ID buzzer absent", () => {
    expect(getState("missing-buzzer").selectedBuzzer).toBeUndefined();
  });

  it("expose tous les formats buzzer attendus pour le récapitulatif, y compris la plage de cellules restée purement informative", () => {
    expect(getBuzzerSummaryValues(compatibleRangeBuzzer)).toEqual({
      model: "ByFPV Demo Buzzer compatible-range",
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
      selectedBuzzer: compatibleRangeBuzzer,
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

  it("ne modifie pas les catalogues", () => {
    const initialBattery = structuredClone(battery);
    const initialBuzzers = structuredClone(buzzers);

    getState(compatibleRangeBuzzer.id);

    expect(battery).toEqual(initialBattery);
    expect(buzzers).toEqual(initialBuzzers);
  });
});
