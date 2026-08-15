import type { BatterySpecifications } from "@/features/catalog/battery-specifications";
import type { FlightControllerSpecifications } from "@/features/catalog/flight-controller-specifications";
import { findMissingCompatibilityFields } from "./compatibility-missing-data";
import type { CompatibilityCheckOutcome } from "./compatibility-verdict";

export const BATTERY_FLIGHT_CONTROLLER_COMPATIBILITY_CODES = {
  fitsFlightControllerRange:
    "BATTERY_CELL_COUNT_FITS_FLIGHT_CONTROLLER_RANGE",
  outsideFlightControllerRange:
    "BATTERY_CELL_COUNT_OUTSIDE_FLIGHT_CONTROLLER_RANGE",
  missingData: "BATTERY_FLIGHT_CONTROLLER_COMPATIBILITY_MISSING_DATA",
} as const;

type BatteryFlightControllerCompatibilityCode =
  (typeof BATTERY_FLIGHT_CONTROLLER_COMPATIBILITY_CODES)[keyof typeof BATTERY_FLIGHT_CONTROLLER_COMPATIBILITY_CODES];

/** `min_battery_cells`/`max_battery_cells` are required today, but every
 * other cell-range check in this engine defensively tolerates null (see
 * Priority 5 design in compatibility-verdict.ts) since AliExpress sourcing
 * gaps have already forced several previously-required fields to become
 * nullable after the fact (VTX battery range, FC uart_count...). Widened
 * independently of the catalog schema for the same reason. */
type FlightControllerWithNullableBatteryRange = Omit<
  FlightControllerSpecifications,
  "min_battery_cells" | "max_battery_cells"
> & {
  min_battery_cells: number | null;
  max_battery_cells: number | null;
};

type BatteryWithNullableCellCount = Omit<
  BatterySpecifications,
  "cell_count"
> & {
  cell_count: number | null;
};

type BatteryFlightControllerCompatibilityContext = {
  code: BatteryFlightControllerCompatibilityCode;
  batteryCellCount: number | null;
  flightControllerMinBatteryCells: number | null;
  flightControllerMaxBatteryCells: number | null;
};

export type BatteryFlightControllerCompatibilityResult =
  CompatibilityCheckOutcome<BatteryFlightControllerCompatibilityContext>;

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
  battery: BatteryWithNullableCellCount,
  flightController: FlightControllerWithNullableBatteryRange,
): BatteryFlightControllerCompatibilityResult {
  const batteryCellCount = battery.cell_count;
  const flightControllerMinBatteryCells =
    flightController.min_battery_cells;
  const flightControllerMaxBatteryCells =
    flightController.max_battery_cells;

  const missingFields = findMissingCompatibilityFields([
    { component: "battery", field: "cell_count", value: batteryCellCount },
    {
      component: "flightController",
      field: "min_battery_cells",
      value: flightControllerMinBatteryCells,
    },
    {
      component: "flightController",
      field: "max_battery_cells",
      value: flightControllerMaxBatteryCells,
    },
  ]);

  if (missingFields.length > 0) {
    return {
      verdict: "missing-data",
      compatible: false,
      code: BATTERY_FLIGHT_CONTROLLER_COMPATIBILITY_CODES.missingData,
      message:
        "Le nombre de cellules de la batterie ou la plage acceptée par " +
        "le contrôleur de vol n'est pas renseigné : la compatibilité ne " +
        "peut pas être vérifiée.",
      missingFields,
      batteryCellCount,
      flightControllerMinBatteryCells,
      flightControllerMaxBatteryCells,
    };
  }

  const cellCount = batteryCellCount as number;
  const minBatteryCells = flightControllerMinBatteryCells as number;
  const maxBatteryCells = flightControllerMaxBatteryCells as number;
  const flightControllerBatteryRange = formatCellRange(
    minBatteryCells,
    maxBatteryCells,
  );

  if (minBatteryCells <= cellCount && cellCount <= maxBatteryCells) {
    return {
      verdict: "compatible",
      compatible: true,
      code: BATTERY_FLIGHT_CONTROLLER_COMPATIBILITY_CODES.fitsFlightControllerRange,
      message: `La batterie ${formatCellCount(cellCount)} est compatible avec la plage du contrôleur de vol ${flightControllerBatteryRange}.`,
      batteryCellCount: cellCount,
      flightControllerMinBatteryCells: minBatteryCells,
      flightControllerMaxBatteryCells: maxBatteryCells,
    };
  }

  return {
    verdict: "incompatible",
    compatible: false,
    code: BATTERY_FLIGHT_CONTROLLER_COMPATIBILITY_CODES.outsideFlightControllerRange,
    message: `La batterie ${formatCellCount(cellCount)} est hors plage pour ce contrôleur de vol. Plage acceptée : ${flightControllerBatteryRange}.`,
    incompatibilityMessages: [
      `La batterie ${formatCellCount(cellCount)} est hors plage pour ce contrôleur de vol. Plage acceptée : ${flightControllerBatteryRange}.`,
    ],
    batteryCellCount: cellCount,
    flightControllerMinBatteryCells: minBatteryCells,
    flightControllerMaxBatteryCells: maxBatteryCells,
  };
}
