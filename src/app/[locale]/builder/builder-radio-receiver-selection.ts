import type { CatalogFlightController } from "../../../features/catalog/flight-controller-catalog";
import type { CatalogRadioReceiver } from "../../../features/catalog/radio-receiver-catalog";
import {
  checkFlightControllerRadioReceiverCompatibility,
  type FlightControllerRadioReceiverCompatibilityResult,
} from "../../../features/compatibility/flight-controller-radio-receiver-compatibility";
import type { BuilderSelectionIds } from "./builder-battery-selection";
import {
  classifyCompatibilityResult,
  type CompatibilityStatus,
} from "./builder-compatibility-status";
import { selectStandaloneFlightController } from "./builder-fc-esc-stack-selection";

export const SELECT_FLIGHT_CONTROLLER_BEFORE_RADIO_RECEIVER_MESSAGE =
  "Sélectionne d’abord un contrôleur de vol pour afficher les récepteurs radio compatibles.";

export const NO_COMPATIBLE_RADIO_RECEIVER_MESSAGE =
  "Aucun récepteur radio compatible avec ce contrôleur de vol";

type RadioReceiverStepState = {
  isDisabled: boolean;
  message: string | null;
  radioReceiverOptions: RadioReceiverBuilderOption[];
  compatibleRadioReceivers: CatalogRadioReceiver[];
  selectedRadioReceiver: CatalogRadioReceiver | undefined;
};

export type RadioReceiverBuilderOption = {
  radioReceiver: CatalogRadioReceiver;
  compatibility: FlightControllerRadioReceiverCompatibilityResult;
  compatibilityStatus: CompatibilityStatus;
  isCompatible: boolean;
  isDisabled: boolean;
};

function formatVoltageRange(minVolts: number, maxVolts: number) {
  return `${minVolts}-${maxVolts} V`;
}

export function getCompatibleRadioReceiversForFlightController(
  flightController: Pick<CatalogFlightController, "specifications"> | undefined,
  radioReceivers: CatalogRadioReceiver[],
): CatalogRadioReceiver[] {
  return getRadioReceiverBuilderOptions(
    flightController,
    radioReceivers,
  )
    .filter((option) => option.isCompatible)
    .map((option) => option.radioReceiver);
}

export function getRadioReceiverBuilderOptions(
  flightController: Pick<CatalogFlightController, "specifications"> | undefined,
  radioReceivers: CatalogRadioReceiver[],
): RadioReceiverBuilderOption[] {
  if (!flightController) {
    return [];
  }

  return radioReceivers.map((radioReceiver) => {
    const compatibility =
      checkFlightControllerRadioReceiverCompatibility(
        flightController.specifications,
        radioReceiver.specifications,
      );
    const compatibilityStatus = classifyCompatibilityResult(compatibility);
    const isCompatible = compatibilityStatus !== "incompatible";

    return {
      radioReceiver,
      compatibility,
      compatibilityStatus,
      isCompatible,
      isDisabled: !isCompatible,
    };
  });
}

export function getRadioReceiverStepState({
  selectedFlightController,
  radioReceivers,
  selectedRadioReceiverId,
}: {
  selectedFlightController: Pick<CatalogFlightController, "specifications"> | undefined;
  radioReceivers: CatalogRadioReceiver[];
  selectedRadioReceiverId: string;
}): RadioReceiverStepState {
  if (!selectedFlightController) {
    return {
      isDisabled: true,
      message: SELECT_FLIGHT_CONTROLLER_BEFORE_RADIO_RECEIVER_MESSAGE,
      radioReceiverOptions: [],
      compatibleRadioReceivers: [],
      selectedRadioReceiver: undefined,
    };
  }

  const radioReceiverOptions = getRadioReceiverBuilderOptions(
    selectedFlightController,
    radioReceivers,
  );
  const compatibleRadioReceivers = radioReceiverOptions
    .filter((option) => option.isCompatible)
    .map((option) => option.radioReceiver);

  return {
    isDisabled: false,
    message:
      compatibleRadioReceivers.length === 0
        ? NO_COMPATIBLE_RADIO_RECEIVER_MESSAGE
        : null,
    radioReceiverOptions,
    compatibleRadioReceivers,
    selectedRadioReceiver: radioReceiverOptions.find(
      (option) =>
        option.isCompatible &&
        option.radioReceiver.id === selectedRadioReceiverId,
    )?.radioReceiver,
  };
}

export function updateSelectionAfterFlightControllerChange(
  selection: BuilderSelectionIds,
  flightControllerId: string,
): BuilderSelectionIds {
  return {
    ...selectStandaloneFlightController(selection, flightControllerId),
    radioReceiverId: "",
    videoTransmitterId: "",
    gpsModuleId: "",
    fpvCameraId: "",
    videoAntennaId: "",
  };
}

export function getRadioReceiverSummaryValues(
  radioReceiver: CatalogRadioReceiver,
) {
  return {
    model: radioReceiver.model,
    protocol: radioReceiver.specifications.radio_protocol,
    frequency: radioReceiver.specifications.frequency_band,
    fcConnection: radioReceiver.specifications.fc_connection,
    uartRequired: String(
      radioReceiver.specifications.uart_count_required,
    ),
    diversity:
      radioReceiver.specifications.diversity_type ?? "Non communiqué",
    antennaCount: String(radioReceiver.specifications.antenna_count),
    voltageRange: formatVoltageRange(
      radioReceiver.specifications.min_input_voltage_volts,
      radioReceiver.specifications.max_input_voltage_volts,
    ),
  };
}
