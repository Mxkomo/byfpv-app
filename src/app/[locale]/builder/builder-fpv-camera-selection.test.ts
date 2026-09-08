import { describe, expect, it } from "vitest";
import type { CatalogFpvCamera } from "@/features/catalog/fpv-camera-catalog";
import type { CatalogVideoTransmitter } from "@/features/catalog/video-transmitter-catalog";
import {
  BUILDER_SELECTION_STEPS,
  getBuilderConfigurationCompleteness,
  updateSelectionAfterFrameChange,
} from "./builder-battery-selection";
import {
  NO_COMPATIBLE_FPV_CAMERA_MESSAGE,
  SELECT_VIDEO_TRANSMITTER_BEFORE_FPV_CAMERA_MESSAGE,
  getFpvCameraStepState,
  getFpvCameraSummaryValues,
} from "./builder-fpv-camera-selection";
import { updateSelectionAfterVideoTransmitterChange } from "./builder-video-transmitter-selection";
import { testFrenchCompatTranslator } from "../../../features/compatibility/test-compat-translator";

const createVideoTransmitter = (
  videoSystem = "Analog",
): CatalogVideoTransmitter => ({
  id: `vtx-${videoSystem.toLowerCase()}`,
  brand: "ByFPV Demo",
  model: `ByFPV Demo VTX ${videoSystem}`,
  slug: `byfpv-demo-vtx-${videoSystem.toLowerCase()}`,
  description: "Donnée fictive de démonstration.",
  imageUrl: null,
  priceCents: null,
  specifications: {
    transmitter_type: "Standalone VTX",
    video_system: videoSystem,
    frequency_band: "5.8 GHz",
    channel_count: 8,
    min_battery_cells: 2,
    max_battery_cells: 6,
    max_output_power_mw: 600,
    fc_connection: "UART",
    uart_count_required: 1,
    antenna_connector: "U.FL",
    pit_mode_supported: true,
    microphone_supported: false,
    vtx_weight_grams: 7.5,
  },
});

const createFpvCamera = ({
  id,
  videoSystem,
}: {
  id: string;
  videoSystem: string;
}): CatalogFpvCamera => ({
  id,
  brand: "ByFPV Demo",
  model: `ByFPV Demo Camera ${id}`,
  slug: `byfpv-demo-camera-${id}`,
  description: "Donnée fictive de démonstration.",
  imageUrl: null,
  priceCents: null,
  specifications: {
    camera_type: "FPV camera",
    video_system: videoSystem,
    sensor_type: "CMOS",
    aspect_ratio: "16:9",
    video_resolution: "1920x1080",
    frame_rate_fps: 60,
    field_of_view_degrees: 150,
    min_input_voltage_volts: 5,
    max_input_voltage_volts: 25,
    camera_format: "Micro",
    camera_width_mm: 19,
    low_light_supported: true,
    camera_weight_grams: 12,
  },
});

const analogVideoTransmitter = createVideoTransmitter("Analog");
const digitalVideoTransmitter = createVideoTransmitter("Digital");
const analogCamera = createFpvCamera({
  id: "analog",
  videoSystem: "Analog",
});
const secondAnalogCamera = createFpvCamera({
  id: "analog-second",
  videoSystem: "Analog",
});
const digitalCamera = createFpvCamera({
  id: "digital",
  videoSystem: "Digital",
});
const fpvCameras = [digitalCamera, analogCamera, secondAnalogCamera];

function getState(
  selectedVideoTransmitter: CatalogVideoTransmitter | undefined =
    analogVideoTransmitter,
  selectedFpvCameraId = "",
) {
  return getFpvCameraStepState({
    selectedVideoTransmitter,
    fpvCameras,
    selectedFpvCameraId,
    t: testFrenchCompatTranslator,
  });
}

function getOption(id: string) {
  return getState().fpvCameraOptions.find(
    (option) => option.fpvCamera.id === id,
  );
}

