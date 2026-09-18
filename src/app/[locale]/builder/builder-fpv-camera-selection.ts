import type { CatalogFrame } from "../../../features/catalog/frame-catalog";
import type { CatalogFpvCamera } from "../../../features/catalog/fpv-camera-catalog";
import type { CatalogVideoTransmitter } from "../../../features/catalog/video-transmitter-catalog";
import {
  checkFrameFpvCameraCompatibility,
  type FrameFpvCameraCompatibilityResult,
} from "../../../features/compatibility/frame-fpv-camera-compatibility";
import {
  checkVideoTransmitterFpvCameraCompatibility,
  type VideoTransmitterFpvCameraCompatibilityResult,
} from "../../../features/compatibility/video-transmitter-fpv-camera-compatibility";
import type { BuilderSelectionIds } from "./builder-battery-selection";
import {
  aggregateCompatibilityStatuses,
  classifyCompatibilityResult,
  type CompatibilityStatus,
} from "./builder-compatibility-status";
import {
  resolveCompatibilityMessage,
  type CompatTranslator,
} from "../../../features/compatibility/resolve-compatibility-message";

export const SELECT_VIDEO_TRANSMITTER_BEFORE_FPV_CAMERA_MESSAGE =
  "Sélectionne d’abord un émetteur vidéo pour afficher les caméras FPV compatibles.";

export const NO_COMPATIBLE_FPV_CAMERA_MESSAGE =
  "Aucune caméra FPV compatible avec cet émetteur vidéo";

type FpvCameraStepState = {
  isDisabled: boolean;
  message: string | null;
  fpvCameraOptions: FpvCameraBuilderOption[];
  compatibleFpvCameras: CatalogFpvCamera[];
  selectedFpvCamera: CatalogFpvCamera | undefined;
};

export type FpvCameraBuilderOption = {
  fpvCamera: CatalogFpvCamera;
  compatibility: VideoTransmitterFpvCameraCompatibilityResult;
  frameCompatibility: FrameFpvCameraCompatibilityResult | null;
  compatibilityStatus: CompatibilityStatus;
  isCompatible: boolean;
  isDisabled: boolean;
  incompatibilityMessages: string[];
};

function formatVoltageRange(minVolts: number, maxVolts: number) {
  return `${minVolts}-${maxVolts} V`;
}

export function getCompatibleFpvCamerasForVideoTransmitter(
  videoTransmitter: CatalogVideoTransmitter | undefined,
  fpvCameras: CatalogFpvCamera[],
  t: CompatTranslator,
  selectedFrame?: CatalogFrame,
): CatalogFpvCamera[] {
  return getFpvCameraBuilderOptions(videoTransmitter, fpvCameras, t, selectedFrame)
    .filter((option) => option.isCompatible)
    .map((option) => option.fpvCamera);
}

// La compatibilité VTX↔caméra (système vidéo) et frame↔caméra (largeur de
// plaque) sont deux dimensions indépendantes — voir frame-fpv-camera-
// compatibility.ts — agrégées comme motor-selection le fait pour
// frame↔moteur et moteur↔hélice. `selectedFrame` reste optionnel : cette
// page n'a historiquement aucun prérequis frame (elle est toujours
// atteinte après l'étape 1 en usage normal), donc l'absence de frame ne
// bloque pas la sélection, elle désactive simplement cette vérification.
export function getFpvCameraBuilderOptions(
  videoTransmitter: CatalogVideoTransmitter | undefined,
  fpvCameras: CatalogFpvCamera[],
  t: CompatTranslator,
  selectedFrame?: CatalogFrame,
): FpvCameraBuilderOption[] {
  if (!videoTransmitter) {
    return [];
  }

  return fpvCameras.map((fpvCamera) => {
    const compatibility = checkVideoTransmitterFpvCameraCompatibility(
      videoTransmitter.specifications,
      fpvCamera.specifications,
    );
    const frameCompatibility = selectedFrame
      ? checkFrameFpvCameraCompatibility(
          selectedFrame.specifications,
          fpvCamera.specifications,
        )
      : null;
    const compatibilityStatus = aggregateCompatibilityStatuses([
      classifyCompatibilityResult(compatibility),
      frameCompatibility ? classifyCompatibilityResult(frameCompatibility) : "compatible",
    ]);
    const isCompatible = compatibilityStatus !== "incompatible";
    const incompatibilityMessages = [
      compatibility.compatible ? null : resolveCompatibilityMessage(t, compatibility),
      frameCompatibility && !frameCompatibility.compatible
        ? resolveCompatibilityMessage(t, frameCompatibility)
        : null,
    ].filter((message): message is string => Boolean(message));

    return {
      fpvCamera,
      compatibility,
      frameCompatibility,
      compatibilityStatus,
      isCompatible,
      isDisabled: !isCompatible,
      incompatibilityMessages,
    };
  });
}

