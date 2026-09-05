import type { CatalogFlightController } from "../../../features/catalog/flight-controller-catalog";
import type { CatalogGpsModule } from "../../../features/catalog/gps-module-catalog";
import type { CatalogRadioReceiver } from "../../../features/catalog/radio-receiver-catalog";
import type { CatalogVideoTransmitter } from "../../../features/catalog/video-transmitter-catalog";
import {
  checkFlightControllerRadioReceiverVideoTransmitterCompatibility,
  type FlightControllerRadioReceiverVideoTransmitterCompatibilityResult,
} from "../../../features/compatibility/flight-controller-radio-receiver-video-transmitter-compatibility";
import {
  checkFlightControllerRadioReceiverVideoTransmitterGpsModuleCompatibility,
  type FlightControllerRadioReceiverVideoTransmitterGpsModuleCompatibilityResult,
} from "../../../features/compatibility/flight-controller-radio-receiver-video-transmitter-gps-module-compatibility";
import type { BuilderSelectionIds } from "./builder-battery-selection";
import {
  classifyCompatibilityResult,
  type CompatibilityStatus,
} from "./builder-compatibility-status";
import {
  resolveCompatibilityDisplayMessages,
  type CompatTranslator,
} from "../../../features/compatibility/resolve-compatibility-message";

export const SELECT_REQUIRED_COMPONENTS_BEFORE_GPS_MODULE_MESSAGE =
  "Sélectionne d’abord un contrôleur de vol, un récepteur radio et un émetteur vidéo pour afficher les modules GPS compatibles.";

export const NO_COMPATIBLE_GPS_MODULE_MESSAGE =
  "Aucun module GPS compatible avec le budget UART de cette configuration";

export type GpsModuleBuilderOption = {
  gpsModule: CatalogGpsModule;
  compatibility: FlightControllerRadioReceiverVideoTransmitterGpsModuleCompatibilityResult;
  compatibilityStatus: CompatibilityStatus;
  isCompatible: boolean;
  isDisabled: boolean;
  incompatibilityMessages: string[];
};

type GpsModuleStepState = {
  isDisabled: boolean;
  message: string | null;
  gpsModuleOptions: GpsModuleBuilderOption[];
  compatibleGpsModules: CatalogGpsModule[];
  selectedGpsModule: CatalogGpsModule | undefined;
};

export type BuilderUartBudgetCompatibilityResult =
  | {
      name: "Contrôleur de vol - Récepteur radio - Émetteur vidéo";
      result: FlightControllerRadioReceiverVideoTransmitterCompatibilityResult;
    }
  | {
      name: "Contrôleur de vol - Récepteur radio - Émetteur vidéo - Module GPS";
      result: FlightControllerRadioReceiverVideoTransmitterGpsModuleCompatibilityResult;
    };

function formatVoltageRange(minVolts: number, maxVolts: number) {
  return `${minVolts}–${maxVolts} V`;
}

function formatUartCount(count: number) {
  return `${count} UART`;
}

