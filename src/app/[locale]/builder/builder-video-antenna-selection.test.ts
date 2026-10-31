import { describe, expect, it } from "vitest";
import type { CatalogFpvCamera } from "@/features/catalog/fpv-camera-catalog";
import type { CatalogVideoAntenna } from "@/features/catalog/video-antenna-catalog";
import type { CatalogVideoTransmitter } from "@/features/catalog/video-transmitter-catalog";
import {
  BUILDER_SELECTION_STEPS,
  getBuilderConfigurationCompleteness,
  updateSelectionAfterFrameChange,
} from "./builder-battery-selection";
import { updateSelectionAfterFpvCameraChange } from "./builder-fpv-camera-selection";
import {
  updateSelectionAfterVideoTransmitterChange,
} from "./builder-video-transmitter-selection";
import {
  NO_COMPATIBLE_VIDEO_ANTENNA_MESSAGE,
  SELECT_VIDEO_TRANSMITTER_BEFORE_VIDEO_ANTENNA_MESSAGE,
  getVideoAntennaStepState,
  getVideoAntennaSummaryValues,
} from "./builder-video-antenna-selection";
import { testFrenchCompatTranslator } from "../../../features/compatibility/test-compat-translator";

const videoTransmitter: CatalogVideoTransmitter = {
  id: "vtx-5-8-ufl",
  brand: "ByFPV Demo",
  model: "ByFPV Demo VTX Micro Analog 600",
  slug: "byfpv-demo-vtx-micro-analog-600",
  description: "Donnée fictive de démonstration.",
  imageUrl: null,
  priceCents: null,
  specifications: {
    transmitter_type: "Standalone VTX",
    video_system: "Analog",
    frequency_band: "5.8 GHz",
    channel_count: 8,
    min_battery_cells: 2,
    max_battery_cells: 6,
    power_source: "direct-battery" as const,
    max_output_power_mw: 600,
    fc_connection: "UART",
    uart_count_required: 1,
    antenna_connector: "U.FL",
    pit_mode_supported: true,
    microphone_supported: true,
    vtx_weight_grams: 7.5,
  },
};

const fpvCamera: CatalogFpvCamera = {
  id: "camera-analog",
  brand: "ByFPV Demo",
  model: "ByFPV Demo Camera Nano Analog 1200",
  slug: "byfpv-demo-camera-nano-analog-1200",
  description: "Donnée fictive de démonstration.",
  imageUrl: null,
  priceCents: null,
  specifications: {
    camera_type: "FPV camera",
    video_system: "Analog",
    sensor_type: "CMOS",
    aspect_ratio: "4:3",
    video_resolution: "1200 TVL",
    frame_rate_fps: 60,
    field_of_view_degrees: 160,
    min_input_voltage_volts: 5,
    max_input_voltage_volts: 36,
    camera_format: "Nano",
    camera_width_mm: 14,
    low_light_supported: true,
    camera_weight_grams: 3.5,
  },
};

const createVideoAntenna = ({
  id,
  frequencyBand,
  connectorType,
}: {
  id: string;
  frequencyBand: string;
  connectorType: string;
}): CatalogVideoAntenna => ({
  id,
  brand: "ByFPV Demo",
  model: `ByFPV Demo Antenna ${id}`,
  slug: `byfpv-demo-antenna-${id}`,
  description: "Donnée fictive de démonstration.",
  imageUrl: null,
  priceCents: null,
  specifications: {
    antenna_type: "Omnidirectional",
    frequency_band: frequencyBand,
    polarization: "RHCP",
    connector_type: connectorType,
    gain_dbi: 2.5,
    impedance_ohms: 50,
    vswr: 1.3,
    max_input_power_watts: 5,
    cable_length_mm: 80,
    antenna_length_mm: 55,
    mounting_style: "Flexible whip",
    weather_resistant: true,
    antenna_weight_grams: 3.2,
  },
});

