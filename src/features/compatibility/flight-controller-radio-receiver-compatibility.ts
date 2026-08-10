import type { FlightControllerSpecifications } from "@/features/catalog/flight-controller-specifications";
import type { RadioReceiverSpecifications } from "@/features/catalog/radio-receiver-specifications";
import { findMissingCompatibilityFields } from "./compatibility-missing-data";
import type { CompatibilityCheckOutcome } from "./compatibility-verdict";

export const FLIGHT_CONTROLLER_RADIO_RECEIVER_COMPATIBILITY_CODES = {
  fitsRadioReceiverRequirement:
    "FLIGHT_CONTROLLER_UART_COUNT_FITS_RADIO_RECEIVER_REQUIREMENT",
  insufficientForRadioReceiver:
    "FLIGHT_CONTROLLER_UART_COUNT_INSUFFICIENT_FOR_RADIO_RECEIVER",
  missingData: "FLIGHT_CONTROLLER_RADIO_RECEIVER_COMPATIBILITY_MISSING_DATA",
} as const;

type FlightControllerRadioReceiverCompatibilityCode =
  (typeof FLIGHT_CONTROLLER_RADIO_RECEIVER_COMPATIBILITY_CODES)[keyof typeof FLIGHT_CONTROLLER_RADIO_RECEIVER_COMPATIBILITY_CODES];

/** `uart_count` (FC, supply side — fabricated on the SoloGood stack) and
 * `uart_count_required` (radio receiver, demand side — undocumented on
 * CRSF/ELRS receivers such as the iFlight ELRS 2.4GHz) are widened
 * independently of their catalog schemas. See Priority 5 design in
 * compatibility-verdict.ts. */
type FlightControllerWithNullableUartCount = Omit<
  FlightControllerSpecifications,
  "uart_count"
> & {
  uart_count: number | null;
};

type RadioReceiverWithNullableRequiredUartCount = Omit<
  RadioReceiverSpecifications,
  "uart_count_required"
> & {
  uart_count_required: number | null;
};

type FlightControllerRadioReceiverCompatibilityContext = {
  code: FlightControllerRadioReceiverCompatibilityCode;
  flightControllerUartCount: number | null;
  radioReceiverRequiredUartCount: number | null;
};

export type FlightControllerRadioReceiverCompatibilityResult =
  CompatibilityCheckOutcome<FlightControllerRadioReceiverCompatibilityContext>;

function formatUartCount(count: number) {
  return `${count} UART`;
}

// Vérifie uniquement que le contrôleur de vol dispose d'assez d'UART.
// L'allocation globale des UART et les protocoles radio ne sont pas encore modélisés.
// La connexion FC, la fréquence, la télémétrie, la diversité, la tension, le failsafe,
// les champs FC hors UART et la compatibilité avec un émetteur seront évalués séparément.
// Les entrées doivent déjà avoir été validées avec les schémas Zod du catalogue.
export function checkFlightControllerRadioReceiverCompatibility(
  flightController: FlightControllerWithNullableUartCount,
  radioReceiver: RadioReceiverWithNullableRequiredUartCount,
): FlightControllerRadioReceiverCompatibilityResult {
  const flightControllerUartCount = flightController.uart_count;
  const radioReceiverRequiredUartCount = radioReceiver.uart_count_required;

  const missingFields = findMissingCompatibilityFields([
    {
      component: "flightController",
      field: "uart_count",
      value: flightControllerUartCount,
    },
    {
      component: "radioReceiver",
      field: "uart_count_required",
      value: radioReceiverRequiredUartCount,
    },
  ]);

  if (missingFields.length > 0) {
    return {
      verdict: "missing-data",
      compatible: false,
      code: FLIGHT_CONTROLLER_RADIO_RECEIVER_COMPATIBILITY_CODES.missingData,
      message:
        "Le nombre d'UART du contrôleur de vol ou requis par le récepteur " +
        "n'est pas renseigné : la compatibilité ne peut pas être vérifiée.",
      missingFields,
      flightControllerUartCount,
      radioReceiverRequiredUartCount,
    };
  }

  const uartCount = flightControllerUartCount as number;
  const requiredUartCount = radioReceiverRequiredUartCount as number;

  if (uartCount >= requiredUartCount) {
    return {
      verdict: "compatible",
      compatible: true,
      code: FLIGHT_CONTROLLER_RADIO_RECEIVER_COMPATIBILITY_CODES.fitsRadioReceiverRequirement,
      message:
        `Le contrôleur de vol dispose de ${formatUartCount(uartCount)} ` +
        `pour ${formatUartCount(requiredUartCount)} requis par le récepteur.`,
      flightControllerUartCount: uartCount,
      radioReceiverRequiredUartCount: requiredUartCount,
    };
  }

  return {
    verdict: "incompatible",
    compatible: false,
    code: FLIGHT_CONTROLLER_RADIO_RECEIVER_COMPATIBILITY_CODES.insufficientForRadioReceiver,
    message:
      `Le contrôleur de vol dispose de ${formatUartCount(uartCount)}, ` +
      `mais le récepteur nécessite ${formatUartCount(requiredUartCount)}.`,
    incompatibilityMessages: [
      `Le contrôleur de vol dispose de ${formatUartCount(uartCount)}, ` +
        `mais le récepteur nécessite ${formatUartCount(requiredUartCount)}.`,
    ],
    flightControllerUartCount: uartCount,
    radioReceiverRequiredUartCount: requiredUartCount,
  };
}
