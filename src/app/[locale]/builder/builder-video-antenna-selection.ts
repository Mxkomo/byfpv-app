import { withUnsourcedAsMissing } from "@/features/catalog/specification-provenance";
import type { CatalogVideoAntenna } from "../../../features/catalog/video-antenna-catalog";
import type { CatalogVideoTransmitter } from "../../../features/catalog/video-transmitter-catalog";
import {
  checkVideoTransmitterVideoAntennaCompatibility,
  type VideoTransmitterVideoAntennaCompatibilityResult,
} from "../../../features/compatibility/video-transmitter-video-antenna-compatibility";
import type { BuilderSelectionIds } from "./builder-battery-selection";
import {
  classifyCompatibilityResult,
  type CompatibilityStatus,
} from "./builder-compatibility-status";
import {
  resolveCompatibilityDisplayMessages,
  type CompatTranslator,
} from "../../../features/compatibility/resolve-compatibility-message";

export const SELECT_VIDEO_TRANSMITTER_BEFORE_VIDEO_ANTENNA_MESSAGE =
  "Sélectionne d’abord un émetteur vidéo pour afficher les antennes vidéo compatibles.";

export const NO_COMPATIBLE_VIDEO_ANTENNA_MESSAGE =
  "Aucune antenne vidéo compatible avec cet émetteur vidéo";

type VideoAntennaStepState = {
  isDisabled: boolean;
  message: string | null;
  videoAntennaOptions: VideoAntennaBuilderOption[];
  compatibleVideoAntennas: CatalogVideoAntenna[];
  selectedVideoAntenna: CatalogVideoAntenna | undefined;
};

export type VideoAntennaBuilderOption = {
  videoAntenna: CatalogVideoAntenna;
  compatibility: VideoTransmitterVideoAntennaCompatibilityResult;
  compatibilityStatus: CompatibilityStatus;
  isCompatible: boolean;
  isDisabled: boolean;
  incompatibilityMessages: string[];
};

export function getVideoAntennaBuilderOptions(
  videoTransmitter: CatalogVideoTransmitter | undefined,
  videoAntennas: CatalogVideoAntenna[],
  t: CompatTranslator,
): VideoAntennaBuilderOption[] {
  if (!videoTransmitter) {
    return [];
  }

  return videoAntennas.map((videoAntenna) => {
    const compatibility = checkVideoTransmitterVideoAntennaCompatibility(
      videoTransmitter.specifications,
      // An unsourced value is missing data for the engine.
      withUnsourcedAsMissing(videoAntenna.specifications, videoAntenna.specificationProvenance) as Parameters<
        typeof checkVideoTransmitterVideoAntennaCompatibility
      >[1],
    );
    const compatibilityStatus = classifyCompatibilityResult(compatibility);
    const isCompatible = compatibilityStatus !== "incompatible";

    return {
      videoAntenna,
      compatibility,
      compatibilityStatus,
      isCompatible,
      isDisabled: !isCompatible,
      incompatibilityMessages: resolveCompatibilityDisplayMessages(
        t,
        compatibility,
        compatibilityStatus,
      ),
    };
  });
}

export function getCompatibleVideoAntennasForVideoTransmitter(
  videoTransmitter: CatalogVideoTransmitter | undefined,
  videoAntennas: CatalogVideoAntenna[],
  t: CompatTranslator,
): CatalogVideoAntenna[] {
  return getVideoAntennaBuilderOptions(videoTransmitter, videoAntennas, t)
    .filter((option) => option.isCompatible)
    .map((option) => option.videoAntenna);
}

export function getVideoAntennaStepState({
  selectedVideoTransmitter,
  videoAntennas,
  selectedVideoAntennaId,
  t,
}: {
  selectedVideoTransmitter: CatalogVideoTransmitter | undefined;
  videoAntennas: CatalogVideoAntenna[];
  selectedVideoAntennaId: string;
  t: CompatTranslator;
}): VideoAntennaStepState {
  if (!selectedVideoTransmitter) {
    return {
      isDisabled: true,
      message: SELECT_VIDEO_TRANSMITTER_BEFORE_VIDEO_ANTENNA_MESSAGE,
      videoAntennaOptions: [],
      compatibleVideoAntennas: [],
      selectedVideoAntenna: undefined,
    };
  }

  const videoAntennaOptions = getVideoAntennaBuilderOptions(
    selectedVideoTransmitter,
    videoAntennas,
    t,
  );
  const compatibleVideoAntennas = videoAntennaOptions
    .filter((option) => option.isCompatible)
    .map((option) => option.videoAntenna);

  return {
    isDisabled: false,
    message:
      compatibleVideoAntennas.length === 0
        ? NO_COMPATIBLE_VIDEO_ANTENNA_MESSAGE
        : null,
    videoAntennaOptions,
    compatibleVideoAntennas,
    selectedVideoAntenna: videoAntennaOptions.find(
      (option) =>
        option.isCompatible &&
        option.videoAntenna.id === selectedVideoAntennaId,
    )?.videoAntenna,
  };
}

export function getVideoAntennaSummaryValues(
  videoAntenna: CatalogVideoAntenna,
) {
  return {
    model: videoAntenna.model,
    type: videoAntenna.specifications.antenna_type ?? "Non communiqué",
    frequency: videoAntenna.specifications.frequency_band,
    polarization: videoAntenna.specifications.polarization,
    connector: videoAntenna.specifications.connector_type,
    gain:
      videoAntenna.specifications.gain_dbi === null
        ? "Non communiqué"
        : `${videoAntenna.specifications.gain_dbi} dBi`,
    impedance:
      videoAntenna.specifications.impedance_ohms === null
        ? "Non communiqué"
        : `${videoAntenna.specifications.impedance_ohms} Ω`,
    vswr:
      videoAntenna.specifications.vswr === null
        ? "Non communiqué"
        : String(videoAntenna.specifications.vswr),
    maxInputPower:
      videoAntenna.specifications.max_input_power_watts === null
        ? "Non communiqué"
        : `${videoAntenna.specifications.max_input_power_watts} W`,
    cableLength:
      videoAntenna.specifications.cable_length_mm === null
        ? "Non communiqué"
        : `${videoAntenna.specifications.cable_length_mm} mm`,
    antennaLength:
      videoAntenna.specifications.antenna_length_mm === null
        ? "Non communiqué"
        : `${videoAntenna.specifications.antenna_length_mm} mm`,
    mountingStyle: videoAntenna.specifications.mounting_style,
    weatherResistant: videoAntenna.specifications.weather_resistant
      ? "Oui"
      : "Non",
    weight:
      videoAntenna.specifications.antenna_weight_grams === null
        ? "Non communiqué"
        : `${videoAntenna.specifications.antenna_weight_grams} g`,
  };
}

export function updateSelectionAfterVideoAntennaChange(
  selection: BuilderSelectionIds,
  videoAntennaId: string,
): BuilderSelectionIds {
  return {
    ...selection,
    videoAntennaId,
  };
}
