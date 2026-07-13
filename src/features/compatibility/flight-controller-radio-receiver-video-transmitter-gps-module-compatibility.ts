import type { FlightControllerSpecifications } from "@/features/catalog/flight-controller-specifications";
import type { GpsModuleSpecifications } from "@/features/catalog/gps-module-specifications";
import type { RadioReceiverSpecifications } from "@/features/catalog/radio-receiver-specifications";
import type { VideoTransmitterSpecifications } from "@/features/catalog/video-transmitter-specifications";

export const FLIGHT_CONTROLLER_RADIO_RECEIVER_VIDEO_TRANSMITTER_GPS_MODULE_COMPATIBILITY_CODES =
  {
    hasEnoughUartsForRadioReceiverVideoTransmitterAndGpsModule:
      "FLIGHT_CONTROLLER_HAS_ENOUGH_UARTS_FOR_RADIO_RECEIVER_VIDEO_TRANSMITTER_AND_GPS_MODULE",
    hasTooFewUartsForRadioReceiverVideoTransmitterAndGpsModule:
      "FLIGHT_CONTROLLER_HAS_TOO_FEW_UARTS_FOR_RADIO_RECEIVER_VIDEO_TRANSMITTER_AND_GPS_MODULE",
  } as const;

type FlightControllerRadioReceiverVideoTransmitterGpsModuleCompatibilityCode =
  (typeof FLIGHT_CONTROLLER_RADIO_RECEIVER_VIDEO_TRANSMITTER_GPS_MODULE_COMPATIBILITY_CODES)[keyof typeof FLIGHT_CONTROLLER_RADIO_RECEIVER_VIDEO_TRANSMITTER_GPS_MODULE_COMPATIBILITY_CODES];

type FlightControllerRadioReceiverVideoTransmitterGpsModuleCompatibilityBase =
  {
    code: FlightControllerRadioReceiverVideoTransmitterGpsModuleCompatibilityCode;
    message: string;
    flightControllerUartCount: number;
    radioReceiverUartCountRequired: number;
    videoTransmitterUartCountRequired: number;
    gpsModuleUartCountRequired: number;
    totalPeripheralUartCountRequired: number;
    remainingUartCount: number;
  };

export type FlightControllerRadioReceiverVideoTransmitterGpsModuleCompatibilityResult =
  | (FlightControllerRadioReceiverVideoTransmitterGpsModuleCompatibilityBase & {
      compatible: true;
      code: typeof FLIGHT_CONTROLLER_RADIO_RECEIVER_VIDEO_TRANSMITTER_GPS_MODULE_COMPATIBILITY_CODES.hasEnoughUartsForRadioReceiverVideoTransmitterAndGpsModule;
      hasEnoughUarts: true;
      incompatibilityMessages: [];
    })
  | (FlightControllerRadioReceiverVideoTransmitterGpsModuleCompatibilityBase & {
      compatible: false;
      code: typeof FLIGHT_CONTROLLER_RADIO_RECEIVER_VIDEO_TRANSMITTER_GPS_MODULE_COMPATIBILITY_CODES.hasTooFewUartsForRadioReceiverVideoTransmitterAndGpsModule;
      hasEnoughUarts: false;
      incompatibilityMessages: [string];
    });

function formatUartCount(count: number) {
  return `${count} UART`;
}

function buildPeripheralSummary(
  radioReceiverUartCountRequired: number,
  videoTransmitterUartCountRequired: number,
  gpsModuleUartCountRequired: number,
  totalPeripheralUartCountRequired: number,
) {
  return (
    `Le récepteur nécessite ${formatUartCount(radioReceiverUartCountRequired)}, ` +
    `le VTX ${formatUartCount(videoTransmitterUartCountRequired)} et le module GPS ` +
    `${formatUartCount(gpsModuleUartCountRequired)}, soit ${formatUartCount(totalPeripheralUartCountRequired)} requis au total.`
  );
}

// Vérifie uniquement le budget UART cumulé du récepteur radio, du VTX et du GPS.
// Aucun numéro de port UART concret n'est modélisé ou réservé.
// Les connexions FC, protocoles, systèmes vidéo, tensions, compas, antennes,
// constellations, précisions, temps de démarrage et autres champs descriptifs
// sont ignorés.
// Les entrées doivent déjà avoir été validées avec les schémas Zod du catalogue.
export function checkFlightControllerRadioReceiverVideoTransmitterGpsModuleCompatibility(
  flightController: FlightControllerSpecifications,
  radioReceiver: RadioReceiverSpecifications,
  videoTransmitter: VideoTransmitterSpecifications,
  gpsModule: GpsModuleSpecifications,
): FlightControllerRadioReceiverVideoTransmitterGpsModuleCompatibilityResult {
  const flightControllerUartCount = flightController.uart_count;

  const radioReceiverUartCountRequired =
    radioReceiver.uart_count_required;

  const videoTransmitterUartCountRequired =
    videoTransmitter.uart_count_required;

  const gpsModuleUartCountRequired =
    gpsModule.uart_count_required;

  const totalPeripheralUartCountRequired =
    radioReceiverUartCountRequired +
    videoTransmitterUartCountRequired +
    gpsModuleUartCountRequired;

  const compatible =
    flightControllerUartCount >= totalPeripheralUartCountRequired;

  const remainingUartCount =
    flightControllerUartCount - totalPeripheralUartCountRequired;

  const baseResult = {
    flightControllerUartCount,
    radioReceiverUartCountRequired,
    videoTransmitterUartCountRequired,
    gpsModuleUartCountRequired,
    totalPeripheralUartCountRequired,
    remainingUartCount,
  };
  const peripheralSummary = buildPeripheralSummary(
    radioReceiverUartCountRequired,
    videoTransmitterUartCountRequired,
    gpsModuleUartCountRequired,
    totalPeripheralUartCountRequired,
  );

  if (compatible) {
    return {
      ...baseResult,
      compatible: true,
      hasEnoughUarts: true,
      code: FLIGHT_CONTROLLER_RADIO_RECEIVER_VIDEO_TRANSMITTER_GPS_MODULE_COMPATIBILITY_CODES.hasEnoughUartsForRadioReceiverVideoTransmitterAndGpsModule,
      incompatibilityMessages: [],
      message:
        `Le contrôleur de vol dispose de ${formatUartCount(flightControllerUartCount)}. ` +
        `${peripheralSummary} Il reste ${formatUartCount(remainingUartCount)}.`,
    };
  }

  const insufficientUartMessage =
    `Le contrôleur de vol dispose de ${formatUartCount(flightControllerUartCount)}. ` +
    peripheralSummary;

  return {
    ...baseResult,
    compatible: false,
    hasEnoughUarts: false,
    code: FLIGHT_CONTROLLER_RADIO_RECEIVER_VIDEO_TRANSMITTER_GPS_MODULE_COMPATIBILITY_CODES.hasTooFewUartsForRadioReceiverVideoTransmitterAndGpsModule,
    incompatibilityMessages: [insufficientUartMessage],
    message:
      `${insufficientUartMessage} ` +
      `Le budget UART est insuffisant de ${formatUartCount(Math.abs(remainingUartCount))}.`,
  };
}
