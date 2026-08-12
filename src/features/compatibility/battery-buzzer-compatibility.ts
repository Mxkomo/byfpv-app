import type { BatterySpecifications } from "@/features/catalog/battery-specifications";
import type { BuzzerSpecifications } from "@/features/catalog/buzzer-specifications";
import { findMissingCompatibilityFields } from "./compatibility-missing-data";
import type { CompatibilityMissingField } from "./compatibility-verdict";

export const BATTERY_BUZZER_COMPATIBILITY_CODES = {
  batteryCellCountWithinBuzzerRange:
    "BATTERY_CELL_COUNT_WITHIN_BUZZER_RANGE",
  batteryCellCountBelowBuzzerMinimum:
    "BATTERY_CELL_COUNT_BELOW_BUZZER_MINIMUM",
  batteryCellCountAboveBuzzerMaximum:
    "BATTERY_CELL_COUNT_ABOVE_BUZZER_MAXIMUM",
  missingData: "BATTERY_BUZZER_COMPATIBILITY_MISSING_DATA",
} as const;

type BatteryBuzzerCompatibilityBase = {
  message: string;
  batteryCellCount: number;
  buzzerMinBatteryCells: number | null;
  buzzerMaxBatteryCells: number | null;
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
    })
  | (BatteryBuzzerCompatibilityBase & {
      compatible: false;
      code: typeof BATTERY_BUZZER_COMPATIBILITY_CODES.missingData;
      missingFields: readonly CompatibilityMissingField[];
      incompatibilityMessages: [];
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

  const missingFields = findMissingCompatibilityFields([
    {
      component: "buzzer",
      field: "min_battery_cells",
      value: buzzerMinBatteryCells,
    },
    {
      component: "buzzer",
      field: "max_battery_cells",
      value: buzzerMaxBatteryCells,
    },
  ]);

  if (missingFields.length > 0) {
    return {
      compatible: false,
      code: BATTERY_BUZZER_COMPATIBILITY_CODES.missingData,
      message:
        "La plage de cellules batterie du buzzer n'est pas renseignée : la compatibilité ne peut pas être vérifiée.",
      batteryCellCount,
      buzzerMinBatteryCells,
      buzzerMaxBatteryCells,
      missingFields,
      incompatibilityMessages: [],
    };
  }

  const confirmedMinBatteryCells = buzzerMinBatteryCells as number;
  const confirmedMaxBatteryCells = buzzerMaxBatteryCells as number;

  const meetsMinimumCellCount =
    batteryCellCount >= confirmedMinBatteryCells;

  const doesNotExceedMaximumCellCount =
    batteryCellCount <= confirmedMaxBatteryCells;

  const compatible =
    meetsMinimumCellCount && doesNotExceedMaximumCellCount;

  const buzzerCellRange = formatCellRange(
    confirmedMinBatteryCells,
    confirmedMaxBatteryCells,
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
    const incompatibilityMessage = `La batterie ${formatCellCount(batteryCellCount)} est sous le minimum requis par le buzzer : ${formatCellCount(confirmedMinBatteryCells)}.`;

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

  const incompatibilityMessage = `La batterie ${formatCellCount(batteryCellCount)} dépasse le maximum supporté par le buzzer : ${formatCellCount(confirmedMaxBatteryCells)}.`;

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
