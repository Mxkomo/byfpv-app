import type { BatterySpecifications } from "@/features/catalog/battery-specifications";
import type { EscSpecifications } from "@/features/catalog/esc-specifications";
import type { FlightControllerSpecifications } from "@/features/catalog/flight-controller-specifications";
import { findMissingCompatibilityFields } from "./compatibility-missing-data";
import type { CompatibilityCheckOutcome } from "./compatibility-verdict";

export const BATTERY_FC_ESC_STACK_COMPATIBILITY_CODES = {
  fitsBothRanges: "BATTERY_CELL_COUNT_FITS_STACK_FLIGHT_CONTROLLER_AND_ESC_RANGE",
  outsideFlightControllerRange:
    "BATTERY_CELL_COUNT_OUTSIDE_STACK_FLIGHT_CONTROLLER_RANGE",
  outsideEscRange: "BATTERY_CELL_COUNT_OUTSIDE_STACK_ESC_RANGE",
  outsideBothRanges:
    "BATTERY_CELL_COUNT_OUTSIDE_STACK_FLIGHT_CONTROLLER_AND_ESC_RANGE",
  missingData: "BATTERY_FC_ESC_STACK_COMPATIBILITY_MISSING_DATA",
} as const;

type BatteryFcEscStackCompatibilityCode =
  (typeof BATTERY_FC_ESC_STACK_COMPATIBILITY_CODES)[keyof typeof BATTERY_FC_ESC_STACK_COMPATIBILITY_CODES];

/** `min_battery_cells`/`max_battery_cells` are required today on both the
 * FC and ESC schemas, but every other cell-range check in this engine
 * defensively tolerates null (see Priority 5 design in
 * compatibility-verdict.ts) since AliExpress sourcing gaps have already
 * forced several previously-required fields to become nullable after the
 * fact. Widened independently of the catalog schema for the same reason. */
type FlightControllerWithNullableBatteryRange = Omit<
  FlightControllerSpecifications,
  "min_battery_cells" | "max_battery_cells"
> & {
  min_battery_cells: number | null;
  max_battery_cells: number | null;
};

type EscWithNullableBatteryRange = Omit<
  EscSpecifications,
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

type BatteryFcEscStackCompatibilityContext = {
  code: BatteryFcEscStackCompatibilityCode;
  batteryCellCount: number | null;
  flightControllerMinBatteryCells: number | null;
  flightControllerMaxBatteryCells: number | null;
  escMinBatteryCells: number | null;
  escMaxBatteryCells: number | null;
  fitsFlightControllerRange: boolean;
  fitsEscRange: boolean;
};

export type BatteryFcEscStackCompatibilityResult =
  CompatibilityCheckOutcome<BatteryFcEscStackCompatibilityContext>;

function formatCellCount(cellCount: number) {
  return `${cellCount}S`;
}

function formatCellRange(minCellCount: number, maxCellCount: number) {
  return `${formatCellCount(minCellCount)}-${formatCellCount(maxCellCount)}`;
}

// Vérifie uniquement que le nombre de cellules de la batterie est dans la
// plage acceptée par le FC ET par l'ESC embarqués dans la stack. Le motif
// de montage FC/ESC/bundle, le nombre de sorties moteur et la frame sont
// évalués séparément (voir fc-esc-stack-compatibility.ts).
// Les entrées doivent déjà avoir été validées avec les schémas Zod du catalogue.
export function checkBatteryFcEscStackCompatibility(
  battery: BatteryWithNullableCellCount,
  flightController: FlightControllerWithNullableBatteryRange,
  esc: EscWithNullableBatteryRange,
): BatteryFcEscStackCompatibilityResult {
  const batteryCellCount = battery.cell_count;
  const flightControllerMinBatteryCells = flightController.min_battery_cells;
  const flightControllerMaxBatteryCells = flightController.max_battery_cells;
  const escMinBatteryCells = esc.min_battery_cells;
  const escMaxBatteryCells = esc.max_battery_cells;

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
    { component: "esc", field: "min_battery_cells", value: escMinBatteryCells },
    { component: "esc", field: "max_battery_cells", value: escMaxBatteryCells },
  ]);

  if (missingFields.length > 0) {
    return {
      verdict: "missing-data",
      compatible: false,
      code: BATTERY_FC_ESC_STACK_COMPATIBILITY_CODES.missingData,
      message:
        "Le nombre de cellules de la batterie ou la plage acceptée par " +
        "le FC ou l'ESC de la stack n'est pas renseigné : la " +
        "compatibilité ne peut pas être vérifiée.",
      missingFields,
      batteryCellCount,
      flightControllerMinBatteryCells,
      flightControllerMaxBatteryCells,
      escMinBatteryCells,
      escMaxBatteryCells,
      fitsFlightControllerRange: false,
      fitsEscRange: false,
    };
  }

  const cellCount = batteryCellCount as number;
  const fcMin = flightControllerMinBatteryCells as number;
  const fcMax = flightControllerMaxBatteryCells as number;
  const escMin = escMinBatteryCells as number;
  const escMax = escMaxBatteryCells as number;

  const fitsFlightControllerRange = fcMin <= cellCount && cellCount <= fcMax;
  const fitsEscRange = escMin <= cellCount && cellCount <= escMax;

  const baseResult = {
    batteryCellCount: cellCount,
    flightControllerMinBatteryCells: fcMin,
    flightControllerMaxBatteryCells: fcMax,
    escMinBatteryCells: escMin,
    escMaxBatteryCells: escMax,
    fitsFlightControllerRange,
    fitsEscRange,
  };

  if (fitsFlightControllerRange && fitsEscRange) {
    return {
      ...baseResult,
      verdict: "compatible",
      compatible: true,
      code: BATTERY_FC_ESC_STACK_COMPATIBILITY_CODES.fitsBothRanges,
      message:
        `La batterie ${formatCellCount(cellCount)} est compatible avec la plage FC ${formatCellRange(fcMin, fcMax)} ` +
        `et la plage ESC ${formatCellRange(escMin, escMax)} de la stack.`,
    };
  }

  if (!fitsFlightControllerRange && !fitsEscRange) {
    const message =
      `La batterie ${formatCellCount(cellCount)} est hors plage pour le FC (${formatCellRange(fcMin, fcMax)}) ` +
      `et pour l'ESC (${formatCellRange(escMin, escMax)}) de la stack.`;

    return {
      ...baseResult,
      verdict: "incompatible",
      compatible: false,
      code: BATTERY_FC_ESC_STACK_COMPATIBILITY_CODES.outsideBothRanges,
      message,
      incompatibilityMessages: [message],
    };
  }

  if (!fitsFlightControllerRange) {
    const message = `La batterie ${formatCellCount(cellCount)} est hors plage pour le FC de la stack. Plage acceptée : ${formatCellRange(fcMin, fcMax)}.`;

    return {
      ...baseResult,
      verdict: "incompatible",
      compatible: false,
      code: BATTERY_FC_ESC_STACK_COMPATIBILITY_CODES.outsideFlightControllerRange,
      message,
      incompatibilityMessages: [message],
    };
  }

  const message = `La batterie ${formatCellCount(cellCount)} est hors plage pour l'ESC de la stack. Plage acceptée : ${formatCellRange(escMin, escMax)}.`;

  return {
    ...baseResult,
    verdict: "incompatible",
    compatible: false,
    code: BATTERY_FC_ESC_STACK_COMPATIBILITY_CODES.outsideEscRange,
    message,
    incompatibilityMessages: [message],
  };
}
