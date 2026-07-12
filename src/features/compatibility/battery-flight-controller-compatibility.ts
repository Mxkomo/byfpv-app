import type { BatterySpecifications } from "@/features/catalog/battery-specifications";
import type { FlightControllerSpecifications } from "@/features/catalog/flight-controller-specifications";

export const BATTERY_FLIGHT_CONTROLLER_COMPATIBILITY_CODES = {
  fitsFlightControllerRange:
    "BATTERY_CELL_COUNT_FITS_FLIGHT_CONTROLLER_RANGE",
  outsideFlightControllerRange:
    "BATTERY_CELL_COUNT_OUTSIDE_FLIGHT_CONTROLLER_RANGE",
} as const;

type BatteryFlightControllerCompatibilityCode =
  (typeof BATTERY_FLIGHT_CONTROLLER_COMPATIBILITY_CODES)[keyof typeof BATTERY_FLIGHT_CONTROLLER_COMPATIBILITY_CODES];

type BatteryFlightControllerCompatibilityBase = {
  code: BatteryFlightControllerCompatibilityCode;
  message: string;
  batteryCellCount: number;
  flightControllerMinBatteryCells: number;
  flightControllerMaxBatteryCells: number;
};

export type BatteryFlightControllerCompatibilityResult =
  | (BatteryFlightControllerCompatibilityBase & {
      compatible: true;
      code: typeof BATTERY_FLIGHT_CONTROLLER_COMPATIBILITY_CODES.fitsFlightControllerRange;
    })
  | (BatteryFlightControllerCompatibilityBase & {
      compatible: false;
      code: typeof BATTERY_FLIGHT_CONTROLLER_COMPATIBILITY_CODES.outsideFlightControllerRange;
    });

function formatCellCount(cellCount: number) {
  return `${cellCount}S`;
}

function formatCellRange(minCellCount: number, maxCellCount: number) {
  return `${formatCellCount(minCellCount)}-${formatCellCount(maxCellCount)}`;
}

// Vérifie uniquement que le nombre de cellules de la batterie est dans la plage FC.
// La capacité, les connecteurs, la décharge, le montage, les sorties moteur, le MCU,
// le gyroscope, le firmware, les UART, l'OSD, le baromètre et le poids sont ignorés.
// Les entrées doivent déjà avoir été validées avec les schémas Zod du catalogue.
export function checkBatteryFlightControllerCompatibility(
  battery: BatterySpecifications,
  flightController: FlightControllerSpecifications,
): BatteryFlightControllerCompatibilityResult {
  const batteryCellCount = battery.cell_count;
  const flightControllerMinBatteryCells =
    flightController.min_battery_cells;
  const flightControllerMaxBatteryCells =
    flightController.max_battery_cells;
  const flightControllerBatteryRange = formatCellRange(
    flightControllerMinBatteryCells,
    flightControllerMaxBatteryCells,
  );

  if (
    flightControllerMinBatteryCells <= batteryCellCount &&
    batteryCellCount <= flightControllerMaxBatteryCells
  ) {
    return {
      compatible: true,
      code: BATTERY_FLIGHT_CONTROLLER_COMPATIBILITY_CODES.fitsFlightControllerRange,
      message: `La batterie ${formatCellCount(batteryCellCount)} est compatible avec la plage du contrôleur de vol ${flightControllerBatteryRange}.`,
      batteryCellCount,
      flightControllerMinBatteryCells,
      flightControllerMaxBatteryCells,
    };
  }

  return {
    compatible: false,
    code: BATTERY_FLIGHT_CONTROLLER_COMPATIBILITY_CODES.outsideFlightControllerRange,
    message: `La batterie ${formatCellCount(batteryCellCount)} est hors plage pour ce contrôleur de vol. Plage acceptée : ${flightControllerBatteryRange}.`,
    batteryCellCount,
    flightControllerMinBatteryCells,
    flightControllerMaxBatteryCells,
  };
}
