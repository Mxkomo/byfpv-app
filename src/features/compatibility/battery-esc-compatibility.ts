import type { BatterySpecifications } from "@/features/catalog/battery-specifications";
import type { EscSpecifications } from "@/features/catalog/esc-specifications";
import { findMissingCompatibilityFields } from "./compatibility-missing-data";
import type { CompatibilityCheckOutcome } from "./compatibility-verdict";

export const BATTERY_ESC_COMPATIBILITY_CODES = {
  fitsEscRange: "BATTERY_CELL_COUNT_FITS_ESC_RANGE",
  outsideEscRange: "BATTERY_CELL_COUNT_OUTSIDE_ESC_RANGE",
  missingData: "BATTERY_ESC_COMPATIBILITY_MISSING_DATA",
} as const;

type BatteryEscCompatibilityCode =
  (typeof BATTERY_ESC_COMPATIBILITY_CODES)[keyof typeof BATTERY_ESC_COMPATIBILITY_CODES];

/** `min_battery_cells`/`max_battery_cells` are required today, but every
 * other cell-range check in this engine defensively tolerates null (see
 * Priority 5 design in compatibility-verdict.ts) since AliExpress sourcing
 * gaps have already forced several previously-required fields to become
 * nullable after the fact (VTX battery range, FC uart_count...). Widened
 * independently of the catalog schema for the same reason. */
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

type BatteryEscCompatibilityContext = {
  code: BatteryEscCompatibilityCode;
  batteryCellCount: number | null;
  escMinBatteryCells: number | null;
  escMaxBatteryCells: number | null;
};

export type BatteryEscCompatibilityResult =
  CompatibilityCheckOutcome<BatteryEscCompatibilityContext>;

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
  battery: BatteryWithNullableCellCount,
  esc: EscWithNullableBatteryRange,
): BatteryEscCompatibilityResult {
  const batteryCellCount = battery.cell_count;
  const escMinBatteryCells = esc.min_battery_cells;
  const escMaxBatteryCells = esc.max_battery_cells;

  const missingFields = findMissingCompatibilityFields([
    { component: "battery", field: "cell_count", value: batteryCellCount },
    { component: "esc", field: "min_battery_cells", value: escMinBatteryCells },
    { component: "esc", field: "max_battery_cells", value: escMaxBatteryCells },
  ]);

  if (missingFields.length > 0) {
    return {
      verdict: "missing-data",
      compatible: false,
      code: BATTERY_ESC_COMPATIBILITY_CODES.missingData,
      message:
        "Le nombre de cellules de la batterie ou la plage acceptée par " +
        "l'ESC n'est pas renseigné : la compatibilité ne peut pas être vérifiée.",
      missingFields,
      batteryCellCount,
      escMinBatteryCells,
      escMaxBatteryCells,
    };
  }

  const cellCount = batteryCellCount as number;
  const minBatteryCells = escMinBatteryCells as number;
  const maxBatteryCells = escMaxBatteryCells as number;
  const escBatteryRange = formatCellRange(minBatteryCells, maxBatteryCells);

  if (minBatteryCells <= cellCount && cellCount <= maxBatteryCells) {
    return {
      verdict: "compatible",
      compatible: true,
      code: BATTERY_ESC_COMPATIBILITY_CODES.fitsEscRange,
      message: `La batterie ${formatCellCount(cellCount)} est compatible avec la plage ESC ${escBatteryRange}.`,
      batteryCellCount: cellCount,
      escMinBatteryCells: minBatteryCells,
      escMaxBatteryCells: maxBatteryCells,
    };
  }

  return {
    verdict: "incompatible",
    compatible: false,
    code: BATTERY_ESC_COMPATIBILITY_CODES.outsideEscRange,
    message: `La batterie ${formatCellCount(cellCount)} est hors plage pour cet ESC. Plage acceptée : ${escBatteryRange}.`,
    incompatibilityMessages: [
      `La batterie ${formatCellCount(cellCount)} est hors plage pour cet ESC. Plage acceptée : ${escBatteryRange}.`,
    ],
    batteryCellCount: cellCount,
    escMinBatteryCells: minBatteryCells,
    escMaxBatteryCells: maxBatteryCells,
  };
}