export function getFpvCameraStepState({
  selectedVideoTransmitter,
  fpvCameras,
  selectedFpvCameraId,
  t,
  selectedFrame,
}: {
  selectedVideoTransmitter: CatalogVideoTransmitter | undefined;
  fpvCameras: CatalogFpvCamera[];
  selectedFpvCameraId: string;
  t: CompatTranslator;
  selectedFrame?: CatalogFrame;
}): FpvCameraStepState {
  if (!selectedVideoTransmitter) {
    return {
      isDisabled: true,
      message: SELECT_VIDEO_TRANSMITTER_BEFORE_FPV_CAMERA_MESSAGE,
      fpvCameraOptions: [],
      compatibleFpvCameras: [],
      selectedFpvCamera: undefined,
    };
  }

  const fpvCameraOptions = getFpvCameraBuilderOptions(
    selectedVideoTransmitter,
    fpvCameras,
    t,
    selectedFrame,
  );
  const compatibleFpvCameras = fpvCameraOptions
    .filter((option) => option.isCompatible)
    .map((option) => option.fpvCamera);

  return {
    isDisabled: false,
    message:
      compatibleFpvCameras.length === 0
        ? NO_COMPATIBLE_FPV_CAMERA_MESSAGE
        : null,
    fpvCameraOptions,
    compatibleFpvCameras,
    selectedFpvCamera: fpvCameraOptions.find(
      (option) =>
        option.isCompatible &&
        option.fpvCamera.id === selectedFpvCameraId,
    )?.fpvCamera,
  };
}

export function updateSelectionAfterFpvCameraChange(
  selection: BuilderSelectionIds,
  fpvCameraId: string,
): BuilderSelectionIds {
  return {
    ...selection,
    fpvCameraId,
  };
}

export function getFpvCameraSummaryValues(fpvCamera: CatalogFpvCamera) {
  return {
    model: fpvCamera.model,
    videoSystem: fpvCamera.specifications.video_system,
    sensor: fpvCamera.specifications.sensor_type ?? "Non communiqué",
    aspectRatio: fpvCamera.specifications.aspect_ratio,
    resolution: fpvCamera.specifications.video_resolution,
    frameRate:
      fpvCamera.specifications.frame_rate_fps === null
        ? "Non communiqué"
        : `${fpvCamera.specifications.frame_rate_fps} fps`,
    fieldOfView:
      fpvCamera.specifications.field_of_view_degrees === null
        ? "Non communiqué"
        : `${fpvCamera.specifications.field_of_view_degrees}°`,
    voltageRange: formatVoltageRange(
      fpvCamera.specifications.min_input_voltage_volts,
      fpvCamera.specifications.max_input_voltage_volts,
    ),
    format: fpvCamera.specifications.camera_format ?? "Non communiqué",
    width:
      fpvCamera.specifications.camera_width_mm === null
        ? "Non communiqué"
        : `${fpvCamera.specifications.camera_width_mm} mm`,
    lowLight:
      fpvCamera.specifications.low_light_supported === null
        ? "Non communiqué"
        : fpvCamera.specifications.low_light_supported
          ? "Oui"
          : "Non",
    weight:
      fpvCamera.specifications.camera_weight_grams === null
        ? "Non communiqué"
        : `${fpvCamera.specifications.camera_weight_grams} g`,
  };
}
