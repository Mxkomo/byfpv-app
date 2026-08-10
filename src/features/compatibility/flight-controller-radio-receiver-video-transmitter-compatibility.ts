import type { FlightControllerSpecifications } from "@/features/catalog/flight-controller-specifications";
import type { RadioReceiverSpecifications } from "@/features/catalog/radio-receiver-specifications";
import type { VideoTransmitterSpecifications } from "@/features/catalog/video-transmitter-specifications";
import { findMissingCompatibilityFields } from "./compatibility-missing-data";
import type { CompatibilityCheckOutcome } from "./compatibility-verdict";

export const FLIGHT_CONTROLLER_RADIO_RECEIVER_VIDEO_TRANSMITTER_COMPATIBILITY_CODES =
  {
    fitsRadioReceiverAndVideoTransmitterRequirements:
      "FLIGHT_CONTROLLER_UART_COUNT_FITS_RADIO_RECEIVER_AND_VIDEO_TRANSMITTER_REQUIREMENTS",
    insufficientForRadioReceiverAndVideoTransmitter:
      "FLIGHT_CONTROLLER_UART_COUNT_INSUFFICIENT_FOR_RADIO_RECEIVER_AND_VIDEO_TRANSMITTER",
    missingData:
      "FLIGHT_CONTROLLER_RADIO_RECEIVER_VIDEO_TRANSMITTER_COMPATIBILITY_MISSING_DATA",
  } as const;

type FlightControllerRadioReceiverVideoTransmitterCompatibilityCode =
  (typeof FLIGHT_CONTROLLER_RADIO_RECEIVER_VIDEO_TRANSMITTER_COMPATIBILITY_CODES)[keyof typeof FLIGHT_CONTROLLER_RADIO_RECEIVER_VIDEO_TRANSMITTER_COMPATIBILITY_CODES];

/** `uart_count` (FC, supply side), `uart_count_required` (VTX, demand
 * side), and `uart_count_required` (radio receiver, demand side —
 * undocumented on CRSF/ELRS receivers such as the iFlight ELRS 2.4GHz) are
 * widened independently of their catalog schemas, which still require them
 * today — see Priority 5 design in compatibility-verdict.ts. */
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

type VideoTransmitterWithNullableRequiredUartCount = Omit<
  VideoTransmitterSpecifications,
  "uart_count_required"
> & {
  uart_count_required: number | null;
};

type FlightControllerRadioReceiverVideoTransmitterCompatibilityContext = {
  code: FlightControllerRadioReceiverVideoTransmitterCompatibilityCode;
  flightControllerUartCount: number | null;
  radioReceiverRequiredUartCount: number | null;
  videoTransmitterRequiredUartCount: number | null;
  totalRequiredUartCount: number | null;
};

export type FlightControllerRadioReceiverVideoTransmitterCompatibilityResult =
  CompatibilityCheckOutcome<FlightControllerRadioReceiverVideoTransmitterCompatibilityContext>;

function formatUartCount(count: number) {
  return `${count} UART`;
}

// Vérifie uniquement le budget UART cumulé du récepteur radio et du VTX.
// Aucun numéro de port UART concret n'est modélisé ou réservé.
// Les GPS, caméras et futurs périphériques ne sont pas encore pris en compte.
// Les entrées doivent déjà avoir été validées avec les schémas Zod du catalogue.
export function checkFlightControllerRadioReceiverVideoTransmitterCompatibility(
  flightController: FlightControllerWithNullableUartCount,
  radioReceiver: RadioReceiverWithNullableRequiredUartCount,
  videoTransmitter: VideoTransmitterWithNullableRequiredUartCount,
): FlightControllerRadioReceiverVideoTransmitterCompatibilityResult {
  const flightControllerUartCount = flightController.uart_count;
  const radioReceiverRequiredUartCount = radioReceiver.uart_count_required;
  const videoTransmitterRequiredUartCount =
    videoTransmitter.uart_count_required;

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
    {
      component: "videoTransmitter",
      field: "uart_count_required",
      value: videoTransmitterRequiredUartCount,
    },
  ]);

  if (missingFields.length > 0) {
    return {
      verdict: "missing-data",
      compatible: false,
      code: FLIGHT_CONTROLLER_RADIO_RECEIVER_VIDEO_TRANSMITTER_COMPATIBILITY_CODES.missingData,
      message:
        "Le nombre d'UART requis n'est pas renseigné pour au moins un " +
        "composant : le budget UART FC/récepteur/VTX ne peut pas être vérifié.",
      missingFields,
      flightControllerUartCount,
      radioReceiverRequiredUartCount,
      videoTransmitterRequiredUartCount,
      totalRequiredUartCount: null,
    };
  }

  const uartCount = flightControllerUartCount as number;
  const requiredRadioReceiverUartCount = radioReceiverRequiredUartCount as number;
  const requiredVideoTransmitterUartCount =
    videoTransmitterRequiredUartCount as number;
  const totalRequiredUartCount =
    requiredRadioReceiverUartCount + requiredVideoTransmitterUartCount;

  if (uartCount >= totalRequiredUartCount) {
    return {
      verdict: "compatible",
      compatible: true,
      code: FLIGHT_CONTROLLER_RADIO_RECEIVER_VIDEO_TRANSMITTER_COMPATIBILITY_CODES.fitsRadioReceiverAndVideoTransmitterRequirements,
      message:
        `Le contrôleur de vol dispose de ${formatUartCount(uartCount)}. ` +
        `Le récepteur en nécessite ${requiredRadioReceiverUartCount} et le VTX ${requiredVideoTransmitterUartCount}, ` +
        `soit ${formatUartCount(totalRequiredUartCount)} requis au total.`,
      flightControllerUartCount: uartCount,
      radioReceiverRequiredUartCount: requiredRadioReceiverUartCount,
      videoTransmitterRequiredUartCount: requiredVideoTransmitterUartCount,
      totalRequiredUartCount,
    };
  }

  const message =
    `Le contrôleur de vol dispose de ${formatUartCount(uartCount)}. ` +
    `Le récepteur en nécessite ${requiredRadioReceiverUartCount} et le VTX ${requiredVideoTransmitterUartCount}, ` +
    `soit ${formatUartCount(totalRequiredUartCount)} requis au total. Le budget UART est insuffisant.`;

  return {
    verdict: "incompatible",
    compatible: false,
    code: FLIGHT_CONTROLLER_RADIO_RECEIVER_VIDEO_TRANSMITTER_COMPATIBILITY_CODES.insufficientForRadioReceiverAndVideoTransmitter,
    message,
    incompatibilityMessages: [message],
    flightControllerUartCount: uartCount,
    radioReceiverRequiredUartCount: requiredRadioReceiverUartCount,
    videoTransmitterRequiredUartCount: requiredVideoTransmitterUartCount,
    totalRequiredUartCount,
  };
}
