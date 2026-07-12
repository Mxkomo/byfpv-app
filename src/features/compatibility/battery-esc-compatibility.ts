import type { BatterySpecifications } from "@/features/catalog/battery-specifications";
import type { EscSpecifications } from "@/features/catalog/esc-specifications";

export const BATTERY_ESC_COMPATIBILITY_CODES = {
  fitsEscRange: "BATTERY_CELL_COUNT_FITS_ESC_RANGE",
  outsideEscRange: "BATTERY_CELL_COUNT_OUTSIDE_ESC_RANGE",
} as const;

type BatteryEscCompatibilityCode =
  (typeof BATTERY_ESC_COMPATIBILITY_CODES)[keyof typeof BATTERY_ESC_COMPATIBILITY_CODES];

type BatteryEscCompatibilityBase = {
  code: BatteryEscCompatibilityCode;
  message: string;
  batteryCellCount: number;
  escMinBatteryCells: number;
  escMaxBatteryCells: number;
};

export type BatteryEscCompatibilityResult =
  | (BatteryEscCompatibilityBase & {
      compatible: true;
      code: typeof BATTERY_ESC_COMPATIBILITY_CODES.fitsEscRange;
    })
  | (BatteryEscCompatibilityBase & {
      compatible: false;
      code: typeof BATTERY_ESC_COMPATIBILITY_CODES.outsideEscRange;
    });

function formatCellCount(cellCount: number) {
  return `${cellCount}S`;
}

function formatCellRange(minCellCount: number, maxCellCount: number) {
  return `${formatCellCount(minCellCount)}-${formatCellCount(maxCellCount)}`;
}

// Vérifie uniquement que le nombre de cellules de la batterie est dans la plage ESC.
// Le connecteur, la capacité, les taux de décharge, le courant de l'ESC, le firmware,
// le motif de montage, le poids, la chimie, le moteur et la frame seront évalués séparément.
// Les entrées doivent déjà avoir été validées avec les schémas Zod du catalogue.
export function checkBatteryEscCompatibility(
  battery: BatterySpecifications,
  esc: EscSpecifications,
): BatteryEscCompatibilityResult {
  const batteryCellCount = battery.cell_count;
  const escMinBatteryCells = esc.min_battery_cells;
  const escMaxBatteryCells = esc.max_battery_cells;
  const escBatteryRange = formatCellRange(
    escMinBatteryCells,
    escMaxBatteryCells,
  );

  if (
    escMinBatteryCells <= batteryCellCount &&
    batteryCellCount <= escMaxBatteryCells
  ) {
    return {
      compatible: true,
      code: BATTERY_ESC_COMPATIBILITY_CODES.fitsEscRange,
      message: `La batterie ${formatCellCount(batteryCellCount)} est compatible avec la plage ESC ${escBatteryRange}.`,
      batteryCellCount,
      escMinBatteryCells,
      escMaxBatteryCells,
    };
  }

  return {
    compatible: false,
    code: BATTERY_ESC_COMPATIBILITY_CODES.outsideEscRange,
    message: `La batterie ${formatCellCount(batteryCellCount)} est hors plage pour cet ESC. Plage acceptée : ${escBatteryRange}.`,
    batteryCellCount,
    escMinBatteryCells,
    escMaxBatteryCells,
  };
}
