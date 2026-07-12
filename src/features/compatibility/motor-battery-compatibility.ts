import type { BatterySpecifications } from "@/features/catalog/battery-specifications";
import type { MotorSpecifications } from "@/features/catalog/motor-specifications";

export const MOTOR_BATTERY_COMPATIBILITY_CODES = {
  fitsMotorRange: "BATTERY_CELL_COUNT_FITS_MOTOR_RANGE",
  outsideMotorRange: "BATTERY_CELL_COUNT_OUTSIDE_MOTOR_RANGE",
} as const;

type MotorBatteryCompatibilityCode =
  (typeof MOTOR_BATTERY_COMPATIBILITY_CODES)[keyof typeof MOTOR_BATTERY_COMPATIBILITY_CODES];

type MotorBatteryCompatibilityBase = {
  code: MotorBatteryCompatibilityCode;
  message: string;
  batteryCellCount: number;
  motorMinBatteryCells: number;
  motorMaxBatteryCells: number;
};

export type MotorBatteryCompatibilityResult =
  | (MotorBatteryCompatibilityBase & {
      compatible: true;
      code: typeof MOTOR_BATTERY_COMPATIBILITY_CODES.fitsMotorRange;
    })
  | (MotorBatteryCompatibilityBase & {
      compatible: false;
      code: typeof MOTOR_BATTERY_COMPATIBILITY_CODES.outsideMotorRange;
    });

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
  motor: MotorSpecifications,
  battery: BatterySpecifications,
): MotorBatteryCompatibilityResult {
  const batteryCellCount = battery.cell_count;
  const motorMinBatteryCells = motor.min_battery_cells;
  const motorMaxBatteryCells = motor.max_battery_cells;
  const motorBatteryRange = formatCellRange(
    motorMinBatteryCells,
    motorMaxBatteryCells,
  );

  if (
    motorMinBatteryCells <= batteryCellCount &&
    batteryCellCount <= motorMaxBatteryCells
  ) {
    return {
      compatible: true,
      code: MOTOR_BATTERY_COMPATIBILITY_CODES.fitsMotorRange,
      message: `La batterie ${formatCellCount(batteryCellCount)} est compatible avec la plage moteur ${motorBatteryRange}.`,
      batteryCellCount,
      motorMinBatteryCells,
      motorMaxBatteryCells,
    };
  }

  return {
    compatible: false,
    code: MOTOR_BATTERY_COMPATIBILITY_CODES.outsideMotorRange,
    message: `La batterie ${formatCellCount(batteryCellCount)} est hors plage pour ce moteur. Plage acceptée : ${motorBatteryRange}.`,
    batteryCellCount,
    motorMinBatteryCells,
    motorMaxBatteryCells,
  };
}
