import type { CatalogBattery } from "../../features/catalog/battery-catalog";
import type { CatalogMotor } from "../../features/catalog/motor-catalog";
import {
  checkMotorBatteryCompatibility,
  type MotorBatteryCompatibilityResult,
} from "../../features/compatibility/motor-battery-compatibility";

export const BUILDER_SELECTION_STEPS = [
  "Frame",
  "Hélice",
  "Moteur",
  "Batterie",
  "ESC",
  "Contrôleur de vol",
  "Récepteur radio",
  "Émetteur vidéo",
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
  radioReceiverId: string;
  videoTransmitterId: string;
};

type BatteryStepState = {
  isDisabled: boolean;
  message: string | null;
  batteryOptions: BatteryBuilderOption[];
  compatibleBatteries: CatalogBattery[];
  selectedBattery: CatalogBattery | undefined;
};

export type BatteryBuilderOption = {
  battery: CatalogBattery;
  compatibility: MotorBatteryCompatibilityResult;
  isCompatible: boolean;
  isDisabled: boolean;
};

function formatCellCount(cellCount: number) {
  return `${cellCount}S`;
}

export function getCompatibleBatteriesForMotor(
  motor: CatalogMotor | undefined,
  batteries: CatalogBattery[],
): CatalogBattery[] {
  return getBatteryBuilderOptions(motor, batteries)
    .filter((option) => option.isCompatible)
    .map((option) => option.battery);
}

export function getBatteryBuilderOptions(
  motor: CatalogMotor | undefined,
  batteries: CatalogBattery[],
): BatteryBuilderOption[] {
  if (!motor) {
    return [];
  }

  return batteries.map((battery) => {
    const compatibility = checkMotorBatteryCompatibility(
      motor.specifications,
      battery.specifications,
    );
    const isCompatible = compatibility.compatible;

    return {
      battery,
      compatibility,
      isCompatible,
      isDisabled: !isCompatible,
    };
  });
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
      batteryOptions: [],
      compatibleBatteries: [],
      selectedBattery: undefined,
    };
  }

  const batteryOptions = getBatteryBuilderOptions(
    selectedMotor,
    batteries,
  );
  const compatibleBatteries = batteryOptions
    .filter((option) => option.isCompatible)
    .map((option) => option.battery);

  return {
    isDisabled: false,
    message:
      compatibleBatteries.length === 0
        ? NO_COMPATIBLE_BATTERY_MESSAGE
        : null,
    batteryOptions,
    compatibleBatteries,
    selectedBattery: batteryOptions.find(
      (option) =>
        option.isCompatible && option.battery.id === selectedBatteryId,
    )?.battery,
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
    radioReceiverId: "",
    videoTransmitterId: "",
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
    radioReceiverId: "",
    videoTransmitterId: "",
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
    radioReceiverId: "",
    videoTransmitterId: "",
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
