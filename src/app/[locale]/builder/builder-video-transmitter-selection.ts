import type { CatalogBattery } from "../../../features/catalog/battery-catalog";
import type { CatalogFlightController } from "../../../features/catalog/flight-controller-catalog";
import type { CatalogRadioReceiver } from "../../../features/catalog/radio-receiver-catalog";
import type { CatalogVideoTransmitter } from "../../../features/catalog/video-transmitter-catalog";
import {
  checkBatteryVideoTransmitterCompatibility,
  type BatteryVideoTransmitterCompatibilityResult,
} from "../../../features/compatibility/battery-video-transmitter-compatibility";
import {
  checkFlightControllerRadioReceiverVideoTransmitterCompatibility,
  type FlightControllerRadioReceiverVideoTransmitterCompatibilityResult,
} from "../../../features/compatibility/flight-controller-radio-receiver-video-transmitter-compatibility";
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

export const SELECT_DEPENDENCIES_BEFORE_VIDEO_TRANSMITTER_MESSAGE =
  "Sélectionne d’abord une batterie, un contrôleur de vol et un récepteur radio pour afficher les émetteurs vidéo compatibles.";

export const NO_COMPATIBLE_VIDEO_TRANSMITTER_MESSAGE =
  "Aucun émetteur vidéo compatible avec cette configuration";

type VideoTransmitterStepState = {
  isDisabled: boolean;
  message: string | null;
  videoTransmitterOptions: VideoTransmitterBuilderOption[];
  compatibleVideoTransmitters: CatalogVideoTransmitter[];
  selectedVideoTransmitter: CatalogVideoTransmitter | undefined;
};

export type VideoTransmitterBuilderOption = {
  videoTransmitter: CatalogVideoTransmitter;
  batteryCompatibility: BatteryVideoTransmitterCompatibilityResult;
  /** Null when the receiver is integrated on a whoop AIO: it doesn't take
   * one of the FC's UARTs the way a standalone receiver does. */
  uartBudgetCompatibility: FlightControllerRadioReceiverVideoTransmitterCompatibilityResult | null;
  compatibilityStatus: CompatibilityStatus;
  isCompatible: boolean;
  isDisabled: boolean;
  incompatibilityMessages: string[];
};

function formatCellCount(cellCount: number) {
  return `${cellCount}S`;
}

function formatCellRange(minCellCount: number, maxCellCount: number) {
  return `${formatCellCount(minCellCount)}-${formatCellCount(maxCellCount)}`;
}

function formatNullableCellRange(
  minCellCount: number | null,
  maxCellCount: number | null,
) {
  return minCellCount === null || maxCellCount === null
    ? "Non communiqué"
    : formatCellRange(minCellCount, maxCellCount);
}

export function getCompatibleVideoTransmitters({
  selectedBattery,
  selectedFlightController,
  selectedRadioReceiver,
  radioReceiverIntegrated = false,
  videoTransmitters,
  t,
}: {
  selectedBattery: CatalogBattery | undefined;
  selectedFlightController: Pick<CatalogFlightController, "specifications"> | undefined;
  selectedRadioReceiver: CatalogRadioReceiver | undefined;
  radioReceiverIntegrated?: boolean;
  videoTransmitters: CatalogVideoTransmitter[];
  t: CompatTranslator;
}): CatalogVideoTransmitter[] {
  return getVideoTransmitterBuilderOptions({
    selectedBattery,
    selectedFlightController,
    selectedRadioReceiver,
    radioReceiverIntegrated,
    videoTransmitters,
    t,
  })
    .filter((option) => option.isCompatible)
    .map((option) => option.videoTransmitter);
}

export function getVideoTransmitterBuilderOptions({
  selectedBattery,
  selectedFlightController,
  selectedRadioReceiver,
  radioReceiverIntegrated = false,
  videoTransmitters,
  t,
}: {
  selectedBattery: CatalogBattery | undefined;
  selectedFlightController: Pick<CatalogFlightController, "specifications"> | undefined;
  selectedRadioReceiver: CatalogRadioReceiver | undefined;
  /** The receiver is on the whoop AIO: no standalone one to wait for. */
  radioReceiverIntegrated?: boolean;
  videoTransmitters: CatalogVideoTransmitter[];
  t: CompatTranslator;
}): VideoTransmitterBuilderOption[] {
  if (
    !selectedBattery ||
    !selectedFlightController ||
    (!selectedRadioReceiver && !radioReceiverIntegrated)
  ) {
    return [];
  }

  return videoTransmitters.map((videoTransmitter) => {
    const batteryCompatibility = checkBatteryVideoTransmitterCompatibility(
      selectedBattery.specifications,
      videoTransmitter.specifications,
    );
    const uartBudgetCompatibility = selectedRadioReceiver
      ? checkFlightControllerRadioReceiverVideoTransmitterCompatibility(
          selectedFlightController.specifications,
          selectedRadioReceiver.specifications,
          videoTransmitter.specifications,
        )
      : null;
    const compatibilityStatus = aggregateCompatibilityStatuses([
      classifyCompatibilityResult(batteryCompatibility),
      ...(uartBudgetCompatibility ? [classifyCompatibilityResult(uartBudgetCompatibility)] : []),
    ]);
    const isCompatible = compatibilityStatus !== "incompatible";
    const incompatibilityMessages = [
      batteryCompatibility.compatible
        ? null
        : resolveCompatibilityMessage(t, batteryCompatibility),
      !uartBudgetCompatibility || uartBudgetCompatibility.compatible
        ? null
        : resolveCompatibilityMessage(t, uartBudgetCompatibility),
    ].filter((message): message is string => Boolean(message));

    return {
      videoTransmitter,
      batteryCompatibility,
      uartBudgetCompatibility,
      compatibilityStatus,
      isCompatible,
      isDisabled: !isCompatible,
      incompatibilityMessages,
    };
  });
}

