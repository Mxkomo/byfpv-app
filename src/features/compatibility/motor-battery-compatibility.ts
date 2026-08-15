import type { BatterySpecifications } from "@/features/catalog/battery-specifications";
import type { MotorSpecifications } from "@/features/catalog/motor-specifications";
import { findMissingCompatibilityFields } from "./compatibility-missing-data";
import type { CompatibilityCheckOutcome } from "./compatibility-verdict";

export const MOTOR_BATTERY_COMPATIBILITY_CODES = {
  fitsMotorRange: "BATTERY_CELL_COUNT_FITS_MOTOR_RANGE",
  outsideMotorRange: "BATTERY_CELL_COUNT_OUTSIDE_MOTOR_RANGE",
  missingData: "MOTOR_BATTERY_COMPATIBILITY_MISSING_DATA",
} as const;

type MotorBatteryCompatibilityCode =
  (typeof MOTOR_BATTERY_COMPATIBILITY_CODES)[keyof typeof MOTOR_BATTERY_COMPATIBILITY_CODES];

/** `min_battery_cells`/`max_battery_cells` are required today, but every
 * other cell-range check in this engine defensively tolerates null (see
 * Priority 5 design in compatibility-verdict.ts) since AliExpress sourcing
 * gaps have already forced several previously-required fields to become
 * nullable after the fact (VTX battery range, FC uart_count...). Widened
 * independently of the catalog schema for the same reason. */
type MotorWithNullableBatteryRange = Omit<
  MotorSpecifications,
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

type MotorBatteryCompatibilityContext = {
  code: MotorBatteryCompatibilityCode;
  batteryCellCount: number | null;
  motorMinBatteryCells: number | null;
  motorMaxBatteryCells: number | null;
};

export type MotorBatteryCompatibilityResult =
  CompatibilityCheckOutcome<MotorBatteryCompatibilityContext>;

function formatCellCount(cellCount: number) {
  return `${cellCount}S`;
}

function formatCellRange(minCellCount: number, maxCellCount: number) {
  return `${formatCellCount(minCellCount)}-${formatCellCount(maxCellCount)}`;
}

// Vérifie uniquement que le nombre de cellules de la batterie est dans la plage moteur.
// La capacité, la décharge, le connecteur, la chimie, le poids, le KV, le stator,
// le montage d'hélice et la compatibilité avec la frame seront évalués séparément.
// Les entrées doivent déjà avoir été validées avec les schémas Zod du catalogue.
export function checkMotorBatteryCompatibility(
  motor: MotorWithNullableBatteryRange,
  battery: BatteryWithNullableCellCount,
): MotorBatteryCompatibilityResult {
  const batteryCellCount = battery.cell_count;
  const motorMinBatteryCells = motor.min_battery_cells;
  const motorMaxBatteryCells = motor.max_battery_cells;

  const missingFields = findMissingCompatibilityFields([
    { component: "battery", field: "cell_count", value: batteryCellCount },
    {
      component: "motor",
      field: "min_battery_cells",
      value: motorMinBatteryCells,
    },
    {
      component: "motor",
      field: "max_battery_cells",
      value: motorMaxBatteryCells,
    },
  ]);

  if (missingFields.length > 0) {
    return {
      verdict: "missing-data",
      compatible: false,
      code: MOTOR_BATTERY_COMPATIBILITY_CODES.missingData,
      message:
        "Le nombre de cellules de la batterie ou la plage acceptée par " +
        "le moteur n'est pas renseigné : la compatibilité ne peut pas être vérifiée.",
      missingFields,
      batteryCellCount,
      motorMinBatteryCells,
      motorMaxBatteryCells,
    };
  }

  const cellCount = batteryCellCount as number;
  const minBatteryCells = motorMinBatteryCells as number;
  const maxBatteryCells = motorMaxBatteryCells as number;
  const motorBatteryRange = formatCellRange(minBatteryCells, maxBatteryCells);

  if (minBatteryCells <= cellCount && cellCount <= maxBatteryCells) {
    return {
      verdict: "compatible",
      compatible: true,
      code: MOTOR_BATTERY_COMPATIBILITY_CODES.fitsMotorRange,
      message: `La batterie ${formatCellCount(cellCount)} est compatible avec la plage moteur ${motorBatteryRange}.`,
      batteryCellCount: cellCount,
      motorMinBatteryCells: minBatteryCells,
      motorMaxBatteryCells: maxBatteryCells,
    };
  }

  return {
    verdict: "incompatible",
    compatible: false,
    code: MOTOR_BATTERY_COMPATIBILITY_CODES.outsideMotorRange,
    message: `La batterie ${formatCellCount(cellCount)} est hors plage pour ce moteur. Plage acceptée : ${motorBatteryRange}.`,
    incompatibilityMessages: [
      `La batterie ${formatCellCount(cellCount)} est hors plage pour ce moteur. Plage acceptée : ${motorBatteryRange}.`,
    ],
    batteryCellCount: cellCount,
    motorMinBatteryCells: minBatteryCells,
    motorMaxBatteryCells: maxBatteryCells,
  };
}
