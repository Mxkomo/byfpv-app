import type { FlightControllerSpecifications } from "@/features/catalog/flight-controller-specifications";
import type { RadioReceiverSpecifications } from "@/features/catalog/radio-receiver-specifications";

export const FLIGHT_CONTROLLER_RADIO_RECEIVER_COMPATIBILITY_CODES = {
  fitsRadioReceiverRequirement:
    "FLIGHT_CONTROLLER_UART_COUNT_FITS_RADIO_RECEIVER_REQUIREMENT",
  insufficientForRadioReceiver:
    "FLIGHT_CONTROLLER_UART_COUNT_INSUFFICIENT_FOR_RADIO_RECEIVER",
} as const;

type FlightControllerRadioReceiverCompatibilityCode =
  (typeof FLIGHT_CONTROLLER_RADIO_RECEIVER_COMPATIBILITY_CODES)[keyof typeof FLIGHT_CONTROLLER_RADIO_RECEIVER_COMPATIBILITY_CODES];

type FlightControllerRadioReceiverCompatibilityBase = {
  code: FlightControllerRadioReceiverCompatibilityCode;
  message: string;
  flightControllerUartCount: number;
  radioReceiverRequiredUartCount: number;
};

export type FlightControllerRadioReceiverCompatibilityResult =
  | (FlightControllerRadioReceiverCompatibilityBase & {
      compatible: true;
      code: typeof FLIGHT_CONTROLLER_RADIO_RECEIVER_COMPATIBILITY_CODES.fitsRadioReceiverRequirement;
    })
  | (FlightControllerRadioReceiverCompatibilityBase & {
      compatible: false;
      code: typeof FLIGHT_CONTROLLER_RADIO_RECEIVER_COMPATIBILITY_CODES.insufficientForRadioReceiver;
    });

function formatUartCount(count: number) {
  return `${count} UART`;
}

// Vérifie uniquement que le contrôleur de vol dispose d'assez d'UART.
// L'allocation globale des UART et les protocoles radio ne sont pas encore modélisés.
// La connexion FC, la fréquence, la télémétrie, la diversité, la tension, le failsafe,
// les champs FC hors UART et la compatibilité avec un émetteur seront évalués séparément.
// Les entrées doivent déjà avoir été validées avec les schémas Zod du catalogue.
export function checkFlightControllerRadioReceiverCompatibility(
  flightController: FlightControllerSpecifications,
  radioReceiver: RadioReceiverSpecifications,
): FlightControllerRadioReceiverCompatibilityResult {
  const flightControllerUartCount = flightController.uart_count;
  const radioReceiverRequiredUartCount =
    radioReceiver.uart_count_required;

  if (flightControllerUartCount >= radioReceiverRequiredUartCount) {
    return {
      compatible: true,
      code: FLIGHT_CONTROLLER_RADIO_RECEIVER_COMPATIBILITY_CODES.fitsRadioReceiverRequirement,
      message:
        `Le contrôleur de vol dispose de ${formatUartCount(flightControllerUartCount)} ` +
        `pour ${formatUartCount(radioReceiverRequiredUartCount)} requis par le récepteur.`,
      flightControllerUartCount,
      radioReceiverRequiredUartCount,
    };
  }

  return {
    compatible: false,
    code: FLIGHT_CONTROLLER_RADIO_RECEIVER_COMPATIBILITY_CODES.insufficientForRadioReceiver,
    message:
      `Le contrôleur de vol dispose de ${formatUartCount(flightControllerUartCount)}, ` +
      `mais le récepteur nécessite ${formatUartCount(radioReceiverRequiredUartCount)}.`,
    flightControllerUartCount,
    radioReceiverRequiredUartCount,
  };
}
