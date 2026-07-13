import type { FlightControllerSpecifications } from "@/features/catalog/flight-controller-specifications";
import type { VideoTransmitterSpecifications } from "@/features/catalog/video-transmitter-specifications";

export const FLIGHT_CONTROLLER_VIDEO_TRANSMITTER_COMPATIBILITY_CODES = {
  fitsVideoTransmitterRequirement:
    "FLIGHT_CONTROLLER_UART_COUNT_FITS_VIDEO_TRANSMITTER_REQUIREMENT",
  insufficientForVideoTransmitter:
    "FLIGHT_CONTROLLER_UART_COUNT_INSUFFICIENT_FOR_VIDEO_TRANSMITTER",
} as const;

type FlightControllerVideoTransmitterCompatibilityCode =
  (typeof FLIGHT_CONTROLLER_VIDEO_TRANSMITTER_COMPATIBILITY_CODES)[keyof typeof FLIGHT_CONTROLLER_VIDEO_TRANSMITTER_COMPATIBILITY_CODES];

type FlightControllerVideoTransmitterCompatibilityBase = {
  code: FlightControllerVideoTransmitterCompatibilityCode;
  message: string;
  flightControllerUartCount: number;
  videoTransmitterRequiredUartCount: number;
};

export type FlightControllerVideoTransmitterCompatibilityResult =
  | (FlightControllerVideoTransmitterCompatibilityBase & {
      compatible: true;
      code: typeof FLIGHT_CONTROLLER_VIDEO_TRANSMITTER_COMPATIBILITY_CODES.fitsVideoTransmitterRequirement;
    })
  | (FlightControllerVideoTransmitterCompatibilityBase & {
      compatible: false;
      code: typeof FLIGHT_CONTROLLER_VIDEO_TRANSMITTER_COMPATIBILITY_CODES.insufficientForVideoTransmitter;
    });

function formatUartCount(count: number) {
  return `${count} UART`;
}

// Vérifie uniquement que le contrôleur de vol dispose d'assez d'UART pour le VTX.
// Cette règle directe ne réserve pas les UART consommés par le récepteur radio.
// La connexion FC, le système vidéo, la fréquence, la puissance, l'antenne,
// le MCU, le gyroscope et les autres champs FC/VTX sont ignorés.
// Les entrées doivent déjà avoir été validées avec les schémas Zod du catalogue.
export function checkFlightControllerVideoTransmitterCompatibility(
  flightController: FlightControllerSpecifications,
  videoTransmitter: VideoTransmitterSpecifications,
): FlightControllerVideoTransmitterCompatibilityResult {
  const flightControllerUartCount = flightController.uart_count;
  const videoTransmitterRequiredUartCount =
    videoTransmitter.uart_count_required;

  if (flightControllerUartCount >= videoTransmitterRequiredUartCount) {
    return {
      compatible: true,
      code: FLIGHT_CONTROLLER_VIDEO_TRANSMITTER_COMPATIBILITY_CODES.fitsVideoTransmitterRequirement,
      message:
        `Le contrôleur de vol dispose de ${formatUartCount(flightControllerUartCount)} ` +
        `pour ${formatUartCount(videoTransmitterRequiredUartCount)} requis par le VTX.`,
      flightControllerUartCount,
      videoTransmitterRequiredUartCount,
    };
  }

  return {
    compatible: false,
    code: FLIGHT_CONTROLLER_VIDEO_TRANSMITTER_COMPATIBILITY_CODES.insufficientForVideoTransmitter,
    message:
      `Le contrôleur de vol dispose de ${formatUartCount(flightControllerUartCount)}, ` +
      `mais le VTX nécessite ${formatUartCount(videoTransmitterRequiredUartCount)}.`,
    flightControllerUartCount,
    videoTransmitterRequiredUartCount,
  };
}
