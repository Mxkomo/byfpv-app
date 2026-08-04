import type { FlightControllerSpecifications } from "@/features/catalog/flight-controller-specifications";
import type { VideoTransmitterSpecifications } from "@/features/catalog/video-transmitter-specifications";
import { findMissingCompatibilityFields } from "./compatibility-missing-data";
import type { CompatibilityCheckOutcome } from "./compatibility-verdict";

export const FLIGHT_CONTROLLER_VIDEO_TRANSMITTER_COMPATIBILITY_CODES = {
  fitsVideoTransmitterRequirement:
    "FLIGHT_CONTROLLER_UART_COUNT_FITS_VIDEO_TRANSMITTER_REQUIREMENT",
  insufficientForVideoTransmitter:
    "FLIGHT_CONTROLLER_UART_COUNT_INSUFFICIENT_FOR_VIDEO_TRANSMITTER",
  missingData:
    "FLIGHT_CONTROLLER_VIDEO_TRANSMITTER_COMPATIBILITY_MISSING_DATA",
} as const;

type FlightControllerVideoTransmitterCompatibilityCode =
  (typeof FLIGHT_CONTROLLER_VIDEO_TRANSMITTER_COMPATIBILITY_CODES)[keyof typeof FLIGHT_CONTROLLER_VIDEO_TRANSMITTER_COMPATIBILITY_CODES];

/** `uart_count` (FC, supply side — fabricated on the SoloGood stack) and
 * `uart_count_required` (VTX, demand side — no reliable source on many
 * AliExpress listings, see
 * docs/video-transmitter-import-blocked-missing-specs.md) are widened
 * independently of their catalog schemas, which still require them today.
 * See Priority 5 design in compatibility-verdict.ts. */
type FlightControllerWithNullableUartCount = Omit<
  FlightControllerSpecifications,
  "uart_count"
> & {
  uart_count: number | null;
};

type VideoTransmitterWithNullableRequiredUartCount = Omit<
  VideoTransmitterSpecifications,
  "uart_count_required"
> & {
  uart_count_required: number | null;
};

type FlightControllerVideoTransmitterCompatibilityContext = {
  code: FlightControllerVideoTransmitterCompatibilityCode;
  flightControllerUartCount: number | null;
  videoTransmitterRequiredUartCount: number | null;
};

export type FlightControllerVideoTransmitterCompatibilityResult =
  CompatibilityCheckOutcome<FlightControllerVideoTransmitterCompatibilityContext>;

function formatUartCount(count: number) {
  return `${count} UART`;
}

// Vérifie uniquement que le contrôleur de vol dispose d'assez d'UART pour le VTX.
// Cette règle directe ne réserve pas les UART consommés par le récepteur radio.
// La connexion FC, le système vidéo, la fréquence, la puissance, l'antenne,
// le MCU, le gyroscope et les autres champs FC/VTX sont ignorés.
// Les entrées doivent déjà avoir été validées avec les schémas Zod du catalogue.
export function checkFlightControllerVideoTransmitterCompatibility(
  flightController: FlightControllerWithNullableUartCount,
  videoTransmitter: VideoTransmitterWithNullableRequiredUartCount,
): FlightControllerVideoTransmitterCompatibilityResult {
  const flightControllerUartCount = flightController.uart_count;
  const videoTransmitterRequiredUartCount =
    videoTransmitter.uart_count_required;

  const missingFields = findMissingCompatibilityFields([
    {
      component: "flightController",
      field: "uart_count",
      value: flightControllerUartCount,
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
      code: FLIGHT_CONTROLLER_VIDEO_TRANSMITTER_COMPATIBILITY_CODES.missingData,
      message:
        "Le nombre d'UART requis n'est pas renseigné pour au moins un " +
        "composant : la compatibilité UART FC/VTX ne peut pas être vérifiée.",
      missingFields,
      flightControllerUartCount,
      videoTransmitterRequiredUartCount,
    };
  }

  const uartCount = flightControllerUartCount as number;
  const requiredUartCount = videoTransmitterRequiredUartCount as number;

  if (uartCount >= requiredUartCount) {
    return {
      verdict: "compatible",
      compatible: true,
      code: FLIGHT_CONTROLLER_VIDEO_TRANSMITTER_COMPATIBILITY_CODES.fitsVideoTransmitterRequirement,
      message:
        `Le contrôleur de vol dispose de ${formatUartCount(uartCount)} ` +
        `pour ${formatUartCount(requiredUartCount)} requis par le VTX.`,
      flightControllerUartCount: uartCount,
      videoTransmitterRequiredUartCount: requiredUartCount,
    };
  }

  return {
    verdict: "incompatible",
    compatible: false,
    code: FLIGHT_CONTROLLER_VIDEO_TRANSMITTER_COMPATIBILITY_CODES.insufficientForVideoTransmitter,
    message:
      `Le contrôleur de vol dispose de ${formatUartCount(uartCount)}, ` +
      `mais le VTX nécessite ${formatUartCount(requiredUartCount)}.`,
    incompatibilityMessages: [
      `Le contrôleur de vol dispose de ${formatUartCount(uartCount)}, ` +
        `mais le VTX nécessite ${formatUartCount(requiredUartCount)}.`,
    ],
    flightControllerUartCount: uartCount,
    videoTransmitterRequiredUartCount: requiredUartCount,
  };
}