export function getGpsModuleBuilderOptions({
  selectedFlightController,
  selectedRadioReceiver,
  selectedVideoTransmitter,
  gpsModules,
  t,
}: {
  selectedFlightController: Pick<CatalogFlightController, "specifications"> | undefined;
  selectedRadioReceiver: CatalogRadioReceiver | undefined;
  selectedVideoTransmitter: CatalogVideoTransmitter | undefined;
  gpsModules: CatalogGpsModule[];
  t: CompatTranslator;
}): GpsModuleBuilderOption[] {
  if (
    !selectedFlightController ||
    !selectedRadioReceiver ||
    !selectedVideoTransmitter
  ) {
    return [];
  }

  return gpsModules.map((gpsModule) => {
    const compatibility =
      checkFlightControllerRadioReceiverVideoTransmitterGpsModuleCompatibility(
        selectedFlightController.specifications,
        selectedRadioReceiver.specifications,
        selectedVideoTransmitter.specifications,
        gpsModule.specifications,
      );
    const compatibilityStatus = classifyCompatibilityResult(compatibility);
    const isCompatible = compatibilityStatus !== "incompatible";

    return {
      gpsModule,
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

export function getCompatibleGpsModules({
  selectedFlightController,
  selectedRadioReceiver,
  selectedVideoTransmitter,
  gpsModules,
  t,
}: {
  selectedFlightController: Pick<CatalogFlightController, "specifications"> | undefined;
  selectedRadioReceiver: CatalogRadioReceiver | undefined;
  selectedVideoTransmitter: CatalogVideoTransmitter | undefined;
  gpsModules: CatalogGpsModule[];
  t: CompatTranslator;
}): CatalogGpsModule[] {
  return getGpsModuleBuilderOptions({
    selectedFlightController,
    selectedRadioReceiver,
    selectedVideoTransmitter,
    gpsModules,
    t,
  })
    .filter((option) => option.isCompatible)
    .map((option) => option.gpsModule);
}

export function getGpsModuleStepState({
  selectedFlightController,
  selectedRadioReceiver,
  selectedVideoTransmitter,
  gpsModules,
  selectedGpsModuleId,
  t,
}: {
  selectedFlightController: Pick<CatalogFlightController, "specifications"> | undefined;
  selectedRadioReceiver: CatalogRadioReceiver | undefined;
  selectedVideoTransmitter: CatalogVideoTransmitter | undefined;
  gpsModules: CatalogGpsModule[];
  selectedGpsModuleId: string;
  t: CompatTranslator;
}): GpsModuleStepState {
  if (
    !selectedFlightController ||
    !selectedRadioReceiver ||
    !selectedVideoTransmitter
  ) {
    return {
      isDisabled: true,
      message: SELECT_REQUIRED_COMPONENTS_BEFORE_GPS_MODULE_MESSAGE,
      gpsModuleOptions: [],
      compatibleGpsModules: [],
      selectedGpsModule: undefined,
    };
  }

  const gpsModuleOptions = getGpsModuleBuilderOptions({
    selectedFlightController,
    selectedRadioReceiver,
    selectedVideoTransmitter,
    gpsModules,
    t,
  });
  const compatibleGpsModules = gpsModuleOptions
    .filter((option) => option.isCompatible)
    .map((option) => option.gpsModule);

  return {
    isDisabled: false,
    message:
      compatibleGpsModules.length === 0
        ? NO_COMPATIBLE_GPS_MODULE_MESSAGE
        : null,
    gpsModuleOptions,
    compatibleGpsModules,
    selectedGpsModule: gpsModuleOptions.find(
      (option) =>
        option.isCompatible && option.gpsModule.id === selectedGpsModuleId,
    )?.gpsModule,
  };
}

export function updateSelectionAfterGpsModuleChange(
  selection: BuilderSelectionIds,
  gpsModuleId: string,
): BuilderSelectionIds {
  return {
    ...selection,
    gpsModuleId,
  };
}

export function getGpsModuleSummaryValues(gpsModule: CatalogGpsModule) {
  return {
    model: gpsModule.model,
    type: gpsModule.specifications.module_type,
    fcConnection: gpsModule.specifications.fc_connection,
    uartRequired: formatUartCount(
      gpsModule.specifications.uart_count_required,
    ),
    constellations: gpsModule.specifications.supported_constellations,
    updateRate:
      gpsModule.specifications.update_rate_hz === null
        ? "Non communiqué"
        : `${gpsModule.specifications.update_rate_hz} Hz`,
    accuracy:
      gpsModule.specifications.position_accuracy_meters === null
        ? "Non communiqué"
        : `${gpsModule.specifications.position_accuracy_meters} m`,
    coldStart:
      gpsModule.specifications.cold_start_time_seconds === null
        ? "Non communiqué"
        : `${gpsModule.specifications.cold_start_time_seconds} s`,
    hotStart:
      gpsModule.specifications.hot_start_time_seconds === null
        ? "Non communiqué"
        : `${gpsModule.specifications.hot_start_time_seconds} s`,
    voltageRange:
      gpsModule.specifications.min_input_voltage_volts === null ||
      gpsModule.specifications.max_input_voltage_volts === null
        ? "Non communiqué"
        : formatVoltageRange(
            gpsModule.specifications.min_input_voltage_volts,
            gpsModule.specifications.max_input_voltage_volts,
          ),
    compass: gpsModule.specifications.compass_supported ? "Oui" : "Non",
    antenna: gpsModule.specifications.antenna_type ?? "Non communiqué",
    weight:
      gpsModule.specifications.gps_weight_grams === null
        ? "Non communiqué"
        : `${gpsModule.specifications.gps_weight_grams} g`,
  };
}

export function getUartBudgetCompatibilityResult({
  selectedFlightController,
  selectedRadioReceiver,
  selectedVideoTransmitter,
  selectedGpsModule,
}: {
  selectedFlightController: Pick<CatalogFlightController, "specifications"> | undefined;
  selectedRadioReceiver: CatalogRadioReceiver | undefined;
  selectedVideoTransmitter: CatalogVideoTransmitter | undefined;
  selectedGpsModule: CatalogGpsModule | undefined;
}): BuilderUartBudgetCompatibilityResult | null {
  if (
    !selectedFlightController ||
    !selectedRadioReceiver ||
    !selectedVideoTransmitter
  ) {
    return null;
  }

  if (selectedGpsModule) {
    return {
      name: "Contrôleur de vol - Récepteur radio - Émetteur vidéo - Module GPS",
      result:
        checkFlightControllerRadioReceiverVideoTransmitterGpsModuleCompatibility(
          selectedFlightController.specifications,
          selectedRadioReceiver.specifications,
          selectedVideoTransmitter.specifications,
          selectedGpsModule.specifications,
        ),
    };
  }

  return {
    name: "Contrôleur de vol - Récepteur radio - Émetteur vidéo",
    result: checkFlightControllerRadioReceiverVideoTransmitterCompatibility(
      selectedFlightController.specifications,
      selectedRadioReceiver.specifications,
      selectedVideoTransmitter.specifications,
    ),
  };
}