const frequencyMismatchAntenna = createVideoAntenna({
  id: "frequency-mismatch",
  frequencyBand: "1.3 GHz",
  connectorType: "U.FL",
});
const compatibleAntenna = createVideoAntenna({
  id: "compatible",
  frequencyBand: "5.8 GHz",
  connectorType: "U.FL",
});
const connectorMismatchAntenna = createVideoAntenna({
  id: "connector-mismatch",
  frequencyBand: "5.8 GHz",
  connectorType: "TNC",
});
const adapterAntenna = createVideoAntenna({
  id: "adapter",
  frequencyBand: "5.8 GHz",
  connectorType: "SMA",
});
const doubleMismatchAntenna = createVideoAntenna({
  id: "double-mismatch",
  frequencyBand: "1.3 GHz",
  connectorType: "MMCX",
});
const videoAntennas = [
  frequencyMismatchAntenna,
  compatibleAntenna,
  connectorMismatchAntenna,
  doubleMismatchAntenna,
];

function getState(selectedVideoAntennaId = "") {
  return getVideoAntennaStepState({
    selectedVideoTransmitter: videoTransmitter,
    videoAntennas,
    selectedVideoAntennaId,
    t: testFrenchCompatTranslator,
  });
}

function getOption(id: string) {
  return getState().videoAntennaOptions.find(
    (option) => option.videoAntenna.id === id,
  );
}

