import type { CatalogBattery } from "../../../features/catalog/battery-catalog";
import type { CatalogBuzzer } from "../../../features/catalog/buzzer-catalog";
import {
  checkBatteryBuzzerCompatibility,
  type BatteryBuzzerCompatibilityResult,
} from "../../../features/compatibility/battery-buzzer-compatibility";
import type { BuilderSelectionIds } from "./builder-battery-selection";
import {
  classifyCompatibilityResult,
  type CompatibilityStatus,
} from "./builder-compatibility-status";
import {
  resolveCompatibilityDisplayMessages,
  type CompatTranslator,
} from "../../../features/compatibility/resolve-compatibility-message";

export const SELECT_BATTERY_BEFORE_BUZZER_MESSAGE =
  "Sélectionne d’abord une batterie pour afficher les buzzers compatibles.";

export const NO_COMPATIBLE_BUZZER_MESSAGE =
  "Aucun buzzer compatible avec le nombre de cellules de cette batterie";

export type BuzzerBuilderOption = {
  buzzer: CatalogBuzzer;
  compatibility: BatteryBuzzerCompatibilityResult;
  compatibilityStatus: CompatibilityStatus;
  isCompatible: boolean;
  isDisabled: boolean;
  incompatibilityMessages: string[];
};

type BuzzerStepState = {
  isDisabled: boolean;
  message: string | null;
  buzzerOptions: BuzzerBuilderOption[];
  compatibleBuzzers: CatalogBuzzer[];
  selectedBuzzer: CatalogBuzzer | undefined;
};

export type BuilderBatteryBuzzerCompatibilityResult = {
  name: "Batterie - Buzzer";
  result: BatteryBuzzerCompatibilityResult;
};

function formatCellRange(
  minCellCount: number | null,
  maxCellCount: number | null,
) {
  return minCellCount === null || maxCellCount === null
    ? "Non communiqué"
    : `${minCellCount}–${maxCellCount}S`;
}

export function getBuzzerBuilderOptions(
  selectedBattery: CatalogBattery | undefined,
  buzzers: CatalogBuzzer[],
  t: CompatTranslator,
): BuzzerBuilderOption[] {
  if (!selectedBattery) {
    return [];
  }

  return buzzers.map((buzzer) => {
    const compatibility = checkBatteryBuzzerCompatibility(
      selectedBattery.specifications,
      buzzer.specifications,
    );
    const compatibilityStatus = classifyCompatibilityResult(compatibility);
    const isCompatible = compatibilityStatus !== "incompatible";

    return {
      buzzer,
      compatibility,
      compatibilityStatus,
      isCompatible,
      isDisabled: !isCompatible,
      incompatibilityMessages: resolveCompatibilityDisplayMessages(
        t,
        compatibility,
        compatibilityStatus,
      ),
    };
  });
}

export function getCompatibleBuzzersForBattery(
  selectedBattery: CatalogBattery | undefined,
  buzzers: CatalogBuzzer[],
  t: CompatTranslator,
): CatalogBuzzer[] {
  return getBuzzerBuilderOptions(selectedBattery, buzzers, t)
    .filter((option) => option.isCompatible)
    .map((option) => option.buzzer);
}

export function getBuzzerStepState({
  selectedBattery,
  buzzers,
  selectedBuzzerId,
  t,
}: {
  selectedBattery: CatalogBattery | undefined;
  buzzers: CatalogBuzzer[];
  selectedBuzzerId: string;
  t: CompatTranslator;
}): BuzzerStepState {
  if (!selectedBattery) {
    return {
      isDisabled: true,
      message: SELECT_BATTERY_BEFORE_BUZZER_MESSAGE,
      buzzerOptions: [],
      compatibleBuzzers: [],
      selectedBuzzer: undefined,
    };
  }

  const buzzerOptions = getBuzzerBuilderOptions(selectedBattery, buzzers, t);
  const compatibleBuzzers = buzzerOptions
    .filter((option) => option.isCompatible)
    .map((option) => option.buzzer);

  return {
    isDisabled: false,
    message:
      compatibleBuzzers.length === 0 ? NO_COMPATIBLE_BUZZER_MESSAGE : null,
    buzzerOptions,
    compatibleBuzzers,
    selectedBuzzer: buzzerOptions.find(
      (option) =>
        option.isCompatible && option.buzzer.id === selectedBuzzerId,
    )?.buzzer,
  };
}

export function updateSelectionAfterBuzzerChange(
  selection: BuilderSelectionIds,
  buzzerId: string,
): BuilderSelectionIds {
  return {
    ...selection,
    buzzerId,
  };
}

export function getBuzzerSummaryValues(buzzer: CatalogBuzzer) {
  return {
    model: buzzer.model,
    type: buzzer.specifications.buzzer_type,
    powerSource: buzzer.specifications.power_source,
    batteryRange: formatCellRange(
      buzzer.specifications.min_battery_cells,
      buzzer.specifications.max_battery_cells,
    ),
    controlInterface:
      buzzer.specifications.control_interface ?? "Non communiqué",
    selfPowered: buzzer.specifications.self_powered ? "Oui" : "Non",
    backupCapacity:
      buzzer.specifications.backup_battery_capacity_mah === null
        ? "Non communiqué"
        : `${buzzer.specifications.backup_battery_capacity_mah} mAh`,
    backupRuntime:
      buzzer.specifications.backup_runtime_minutes === null
        ? "Non communiqué"
        : `${buzzer.specifications.backup_runtime_minutes} min`,
    soundLevel:
      buzzer.specifications.sound_level_db === null
        ? "Non communiqué"
        : `${buzzer.specifications.sound_level_db} dB`,
    lostModelAlarm:
      buzzer.specifications.lost_model_alarm_supported === null
        ? "Non communiqué"
        : buzzer.specifications.lost_model_alarm_supported
          ? "Oui"
          : "Non",
    lowVoltageAlarm:
      buzzer.specifications.low_voltage_alarm_supported === null
        ? "Non communiqué"
        : buzzer.specifications.low_voltage_alarm_supported
          ? "Oui"
          : "Non",
    mountingStyle: buzzer.specifications.mounting_style ?? "Non communiqué",
    weight:
      buzzer.specifications.buzzer_weight_grams === null
        ? "Non communiqué"
        : `${buzzer.specifications.buzzer_weight_grams} g`,
  };
}

export function getBatteryBuzzerCompatibilityResult({
  selectedBattery,
  selectedBuzzer,
}: {
  selectedBattery: CatalogBattery | undefined;
  selectedBuzzer: CatalogBuzzer | undefined;
}): BuilderBatteryBuzzerCompatibilityResult | null {
  if (!selectedBattery || !selectedBuzzer) {
    return null;
  }

  return {
    name: "Batterie - Buzzer",
    result: checkBatteryBuzzerCompatibility(
      selectedBattery.specifications,
      selectedBuzzer.specifications,
    ),
  };
}
