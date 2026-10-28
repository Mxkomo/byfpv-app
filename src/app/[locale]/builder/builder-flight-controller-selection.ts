import type { CatalogBattery } from "../../../features/catalog/battery-catalog";
import type { CatalogEsc } from "../../../features/catalog/esc-catalog";
import type { CatalogFlightController } from "../../../features/catalog/flight-controller-catalog";
import type { CatalogFrame } from "../../../features/catalog/frame-catalog";
import {
  checkFrameBoardMountCompatibility,
  type FrameBoardMountCompatibilityResult,
} from "../../../features/compatibility/frame-board-mount-compatibility";
import {
  checkBatteryFlightControllerCompatibility,
  type BatteryFlightControllerCompatibilityResult,
} from "../../../features/compatibility/battery-flight-controller-compatibility";
import {
  checkEscFlightControllerCompatibility,
  type EscFlightControllerCompatibilityResult,
} from "../../../features/compatibility/esc-flight-controller-compatibility";
import type { BuilderSelectionIds } from "./builder-battery-selection";
import {
  aggregateCompatibilityStatuses,
  classifyCompatibilityResult,
  type CompatibilityStatus,
} from "./builder-compatibility-status";
import { selectStandaloneEsc } from "./builder-fc-esc-stack-selection";
import {
  resolveCompatibilityMessage,
  type CompatTranslator,
} from "../../../features/compatibility/resolve-compatibility-message";

export const SELECT_BATTERY_BEFORE_FLIGHT_CONTROLLER_MESSAGE =
  "Sélectionne d’abord une batterie pour préparer la sélection du contrôleur de vol.";

export const SELECT_ESC_BEFORE_FLIGHT_CONTROLLER_MESSAGE =
  "Sélectionne d’abord un ESC pour afficher les contrôleurs de vol compatibles.";

export const NO_COMPATIBLE_FLIGHT_CONTROLLER_MESSAGE =
  "Aucun contrôleur de vol compatible avec cette batterie et cet ESC";

type FlightControllerStepState = {
  isDisabled: boolean;
  message: string | null;
  flightControllerOptions: FlightControllerBuilderOption[];
  compatibleFlightControllers: CatalogFlightController[];
  selectedFlightController: CatalogFlightController | undefined;
};

