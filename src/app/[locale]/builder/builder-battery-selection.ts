import type { CatalogBattery } from "../../../features/catalog/battery-catalog";
import type { CatalogMotor } from "../../../features/catalog/motor-catalog";
import {
  checkMotorBatteryCompatibility,
  type MotorBatteryCompatibilityResult,
} from "../../../features/compatibility/motor-battery-compatibility";
import {
  classifyCompatibilityResult,
  type CompatibilityStatus,
} from "./builder-compatibility-status";

export const BUILDER_SELECTION_STEPS = [
  "Frame",
  "Hélice",
  "Moteur",
  "Batterie",
  "ESC",
  "Contrôleur de vol",
  "Récepteur radio",
  "Émetteur vidéo",
  "Module GPS",
  "Buzzer",
  "Caméra FPV",
  "Antenne vidéo",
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
  fcEscStackId: string;
  escId: string;
  flightControllerId: string;
  radioReceiverId: string;
  videoTransmitterId: string;
  gpsModuleId: string;
  buzzerId: string;
  fpvCameraId: string;
  videoAntennaId: string;
  digitalVtxSystemId: string;
};

export type BuilderConfigurationCompletenessInput = {
  fcEscStackId: string;
  selectedFrame: unknown | null | undefined;
  selectedMotor: unknown | null | undefined;
  selectedPropeller: unknown | null | undefined;
  selectedBattery: unknown | null | undefined;
  selectedEsc: unknown | null | undefined;
  selectedFlightController: unknown | null | undefined;
  selectedRadioReceiver: unknown | null | undefined;
  selectedVideoTransmitter: unknown | null | undefined;
  selectedGpsModule: unknown | null | undefined;
  selectedBuzzer: unknown | null | undefined;
  selectedFpvCamera: unknown | null | undefined;
  selectedVideoAntenna: unknown | null | undefined;
};

export function isBuilderElectronicsGroupComplete(selection: Pick<
  BuilderSelectionIds,
  "fcEscStackId" | "escId" | "flightControllerId"
>) {
  return selection.fcEscStackId !== "" ||
    (selection.escId !== "" && selection.flightControllerId !== "");
}

export type BuilderConfigurationCompleteness = {
  isComplete: boolean;
  missingCompatibleComponents: string[];
};

// GPS et buzzer sont acceptés dans BuilderConfigurationCompletenessInput
// pour compatibilité, mais optionnels sur un build FPV : leur absence ne
// rend pas la configuration incomplète (voir RESULT_COMPONENT_ORDER,
// required: false, dans builder-result.ts), donc ils ne sont pas
// destructurés/utilisés ci-dessous.
export function getBuilderConfigurationCompleteness({
  selectedFrame,
  selectedMotor,
  selectedPropeller,
  selectedBattery,
  selectedEsc,
  selectedFlightController,
  selectedRadioReceiver,
  selectedVideoTransmitter,
  selectedFpvCamera,
  selectedVideoAntenna,
  fcEscStackId,
}: BuilderConfigurationCompletenessInput): BuilderConfigurationCompleteness {
  const electronicsComplete = isBuilderElectronicsGroupComplete({
    fcEscStackId,
    escId: selectedEsc ? "selected-esc" : "",
    flightControllerId: selectedFlightController ? "selected-flight-controller" : "",
  });
  const missingCompatibleComponents = [
    selectedFrame ? null : "une frame",
    selectedPropeller ? null : "une hélice",
    selectedMotor ? null : "un moteur",
    selectedBattery ? null : "une batterie compatible",
    electronicsComplete ? null : "un ensemble ESC + contrôleur de vol compatible",
    selectedRadioReceiver ? null : "un récepteur radio compatible",
    selectedVideoTransmitter ? null : "un émetteur vidéo compatible",
    selectedFpvCamera ? null : "une caméra FPV compatible",
    selectedVideoAntenna ? null : "une antenne vidéo compatible",
  ].filter((value): value is string => value !== null);

  return {
    isComplete: missingCompatibleComponents.length === 0,
    missingCompatibleComponents,
  };
}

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
  compatibilityStatus: CompatibilityStatus;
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
    const compatibilityStatus = classifyCompatibilityResult(compatibility);
    const isCompatible = compatibilityStatus !== "incompatible";

    return {
      battery,
      compatibility,
      compatibilityStatus,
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
    fcEscStackId: "",
    escId: "",
    flightControllerId: "",
    radioReceiverId: "",
    videoTransmitterId: "",
    gpsModuleId: "",
    buzzerId: "",
    fpvCameraId: "",
    videoAntennaId: "",
    digitalVtxSystemId: "",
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
    fcEscStackId: "",
    escId: "",
    flightControllerId: "",
    radioReceiverId: "",
    videoTransmitterId: "",
    gpsModuleId: "",
    buzzerId: "",
    fpvCameraId: "",
    videoAntennaId: "",
    digitalVtxSystemId: "",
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
    fcEscStackId: "",
    escId: "",
    flightControllerId: "",
    radioReceiverId: "",
    videoTransmitterId: "",
    gpsModuleId: "",
    buzzerId: "",
    fpvCameraId: "",
    videoAntennaId: "",
    digitalVtxSystemId: "",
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
