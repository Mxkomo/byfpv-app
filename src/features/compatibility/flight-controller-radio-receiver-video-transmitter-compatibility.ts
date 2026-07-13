import type { FlightControllerSpecifications } from "@/features/catalog/flight-controller-specifications";
import type { RadioReceiverSpecifications } from "@/features/catalog/radio-receiver-specifications";
import type { VideoTransmitterSpecifications } from "@/features/catalog/video-transmitter-specifications";

export const FLIGHT_CONTROLLER_RADIO_RECEIVER_VIDEO_TRANSMITTER_COMPATIBILITY_CODES =
  {
    fitsRadioReceiverAndVideoTransmitterRequirements:
      "FLIGHT_CONTROLLER_UART_COUNT_FITS_RADIO_RECEIVER_AND_VIDEO_TRANSMITTER_REQUIREMENTS",
    insufficientForRadioReceiverAndVideoTransmitter:
      "FLIGHT_CONTROLLER_UART_COUNT_INSUFFICIENT_FOR_RADIO_RECEIVER_AND_VIDEO_TRANSMITTER",
  } as const;

type FlightControllerRadioReceiverVideoTransmitterCompatibilityCode =
  (typeof FLIGHT_CONTROLLER_RADIO_RECEIVER_VIDEO_TRANSMITTER_COMPATIBILITY_CODES)[keyof typeof FLIGHT_CONTROLLER_RADIO_RECEIVER_VIDEO_TRANSMITTER_COMPATIBILITY_CODES];

type FlightControllerRadioReceiverVideoTransmitterCompatibilityBase = {
  code: FlightControllerRadioReceiverVideoTransmitterCompatibilityCode;
  message: string;
  flightControllerUartCount: number;
  radioReceiverRequiredUartCount: number;
  videoTransmitterRequiredUartCount: number;
  totalRequiredUartCount: number;
};

export type FlightControllerRadioReceiverVideoTransmitterCompatibilityResult =
  | (FlightControllerRadioReceiverVideoTransmitterCompatibilityBase & {
      compatible: true;
      code: typeof FLIGHT_CONTROLLER_RADIO_RECEIVER_VIDEO_TRANSMITTER_COMPATIBILITY_CODES.fitsRadioReceiverAndVideoTransmitterRequirements;
    })
  | (FlightControllerRadioReceiverVideoTransmitterCompatibilityBase & {
      compatible: false;
      code: typeof FLIGHT_CONTROLLER_RADIO_RECEIVER_VIDEO_TRANSMITTER_COMPATIBILITY_CODES.insufficientForRadioReceiverAndVideoTransmitter;
    });

function formatUartCount(count: number) {
  return `${count} UART`;
}

// Vérifie uniquement le budget UART cumulé du récepteur radio et du VTX.
// Aucun numéro de port UART concret n'est modélisé ou réservé.
// Les GPS, caméras et futurs périphériques ne sont pas encore pris en compte.
// Les entrées doivent déjà avoir été validées avec les schémas Zod du catalogue.
export function checkFlightControllerRadioReceiverVideoTransmitterCompatibility(
  flightController: FlightControllerSpecifications,
  radioReceiver: RadioReceiverSpecifications,
  videoTransmitter: VideoTransmitterSpecifications,
): FlightControllerRadioReceiverVideoTransmitterCompatibilityResult {
  const flightControllerUartCount = flightController.uart_count;
  const radioReceiverRequiredUartCount =
    radioReceiver.uart_count_required;
  const videoTransmitterRequiredUartCount =
    videoTransmitter.uart_count_required;
  const totalRequiredUartCount =
    radioReceiverRequiredUartCount + videoTransmitterRequiredUartCount;
  const baseResult = {
    flightControllerUartCount,
    radioReceiverRequiredUartCount,
    videoTransmitterRequiredUartCount,
    totalRequiredUartCount,
  };

  if (flightControllerUartCount >= totalRequiredUartCount) {
    return {
      ...baseResult,
      compatible: true,
      code: FLIGHT_CONTROLLER_RADIO_RECEIVER_VIDEO_TRANSMITTER_COMPATIBILITY_CODES.fitsRadioReceiverAndVideoTransmitterRequirements,
      message:
        `Le contrôleur de vol dispose de ${formatUartCount(flightControllerUartCount)}. ` +
        `Le récepteur en nécessite ${radioReceiverRequiredUartCount} et le VTX ${videoTransmitterRequiredUartCount}, ` +
        `soit ${formatUartCount(totalRequiredUartCount)} requis au total.`,
    };
  }

  return {
    ...baseResult,
    compatible: false,
    code: FLIGHT_CONTROLLER_RADIO_RECEIVER_VIDEO_TRANSMITTER_COMPATIBILITY_CODES.insufficientForRadioReceiverAndVideoTransmitter,
    message:
      `Le contrôleur de vol dispose de ${formatUartCount(flightControllerUartCount)}. ` +
      `Le récepteur en nécessite ${radioReceiverRequiredUartCount} et le VTX ${videoTransmitterRequiredUartCount}, ` +
      `soit ${formatUartCount(totalRequiredUartCount)} requis au total. Le budget UART est insuffisant.`,
  };
}