export type FlightControllerBuilderOption = {
  flightController: CatalogFlightController;
  batteryCompatibility: BatteryFlightControllerCompatibilityResult;
  escCompatibility: EscFlightControllerCompatibilityResult;
  /** Frame ↔ FC mount, the same rule as the result page
   * (frame-flight-controller). Null without a frame. */
  frameCompatibility: FrameBoardMountCompatibilityResult | null;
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

export function getCompatibleFlightControllers({
  selectedBattery,
  selectedEsc,
  selectedFrame,
  flightControllers,
  t,
}: {
  selectedBattery: CatalogBattery | undefined;
  selectedEsc: Pick<CatalogEsc, "specifications"> | undefined;
  selectedFrame?: Pick<CatalogFrame, "specifications">;
  flightControllers: CatalogFlightController[];
  t: CompatTranslator;
}): CatalogFlightController[] {
  return getFlightControllerBuilderOptions({
    selectedBattery,
    selectedEsc,
    selectedFrame,
    flightControllers,
    t,
  })
    .filter((option) => option.isCompatible)
    .map((option) => option.flightController);
}

export function getFlightControllerBuilderOptions({
  selectedBattery,
  selectedEsc,
  selectedFrame,
  flightControllers,
  t,
}: {
  selectedBattery: CatalogBattery | undefined;
  selectedEsc: Pick<CatalogEsc, "specifications"> | undefined;
  selectedFrame?: Pick<CatalogFrame, "specifications">;
  flightControllers: CatalogFlightController[];
  t: CompatTranslator;
}): FlightControllerBuilderOption[] {
  if (!selectedBattery || !selectedEsc) {
    return [];
  }

  return flightControllers
    .filter(
      (flightController) =>
        flightController.bundleMembership?.catalogStatus !== "withdrawn",
    )
    .map((flightController) => {
    const batteryResult = checkBatteryFlightControllerCompatibility(
      selectedBattery.specifications,
      flightController.specifications,
    );
    const escResult = checkEscFlightControllerCompatibility(
      selectedEsc.specifications,
      flightController.specifications,
    );
    const frameResult = selectedFrame
      ? checkFrameBoardMountCompatibility(
          selectedFrame.specifications,
          flightController.specifications.mount_pattern_mm,
        )
      : null;
    const compatibilityStatus = aggregateCompatibilityStatuses([
      classifyCompatibilityResult(batteryResult),
      classifyCompatibilityResult(escResult),
      ...(frameResult ? [classifyCompatibilityResult(frameResult)] : []),
    ]);
    const isCompatible = compatibilityStatus !== "incompatible";
    const incompatibilityMessages = [
      batteryResult.compatible ? null : resolveCompatibilityMessage(t, batteryResult),
      escResult.compatible ? null : resolveCompatibilityMessage(t, escResult),
      !frameResult || frameResult.compatible ? null : resolveCompatibilityMessage(t, frameResult),
    ].filter((message): message is string => Boolean(message));

    return {
      flightController,
      batteryCompatibility: batteryResult,
      escCompatibility: escResult,
      frameCompatibility: frameResult,
      compatibilityStatus,
      isCompatible,
      isDisabled: !isCompatible,
      incompatibilityMessages,
    };
    });
}

export function getFlightControllerStepState({
  selectedBattery,
  selectedEsc,
  selectedFrame,
  flightControllers,
  selectedFlightControllerId,
  t,
}: {
  selectedBattery: CatalogBattery | undefined;
  selectedEsc: Pick<CatalogEsc, "specifications"> | undefined;
  selectedFrame?: Pick<CatalogFrame, "specifications">;
  flightControllers: CatalogFlightController[];
  selectedFlightControllerId: string;
  t: CompatTranslator;
}): FlightControllerStepState {
  if (!selectedBattery) {
    return {
      isDisabled: true,
      message: SELECT_BATTERY_BEFORE_FLIGHT_CONTROLLER_MESSAGE,
      flightControllerOptions: [],
      compatibleFlightControllers: [],
      selectedFlightController: undefined,
    };
  }

  if (!selectedEsc) {
    return {
      isDisabled: true,
      message: SELECT_ESC_BEFORE_FLIGHT_CONTROLLER_MESSAGE,
      flightControllerOptions: [],
      compatibleFlightControllers: [],
      selectedFlightController: undefined,
    };
  }

  const flightControllerOptions = getFlightControllerBuilderOptions({
    selectedBattery,
    selectedEsc,
    selectedFrame,
    flightControllers,
    t,
  });
  const compatibleFlightControllers = flightControllerOptions
    .filter((option) => option.isCompatible)
    .map((option) => option.flightController);

  return {
    isDisabled: false,
    message:
      compatibleFlightControllers.length === 0
        ? NO_COMPATIBLE_FLIGHT_CONTROLLER_MESSAGE
        : null,
    flightControllerOptions,
    compatibleFlightControllers,
    selectedFlightController: flightControllerOptions.find(
      (option) =>
        option.isCompatible &&
        option.flightController.id === selectedFlightControllerId,
    )?.flightController,
  };
}

export function updateSelectionAfterEscChange(
  selection: BuilderSelectionIds,
  escId: string,
): BuilderSelectionIds {
  return {
    ...selectStandaloneEsc(selection, escId),
    radioReceiverId: "",
    videoTransmitterId: "",
    gpsModuleId: "",
    fpvCameraId: "",
    videoAntennaId: "",
  };
}

export function getFlightControllerSummaryValues(
  flightController: CatalogFlightController,
) {
  return {
    model: flightController.model,
    mcu: flightController.specifications.mcu,
    gyro: flightController.specifications.gyro,
    uartCount:
      flightController.specifications.uart_count === null
        ? "Non communiqué"
        : String(flightController.specifications.uart_count),
    motorOutputs: String(
      flightController.specifications.motor_output_count,
    ),
    batteryRange: formatCellRange(
      flightController.specifications.min_battery_cells,
      flightController.specifications.max_battery_cells,
    ),
    mountPattern: `${flightController.specifications.mount_pattern_mm} mm`,
    firmware: flightController.specifications.firmware,
  };
}