describe("builder FPV camera integration", () => {
  it("place l'étape Caméra FPV après Buzzer", () => {
    expect(BUILDER_SELECTION_STEPS.indexOf("Caméra FPV")).toBe(
      BUILDER_SELECTION_STEPS.indexOf("Buzzer") + 1,
    );
  });

  it("ne permet pas de choisir une caméra sans VTX", () => {
    const state = getFpvCameraStepState({
      selectedVideoTransmitter: undefined,
      fpvCameras,
      selectedFpvCameraId: analogCamera.id,
    t: testFrenchCompatTranslator,
    });

    expect(state.isDisabled).toBe(true);
    expect(state.fpvCameraOptions).toEqual([]);
    expect(state.compatibleFpvCameras).toEqual([]);
    expect(state.selectedFpvCamera).toBeUndefined();
  });

  it("affiche le message exact sans VTX", () => {
    const state = getFpvCameraStepState({
      selectedVideoTransmitter: undefined,
      fpvCameras,
      selectedFpvCameraId: "",
    t: testFrenchCompatTranslator,
    });

    expect(state.message).toBe(SELECT_VIDEO_TRANSMITTER_BEFORE_FPV_CAMERA_MESSAGE);
  });

  it("conserve toutes les caméras avec un VTX", () => {
    expect(getState().fpvCameraOptions.map((option) => option.fpvCamera)).toEqual(
      fpvCameras,
    );
  });

  it("conserve l'ordre du catalogue caméra", () => {
    expect(getState().fpvCameraOptions.map((option) => option.fpvCamera.id)).toEqual([
      digitalCamera.id,
      analogCamera.id,
      secondAnalogCamera.id,
    ]);
  });

  it("active une option VTX Analog et caméra Analog", () => {
    const option = getOption(analogCamera.id);

    expect(option?.compatibility.compatible).toBe(true);
    expect(option?.isCompatible).toBe(true);
  });

  it("active une option VTX Digital et caméra Digital", () => {
    const state = getFpvCameraStepState({
      selectedVideoTransmitter: digitalVideoTransmitter,
      fpvCameras,
      selectedFpvCameraId: "",
    t: testFrenchCompatTranslator,
    });
    const option = state.fpvCameraOptions.find(
      (candidate) => candidate.fpvCamera.id === digitalCamera.id,
    );

    expect(option?.compatibility.compatible).toBe(true);
    expect(option?.isCompatible).toBe(true);
  });

  it("désactive une option aux systèmes vidéo différents", () => {
    const option = getOption(digitalCamera.id);

    expect(option?.compatibility.compatible).toBe(false);
    expect(option?.isCompatible).toBe(false);
  });

  it("active une option compatible", () => {
    expect(getOption(analogCamera.id)?.isDisabled).toBe(false);
  });

  it("désactive une option incompatible", () => {
    expect(getOption(digitalCamera.id)?.isDisabled).toBe(true);
  });

  it("expose le message d'incompatibilité du résultat structuré", () => {
    const option = getOption(digitalCamera.id);

    expect(option?.incompatibilityMessages).toHaveLength(1);
    expect(option?.compatibility.code).toBe(
      "VIDEO_TRANSMITTER_VIDEO_SYSTEM_DIFFERS_FROM_FPV_CAMERA_VIDEO_SYSTEM",
    );
  });

  it("affiche l'état vide sans masquer les caméras", () => {
    const state = getFpvCameraStepState({
      selectedVideoTransmitter: analogVideoTransmitter,
      fpvCameras: [digitalCamera],
      selectedFpvCameraId: "",
    t: testFrenchCompatTranslator,
    });

    expect(state.message).toBe(NO_COMPATIBLE_FPV_CAMERA_MESSAGE);
    expect(state.fpvCameraOptions.map((option) => option.fpvCamera)).toEqual([
      digitalCamera,
    ]);
  });

  it("permet de sélectionner une caméra compatible", () => {
    expect(getState(analogVideoTransmitter, analogCamera.id).selectedFpvCamera).toBe(
      analogCamera,
    );
  });

  it("ignore un ID de caméra incompatible", () => {
    expect(
      getState(analogVideoTransmitter, digitalCamera.id).selectedFpvCamera,
    ).toBeUndefined();
  });

  it("ignore un ID de caméra absent", () => {
    expect(
      getState(analogVideoTransmitter, "missing-camera").selectedFpvCamera,
    ).toBeUndefined();
  });

  it("expose les valeurs attendues pour le récapitulatif", () => {
    expect(getFpvCameraSummaryValues(analogCamera)).toEqual({
      model: "ByFPV Demo Camera analog",
      videoSystem: "Analog",
      sensor: "CMOS",
      aspectRatio: "16:9",
      resolution: "1920x1080",
      frameRate: "60 fps",
      fieldOfView: "150°",
      voltageRange: "5-25 V",
      format: "Micro",
      width: "19 mm",
      lowLight: "Oui",
      weight: "12 g",
    });
  });

  it("réinitialise la caméra quand le VTX change", () => {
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

  it("réinitialise la caméra avec les autres éléments en aval", () => {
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
    expect(nextSelection.videoTransmitterId).toBe("");
    expect(nextSelection.buzzerId).toBe("");
    expect(nextSelection.gpsModuleId).toBe("");
    expect(nextSelection.fpvCameraId).toBe("");
    expect(nextSelection.videoAntennaId).toBe("");
  });

  it("requiert une caméra FPV compatible pour compléter la configuration", () => {
    const selectedComponentsBeforeCamera = {
      fcEscStackId: "",
      selectedFrame: { id: "frame-1" },
      selectedPropeller: { id: "propeller-1" },
      selectedMotor: { id: "motor-1" },
      selectedBattery: { id: "battery-1" },
      selectedEsc: { id: "esc-1" },
      selectedFlightController: { id: "fc-1" },
      selectedRadioReceiver: { id: "rx-1" },
      selectedVideoTransmitter: analogVideoTransmitter,
      selectedGpsModule: { id: "gps-1" },
      selectedBuzzer: { id: "buzzer-1" },
      selectedVideoAntenna: { id: "antenna-1" },
    };
    const incompleteConfiguration = getBuilderConfigurationCompleteness({
      ...selectedComponentsBeforeCamera,
      selectedFpvCamera: undefined,
    });
    const completeConfiguration = getBuilderConfigurationCompleteness({
      ...selectedComponentsBeforeCamera,
      selectedFpvCamera: analogCamera,
    });

    expect(incompleteConfiguration.isComplete).toBe(false);
    expect(incompleteConfiguration.missingCompatibleComponents).toEqual([
      "une caméra FPV compatible",
    ]);
    expect(completeConfiguration.isComplete).toBe(true);
    expect(completeConfiguration.missingCompatibleComponents).not.toContain(
      "une caméra FPV compatible",
    );
  });

  it("ne modifie pas les catalogues, le VTX, les caméras et leur ordre", () => {
    const initialVideoTransmitter = structuredClone(analogVideoTransmitter);
    const initialFpvCameras = structuredClone(fpvCameras);

    const state = getState(analogVideoTransmitter, analogCamera.id);

    expect(state.fpvCameraOptions.map((option) => option.fpvCamera)).toEqual(
      fpvCameras,
    );
    expect(analogVideoTransmitter).toEqual(initialVideoTransmitter);
    expect(fpvCameras).toEqual(initialFpvCameras);
  });
});
