import type { BatterySpecifications } from "@/features/catalog/battery-specifications";
import type { BuzzerSpecifications } from "@/features/catalog/buzzer-specifications";

export const BATTERY_BUZZER_COMPATIBILITY_CODES = {
  batteryCellCountWithinBuzzerRange:
    "BATTERY_CELL_COUNT_WITHIN_BUZZER_RANGE",
  batteryCellCountBelowBuzzerMinimum:
    "BATTERY_CELL_COUNT_BELOW_BUZZER_MINIMUM",
  batteryCellCountAboveBuzzerMaximum:
    "BATTERY_CELL_COUNT_ABOVE_BUZZER_MAXIMUM",
} as const;

type BatteryBuzzerCompatibilityBase = {
  message: string;
  batteryCellCount: number;
  buzzerMinBatteryCells: number;
  buzzerMaxBatteryCells: number;
};

export type BatteryBuzzerCompatibilityResult =
  | (BatteryBuzzerCompatibilityBase & {
      compatible: true;
      code: typeof BATTERY_BUZZER_COMPATIBILITY_CODES.batteryCellCountWithinBuzzerRange;
      meetsMinimumCellCount: true;
      doesNotExceedMaximumCellCount: true;
      isWithinSupportedCellRange: true;
      incompatibilityMessages: [];
    })
  | (BatteryBuzzerCompatibilityBase & {
      compatible: false;
      code: typeof BATTERY_BUZZER_COMPATIBILITY_CODES.batteryCellCountBelowBuzzerMinimum;
      meetsMinimumCellCount: false;
      doesNotExceedMaximumCellCount: true;
      isWithinSupportedCellRange: false;
      incompatibilityMessages: [string];
    })
  | (BatteryBuzzerCompatibilityBase & {
      compatible: false;
      code: typeof BATTERY_BUZZER_COMPATIBILITY_CODES.batteryCellCountAboveBuzzerMaximum;
      meetsMinimumCellCount: true;
      doesNotExceedMaximumCellCount: false;
      isWithinSupportedCellRange: false;
      incompatibilityMessages: [string];
    });

function formatCellCount(cellCount: number) {
  return `${cellCount}S`;
}

function formatCellRange(minCellCount: number, maxCellCount: number) {
  return `${formatCellCount(minCellCount)}-${formatCellCount(maxCellCount)}`;
}

// Vérifie uniquement que le nombre de cellules batterie est dans la plage du buzzer.
// La capacité, la décharge, le connecteur, le poids batterie, le type de buzzer,
// l'alimentation, l'interface de commande, la batterie de secours, le niveau sonore,
// les alarmes, le montage et le poids du buzzer sont ignorés.
// Les entrées doivent déjà avoir été validées avec les schémas Zod du catalogue.
export function checkBatteryBuzzerCompatibility(
  battery: BatterySpecifications,
  buzzer: BuzzerSpecifications,
): BatteryBuzzerCompatibilityResult {
  const batteryCellCount = battery.cell_count;
  const buzzerMinBatteryCells = buzzer.min_battery_cells;
  const buzzerMaxBatteryCells = buzzer.max_battery_cells;

  const meetsMinimumCellCount =
    batteryCellCount >= buzzerMinBatteryCells;

  const doesNotExceedMaximumCellCount =
    batteryCellCount <= buzzerMaxBatteryCells;

  const compatible =
    meetsMinimumCellCount && doesNotExceedMaximumCellCount;

  const buzzerCellRange = formatCellRange(
    buzzerMinBatteryCells,
    buzzerMaxBatteryCells,
  );

  if (compatible) {
    return {
      compatible: true,
      code: BATTERY_BUZZER_COMPATIBILITY_CODES.batteryCellCountWithinBuzzerRange,
      message: `La batterie ${formatCellCount(batteryCellCount)} est compatible avec la plage buzzer ${buzzerCellRange}.`,
      batteryCellCount,
      buzzerMinBatteryCells,
      buzzerMaxBatteryCells,
      meetsMinimumCellCount: true,
      doesNotExceedMaximumCellCount: true,
      isWithinSupportedCellRange: true,
      incompatibilityMessages: [],
    };
  }

  if (!meetsMinimumCellCount) {
    const incompatibilityMessage = `La batterie ${formatCellCount(batteryCellCount)} est sous le minimum requis par le buzzer : ${formatCellCount(buzzerMinBatteryCells)}.`;

    return {
      compatible: false,
      code: BATTERY_BUZZER_COMPATIBILITY_CODES.batteryCellCountBelowBuzzerMinimum,
      message: incompatibilityMessage,
      batteryCellCount,
      buzzerMinBatteryCells,
      buzzerMaxBatteryCells,
      meetsMinimumCellCount: false,
      doesNotExceedMaximumCellCount: true,
      isWithinSupportedCellRange: false,
      incompatibilityMessages: [incompatibilityMessage],
    };
  }

  const incompatibilityMessage = `La batterie ${formatCellCount(batteryCellCount)} dépasse le maximum supporté par le buzzer : ${formatCellCount(buzzerMaxBatteryCells)}.`;

  return {
    compatible: false,
    code: BATTERY_BUZZER_COMPATIBILITY_CODES.batteryCellCountAboveBuzzerMaximum,
    message: incompatibilityMessage,
    batteryCellCount,
    buzzerMinBatteryCells,
    buzzerMaxBatteryCells,
    meetsMinimumCellCount: true,
    doesNotExceedMaximumCellCount: false,
    isWithinSupportedCellRange: false,
    incompatibilityMessages: [incompatibilityMessage],
  };
}
