import type { CatalogBattery } from "../../features/catalog/battery-catalog";
import type { CatalogMotor } from "../../features/catalog/motor-catalog";
import { checkMotorBatteryCompatibility } from "../../features/compatibility/motor-battery-compatibility";

export const BUILDER_SELECTION_STEPS = [
  "Frame",
  "Hélice",
  "Moteur",
  "Batterie",
  "ESC",
  "Contrôleur de vol",
] as const;

export const SELECT_MOTOR_BEFORE_BATTERY_MESSAGE =
  "Sélectionne d’abord un moteur pour afficher les batteries compatibles.";

export const NO_COMPATIBLE_BATTERY_MESSAGE =
  "Aucune batterie compatible avec ce moteur";

export type BuilderSelectionIds = {
  frameId: string;
  propellerId: string;
  motorId: string;
  batteryId: string;
  escId: string;
  flightControllerId: string;
};

type BatteryStepState = {
  isDisabled: boolean;
  message: string | null;
  compatibleBatteries: CatalogBattery[];
  selectedBattery: CatalogBattery | undefined;
};

function formatCellCount(cellCount: number) {
  return `${cellCount}S`;
}

export function getCompatibleBatteriesForMotor(
  motor: CatalogMotor | undefined,
  batteries: CatalogBattery[],
): CatalogBattery[] {
  if (!motor) {
    return [];
  }

  return batteries.filter((battery) =>
    checkMotorBatteryCompatibility(
      motor.specifications,
      battery.specifications,
    ).compatible,
  );
}

export function getBatteryStepState({
  selectedMotor,
  batteries,
  selectedBatteryId,
}: {
  selectedMotor: CatalogMotor | undefined;
  batteries: CatalogBattery[];
  selectedBatteryId: string;
}): BatteryStepState {
  if (!selectedMotor) {
    return {
      isDisabled: true,
      message: SELECT_MOTOR_BEFORE_BATTERY_MESSAGE,
      compatibleBatteries: [],
      selectedBattery: undefined,
    };
  }

  const compatibleBatteries = getCompatibleBatteriesForMotor(
    selectedMotor,
    batteries,
  );

  return {
    isDisabled: false,
    message:
      compatibleBatteries.length === 0
        ? NO_COMPATIBLE_BATTERY_MESSAGE
        : null,
    compatibleBatteries,
    selectedBattery: compatibleBatteries.find(
      (battery) => battery.id === selectedBatteryId,
    ),
  };
}

export function updateSelectionAfterFrameChange(
  selection: BuilderSelectionIds,
  frameId: string,
): BuilderSelectionIds {
  return {
    ...selection,
    frameId,
    motorId: "",
    batteryId: "",
    escId: "",
    flightControllerId: "",
  };
}

export function updateSelectionAfterPropellerChange(
  selection: BuilderSelectionIds,
  propellerId: string,
): BuilderSelectionIds {
  return {
    ...selection,
    propellerId,
    motorId: "",
    batteryId: "",
    escId: "",
    flightControllerId: "",
  };
}

export function updateSelectionAfterMotorChange(
  selection: BuilderSelectionIds,
  motorId: string,
): BuilderSelectionIds {
  return {
    ...selection,
    motorId,
    batteryId: "",
    escId: "",
    flightControllerId: "",
  };
}

export function getBatterySummaryValues(battery: CatalogBattery) {
  return {
    model: battery.model,
    cellCount: formatCellCount(battery.specifications.cell_count),
    capacity: `${battery.specifications.capacity_mah} mAh`,
    connector: battery.specifications.connector_type,
  };
}