export function getVideoTransmitterStepState({
  selectedBattery,
  selectedFlightController,
  selectedRadioReceiver,
  radioReceiverIntegrated = false,
  videoTransmitters,
  selectedVideoTransmitterId,
  t,
}: {
  selectedBattery: CatalogBattery | undefined;
  selectedFlightController: Pick<CatalogFlightController, "specifications"> | undefined;
  selectedRadioReceiver: CatalogRadioReceiver | undefined;
  radioReceiverIntegrated?: boolean;
  videoTransmitters: CatalogVideoTransmitter[];
  selectedVideoTransmitterId: string;
  t: CompatTranslator;
}): VideoTransmitterStepState {
  if (
    !selectedBattery ||
    !selectedFlightController ||
    (!selectedRadioReceiver && !radioReceiverIntegrated)
  ) {
    return {
      isDisabled: true,
      message: SELECT_DEPENDENCIES_BEFORE_VIDEO_TRANSMITTER_MESSAGE,
      videoTransmitterOptions: [],
      compatibleVideoTransmitters: [],
      selectedVideoTransmitter: undefined,
    };
  }

  const videoTransmitterOptions = getVideoTransmitterBuilderOptions({
    selectedBattery,
    selectedFlightController,
    selectedRadioReceiver,
    radioReceiverIntegrated,
    videoTransmitters,
    t,
  });
  const compatibleVideoTransmitters = videoTransmitterOptions
    .filter((option) => option.isCompatible)
    .map((option) => option.videoTransmitter);

  return {
    isDisabled: false,
    message:
      compatibleVideoTransmitters.length === 0
        ? NO_COMPATIBLE_VIDEO_TRANSMITTER_MESSAGE
        : null,
    videoTransmitterOptions,
    compatibleVideoTransmitters,
    selectedVideoTransmitter: videoTransmitterOptions.find(
      (option) =>
        option.isCompatible &&
        option.videoTransmitter.id === selectedVideoTransmitterId,
    )?.videoTransmitter,
  };
}

export function updateSelectionAfterRadioReceiverChange(
  selection: BuilderSelectionIds,
  radioReceiverId: string,
): BuilderSelectionIds {
  return {
    ...selection,
    radioReceiverId,
    videoTransmitterId: "",
    gpsModuleId: "",
    fpvCameraId: "",
    videoAntennaId: "",
  };
}

export function updateSelectionAfterVideoTransmitterChange(
  selection: BuilderSelectionIds,
  videoTransmitterId: string,
): BuilderSelectionIds {
  return {
    ...selection,
    videoTransmitterId,
    gpsModuleId: "",
    fpvCameraId: "",
    videoAntennaId: "",
  };
}

export function getVideoTransmitterSummaryValues(
  videoTransmitter: CatalogVideoTransmitter,
) {
  return {
    model: videoTransmitter.model,
    videoSystem: videoTransmitter.specifications.video_system,
    frequency: videoTransmitter.specifications.frequency_band,
    channels:
      videoTransmitter.specifications.channel_count === null
        ? "Non communiqué"
        : String(videoTransmitter.specifications.channel_count),
    batteryRange: formatNullableCellRange(
      videoTransmitter.specifications.min_battery_cells,
      videoTransmitter.specifications.max_battery_cells,
    ),
    maxPower: `${videoTransmitter.specifications.max_output_power_mw} mW`,
    fcConnection:
      videoTransmitter.specifications.fc_connection ?? "Non communiqué",
    uartRequired:
      videoTransmitter.specifications.uart_count_required === null
        ? "Non communiqué"
        : String(videoTransmitter.specifications.uart_count_required),
    antennaConnector:
      videoTransmitter.specifications.antenna_connector ?? "Non communiqué",
  };
}
