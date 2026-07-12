import type { CatalogBattery } from "../../features/catalog/battery-catalog";
import type { CatalogEsc } from "../../features/catalog/esc-catalog";
import type { CatalogFlightController } from "../../features/catalog/flight-controller-catalog";
import { checkBatteryFlightControllerCompatibility } from "../../features/compatibility/battery-flight-controller-compatibility";
import { checkEscFlightControllerCompatibility } from "../../features/compatibility/esc-flight-controller-compatibility";
import type { BuilderSelectionIds } from "./builder-battery-selection";

export const SELECT_BATTERY_BEFORE_FLIGHT_CONTROLLER_MESSAGE =
  "Sélectionne d’abord une batterie pour préparer la sélection du contrôleur de vol.";

export const SELECT_ESC_BEFORE_FLIGHT_CONTROLLER_MESSAGE =
  "Sélectionne d’abord un ESC pour afficher les contrôleurs de vol compatibles.";

export const NO_COMPATIBLE_FLIGHT_CONTROLLER_MESSAGE =
  "Aucun contrôleur de vol compatible avec cette batterie et cet ESC";

type FlightControllerStepState = {
  isDisabled: boolean;
  message: string | null;
  compatibleFlightControllers: CatalogFlightController[];
  selectedFlightController: CatalogFlightController | undefined;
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
  flightControllers,
}: {
  selectedBattery: CatalogBattery | undefined;
  selectedEsc: CatalogEsc | undefined;
  flightControllers: CatalogFlightController[];
}): CatalogFlightController[] {
  if (!selectedBattery || !selectedEsc) {
    return [];
  }

  return flightControllers.filter((flightController) => {
    const batteryResult = checkBatteryFlightControllerCompatibility(
      selectedBattery.specifications,
      flightController.specifications,
    );
    const escResult = checkEscFlightControllerCompatibility(
      selectedEsc.specifications,
      flightController.specifications,
    );

    return batteryResult.compatible && escResult.compatible;
  });
}

export function getFlightControllerStepState({
  selectedBattery,
  selectedEsc,
  flightControllers,
  selectedFlightControllerId,
}: {
  selectedBattery: CatalogBattery | undefined;
  selectedEsc: CatalogEsc | undefined;
  flightControllers: CatalogFlightController[];
  selectedFlightControllerId: string;
}): FlightControllerStepState {
  if (!selectedBattery) {
    return {
      isDisabled: true,
      message: SELECT_BATTERY_BEFORE_FLIGHT_CONTROLLER_MESSAGE,
      compatibleFlightControllers: [],
      selectedFlightController: undefined,
    };
  }

  if (!selectedEsc) {
    return {
      isDisabled: true,
      message: SELECT_ESC_BEFORE_FLIGHT_CONTROLLER_MESSAGE,
      compatibleFlightControllers: [],
      selectedFlightController: undefined,
    };
  }

  const compatibleFlightControllers = getCompatibleFlightControllers({
    selectedBattery,
    selectedEsc,
    flightControllers,
  });

  return {
    isDisabled: false,
    message:
      compatibleFlightControllers.length === 0
        ? NO_COMPATIBLE_FLIGHT_CONTROLLER_MESSAGE
        : null,
    compatibleFlightControllers,
    selectedFlightController: compatibleFlightControllers.find(
      (flightController) =>
        flightController.id === selectedFlightControllerId,
    ),
  };
}

export function updateSelectionAfterEscChange(
  selection: BuilderSelectionIds,
  escId: string,
): BuilderSelectionIds {
  return {
    ...selection,
    escId,
    flightControllerId: "",
  };
}

export function getFlightControllerSummaryValues(
  flightController: CatalogFlightController,
) {
  return {
    model: flightController.model,
    mcu: flightController.specifications.mcu,
    gyro: flightController.specifications.gyro,
    uartCount: String(flightController.specifications.uart_count),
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