describe("builder video antenna integration", () => {
  it("place l'étape Antenne vidéo après Caméra FPV", () => {
    expect(BUILDER_SELECTION_STEPS.indexOf("Antenne vidéo")).toBe(
      BUILDER_SELECTION_STEPS.indexOf("Caméra FPV") + 1,
    );
  });

  it("ne permet pas de choisir une antenne sans VTX", () => {
    const state = getVideoAntennaStepState({
      selectedVideoTransmitter: undefined,
      videoAntennas,
      selectedVideoAntennaId: compatibleAntenna.id,
    t: testFrenchCompatTranslator,
    });

    expect(state.isDisabled).toBe(true);
    expect(state.videoAntennaOptions).toEqual([]);
    expect(state.compatibleVideoAntennas).toEqual([]);
    expect(state.selectedVideoAntenna).toBeUndefined();
  });

  it("affiche le message exact sans VTX", () => {
    const state = getVideoAntennaStepState({
      selectedVideoTransmitter: undefined,
      videoAntennas,
      selectedVideoAntennaId: "",
    t: testFrenchCompatTranslator,
    });

    expect(state.message).toBe(
      SELECT_VIDEO_TRANSMITTER_BEFORE_VIDEO_ANTENNA_MESSAGE,
    );
  });

  it("conserve toutes les antennes avec un VTX", () => {
    expect(getState().videoAntennaOptions.map((option) => option.videoAntenna)).toEqual(
      videoAntennas,
    );
  });

  it("conserve l'ordre du catalogue", () => {
    expect(getState().videoAntennaOptions.map((option) => option.videoAntenna.id)).toEqual([
      frequencyMismatchAntenna.id,
      compatibleAntenna.id,
      connectorMismatchAntenna.id,
      doubleMismatchAntenna.id,
    ]);
  });

  it("active une option avec même bande et même connecteur", () => {
    const option = getOption(compatibleAntenna.id);

    expect(option?.compatibility.compatible).toBe(true);
    expect(option?.compatibility.frequencyBandMatches).toBe(true);
    expect(option?.compatibility.connectorMatches).toBe(true);
  });

  it("désactive une option avec bande différente uniquement", () => {
    const option = getOption(frequencyMismatchAntenna.id);

    expect(option?.compatibility.compatible).toBe(false);
    expect(option?.compatibility.frequencyBandMatches).toBe(false);
    expect(option?.compatibility.connectorMatches).toBe(true);
  });

  it("désactive une option avec connecteur différent uniquement", () => {
    const option = getOption(connectorMismatchAntenna.id);

    expect(option?.compatibility.compatible).toBe(false);
    expect(option?.compatibility.frequencyBandMatches).toBe(true);
    expect(option?.compatibility.connectorMatches).toBe(false);
  });

  it("désactive une option avec bande et connecteur différents", () => {
    const option = getOption(doubleMismatchAntenna.id);

    expect(option?.compatibility.compatible).toBe(false);
    expect(option?.compatibility.frequencyBandMatches).toBe(false);
    expect(option?.compatibility.connectorMatches).toBe(false);
  });

  it("garde sélectionnable, avec un avertissement, une antenne reliable par adaptateur", () => {
    const state = getVideoAntennaStepState({
      selectedVideoTransmitter: videoTransmitter,
      videoAntennas: [adapterAntenna],
      selectedVideoAntennaId: adapterAntenna.id,
      t: testFrenchCompatTranslator,
    });
    const [option] = state.videoAntennaOptions;

    expect(option.compatibilityStatus).toBe("warning");
    expect(option.isDisabled).toBe(false);
    expect(option.incompatibilityMessages).toEqual([
      "Compatible avec adaptateur : le VTX fournit le connecteur U.FL et l’antenne vidéo attend SMA. Il faut un adaptateur U.FL vers SMA.",
    ]);
    expect(state.message).toBeNull();
    expect(state.selectedVideoAntenna).toBe(adapterAntenna);
  });

  it("active une option compatible", () => {
    expect(getOption(compatibleAntenna.id)?.isDisabled).toBe(false);
  });

  it("désactive une option incompatible", () => {
    expect(getOption(frequencyMismatchAntenna.id)?.isDisabled).toBe(true);
  });

  it("expose la raison structurée d'une incompatibilité de bande", () => {
    const option = getOption(frequencyMismatchAntenna.id);

    expect(option?.compatibility.incompatibilityMessages).toHaveLength(1);
    expect(option?.incompatibilityMessages).toHaveLength(1);
    expect(option?.incompatibilityMessages[0]).toContain("bande de fréquence");
  });

  it("expose la raison structurée d'une incompatibilité de connecteur", () => {
    const option = getOption(connectorMismatchAntenna.id);

    expect(option?.compatibility.incompatibilityMessages).toHaveLength(1);
    expect(option?.incompatibilityMessages).toHaveLength(1);
    expect(option?.incompatibilityMessages[0]).toContain("connecteur");
  });

  it("expose deux raisons dans l'ordre attendu pour une double incompatibilité", () => {
    const option = getOption(doubleMismatchAntenna.id);

    expect(option?.compatibility.incompatibilityMessages).toHaveLength(2);
    expect(option?.incompatibilityMessages).toHaveLength(2);
    expect(option?.incompatibilityMessages[0]).toContain("bande de fréquence");
    expect(option?.incompatibilityMessages[1]).toContain("connecteur");
  });

  it("affiche l'état vide sans masquer les antennes", () => {
    const state = getVideoAntennaStepState({
      selectedVideoTransmitter: videoTransmitter,
      videoAntennas: [frequencyMismatchAntenna, connectorMismatchAntenna],
      selectedVideoAntennaId: "",
    t: testFrenchCompatTranslator,
    });

    expect(state.message).toBe(NO_COMPATIBLE_VIDEO_ANTENNA_MESSAGE);
    expect(state.videoAntennaOptions.map((option) => option.videoAntenna)).toEqual([
      frequencyMismatchAntenna,
      connectorMismatchAntenna,
    ]);
  });

  it("permet de sélectionner une antenne compatible", () => {
    expect(getState(compatibleAntenna.id).selectedVideoAntenna).toBe(
      compatibleAntenna,
    );
  });

  it("ignore un ID d'antenne incompatible", () => {
    expect(
      getState(frequencyMismatchAntenna.id).selectedVideoAntenna,
    ).toBeUndefined();
  });

  it("ignore un ID d'antenne absent", () => {
    expect(getState("missing-antenna").selectedVideoAntenna).toBeUndefined();
  });

  it("expose les valeurs attendues pour le récapitulatif", () => {
    expect(getVideoAntennaSummaryValues(compatibleAntenna)).toEqual({
      model: "ByFPV Demo Antenna compatible",
      type: "Omnidirectional",
      frequency: "5.8 GHz",
      polarization: "RHCP",
      connector: "U.FL",
      gain: "2.5 dBi",
      impedance: "50 Ω",
      vswr: "1.3",
      maxInputPower: "5 W",
      cableLength: "80 mm",
      antennaLength: "55 mm",
      mountingStyle: "Flexible whip",
      weatherResistant: "Oui",
      weight: "3.2 g",
    });
  });

  it("réinitialise la caméra et l'antenne quand le VTX change", () => {
    const nextSelection = updateSelectionAfterVideoTransmitterChange(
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
      "vtx-2",
    );

    expect(nextSelection.videoTransmitterId).toBe("vtx-2");
    expect(nextSelection.buzzerId).toBe("buzzer-1");
    expect(nextSelection.gpsModuleId).toBe("");
    expect(nextSelection.fpvCameraId).toBe("");
    expect(nextSelection.videoAntennaId).toBe("");
  });

  it("réinitialise l'antenne avec un changement amont", () => {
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

    expect(nextSelection.videoTransmitterId).toBe("");
    expect(nextSelection.buzzerId).toBe("");
    expect(nextSelection.gpsModuleId).toBe("");
    expect(nextSelection.fpvCameraId).toBe("");
    expect(nextSelection.videoAntennaId).toBe("");
  });

  it("conserve l'antenne quand la caméra change", () => {
    const nextSelection = updateSelectionAfterFpvCameraChange(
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
      "camera-2",
    );

    expect(nextSelection.fpvCameraId).toBe("camera-2");
    expect(nextSelection.gpsModuleId).toBe("gps-1");
    expect(nextSelection.buzzerId).toBe("buzzer-1");
    expect(nextSelection.videoAntennaId).toBe("antenna-1");
  });

  it("exige exactement une antenne vidéo compatible lorsqu'elle seule manque", () => {
    const selectedComponentsBeforeAntenna = {
      fcEscStackId: "",
      selectedFrame: { id: "frame-1" },
      selectedPropeller: { id: "propeller-1" },
      selectedMotor: { id: "motor-1" },
      selectedBattery: { id: "battery-1" },
      selectedEsc: { id: "esc-1" },
      selectedFlightController: { id: "fc-1" },
      selectedRadioReceiver: { id: "rx-1" },
      selectedVideoTransmitter: videoTransmitter,
      selectedGpsModule: { id: "gps-1" },
      selectedBuzzer: { id: "buzzer-1" },
      selectedFpvCamera: fpvCamera,
    };
    const incompleteConfiguration = getBuilderConfigurationCompleteness({
      ...selectedComponentsBeforeAntenna,
      selectedVideoAntenna: undefined,
    });
    const completeConfiguration = getBuilderConfigurationCompleteness({
      ...selectedComponentsBeforeAntenna,
      selectedVideoAntenna: compatibleAntenna,
    });

    expect(incompleteConfiguration.isComplete).toBe(false);
    expect(incompleteConfiguration.missingCompatibleComponents).toEqual([
      "une antenne vidéo compatible",
    ]);
    expect(completeConfiguration.isComplete).toBe(true);
    expect(completeConfiguration.missingCompatibleComponents).not.toContain(
      "une antenne vidéo compatible",
    );
  });

  it("ne modifie pas les catalogues, le VTX, les antennes et leur ordre", () => {
    const initialVideoTransmitter = structuredClone(videoTransmitter);
    const initialVideoAntennas = structuredClone(videoAntennas);

    const state = getState(compatibleAntenna.id);

    expect(state.videoAntennaOptions.map((option) => option.videoAntenna)).toEqual(
      videoAntennas,
    );
    expect(videoTransmitter).toEqual(initialVideoTransmitter);
    expect(videoAntennas).toEqual(initialVideoAntennas);
  });
});
