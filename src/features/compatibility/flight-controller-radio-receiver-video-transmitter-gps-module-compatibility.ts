import type { FlightControllerSpecifications } from "@/features/catalog/flight-controller-specifications";
import type { GpsModuleSpecifications } from "@/features/catalog/gps-module-specifications";
import type { RadioReceiverSpecifications } from "@/features/catalog/radio-receiver-specifications";
import type { VideoTransmitterSpecifications } from "@/features/catalog/video-transmitter-specifications";
import { findMissingCompatibilityFields } from "./compatibility-missing-data";
import type { CompatibilityCheckOutcome } from "./compatibility-verdict";

export const FLIGHT_CONTROLLER_RADIO_RECEIVER_VIDEO_TRANSMITTER_GPS_MODULE_COMPATIBILITY_CODES =
  {
    hasEnoughUartsForRadioReceiverVideoTransmitterAndGpsModule:
      "FLIGHT_CONTROLLER_HAS_ENOUGH_UARTS_FOR_RADIO_RECEIVER_VIDEO_TRANSMITTER_AND_GPS_MODULE",
    hasTooFewUartsForRadioReceiverVideoTransmitterAndGpsModule:
      "FLIGHT_CONTROLLER_HAS_TOO_FEW_UARTS_FOR_RADIO_RECEIVER_VIDEO_TRANSMITTER_AND_GPS_MODULE",
    missingData:
      "FLIGHT_CONTROLLER_RADIO_RECEIVER_VIDEO_TRANSMITTER_GPS_MODULE_COMPATIBILITY_MISSING_DATA",
  } as const;

type FlightControllerRadioReceiverVideoTransmitterGpsModuleCompatibilityCode =
  (typeof FLIGHT_CONTROLLER_RADIO_RECEIVER_VIDEO_TRANSMITTER_GPS_MODULE_COMPATIBILITY_CODES)[keyof typeof FLIGHT_CONTROLLER_RADIO_RECEIVER_VIDEO_TRANSMITTER_GPS_MODULE_COMPATIBILITY_CODES];

/** `uart_count` (FC, supply side), `uart_count_required` (VTX, demand
 * side), and `uart_count_required` (radio receiver, demand side —
 * undocumented on CRSF/ELRS receivers such as the iFlight ELRS 2.4GHz) are
 * widened independently of their catalog schemas, which still require them
 * today — see Priority 5 design in compatibility-verdict.ts.
 * `gpsModule.uart_count_required` is left untouched: no known data gap for
 * it yet. */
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

type FlightControllerRadioReceiverVideoTransmitterGpsModuleCompatibilityContext =
  {
    code: FlightControllerRadioReceiverVideoTransmitterGpsModuleCompatibilityCode;
    flightControllerUartCount: number | null;
    radioReceiverUartCountRequired: number | null;
    videoTransmitterUartCountRequired: number | null;
    gpsModuleUartCountRequired: number;
    totalPeripheralUartCountRequired: number | null;
    remainingUartCount: number | null;
    hasEnoughUarts: boolean;
    incompatibilityMessages: string[];
  };

export type FlightControllerRadioReceiverVideoTransmitterGpsModuleCompatibilityResult =
  CompatibilityCheckOutcome<FlightControllerRadioReceiverVideoTransmitterGpsModuleCompatibilityContext>;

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
  flightController: FlightControllerWithNullableUartCount,
  radioReceiver: RadioReceiverWithNullableRequiredUartCount,
  videoTransmitter: VideoTransmitterWithNullableRequiredUartCount,
  gpsModule: GpsModuleSpecifications,
): FlightControllerRadioReceiverVideoTransmitterGpsModuleCompatibilityResult {
  const flightControllerUartCount = flightController.uart_count;
  const radioReceiverUartCountRequired = radioReceiver.uart_count_required;
  const videoTransmitterUartCountRequired =
    videoTransmitter.uart_count_required;
  const gpsModuleUartCountRequired = gpsModule.uart_count_required;

  const missingFields = findMissingCompatibilityFields([
    {
      component: "flightController",
      field: "uart_count",
      value: flightControllerUartCount,
    },
    {
      component: "radioReceiver",
      field: "uart_count_required",
      value: radioReceiverUartCountRequired,
    },
    {
      component: "videoTransmitter",
      field: "uart_count_required",
      value: videoTransmitterUartCountRequired,
    },
  ]);

  if (missingFields.length > 0) {
    return {
      verdict: "missing-data",
      compatible: false,
      code: FLIGHT_CONTROLLER_RADIO_RECEIVER_VIDEO_TRANSMITTER_GPS_MODULE_COMPATIBILITY_CODES.missingData,
      message:
        "Le nombre d'UART requis n'est pas renseigné pour au moins un " +
        "composant : le budget UART FC/récepteur/VTX/GPS ne peut pas être vérifié.",
      missingFields,
      flightControllerUartCount,
      radioReceiverUartCountRequired,
      videoTransmitterUartCountRequired,
      gpsModuleUartCountRequired,
      totalPeripheralUartCountRequired: null,
      remainingUartCount: null,
      hasEnoughUarts: false,
      incompatibilityMessages: [],
    };
  }

  const uartCount = flightControllerUartCount as number;
  const requiredRadioReceiverUartCount =
    radioReceiverUartCountRequired as number;
  const requiredVideoTransmitterUartCount =
    videoTransmitterUartCountRequired as number;

  const totalPeripheralUartCountRequired =
    requiredRadioReceiverUartCount +
    requiredVideoTransmitterUartCount +
    gpsModuleUartCountRequired;

  const compatible = uartCount >= totalPeripheralUartCountRequired;
  const remainingUartCount = uartCount - totalPeripheralUartCountRequired;

  const baseResult = {
    flightControllerUartCount: uartCount,
    radioReceiverUartCountRequired: requiredRadioReceiverUartCount,
    videoTransmitterUartCountRequired: requiredVideoTransmitterUartCount,
    gpsModuleUartCountRequired,
    totalPeripheralUartCountRequired,
    remainingUartCount,
  };
  const peripheralSummary = buildPeripheralSummary(
    requiredRadioReceiverUartCount,
    requiredVideoTransmitterUartCount,
    gpsModuleUartCountRequired,
    totalPeripheralUartCountRequired,
  );

  if (compatible) {
    return {
      ...baseResult,
      verdict: "compatible",
      compatible: true,
      hasEnoughUarts: true,
      code: FLIGHT_CONTROLLER_RADIO_RECEIVER_VIDEO_TRANSMITTER_GPS_MODULE_COMPATIBILITY_CODES.hasEnoughUartsForRadioReceiverVideoTransmitterAndGpsModule,
      incompatibilityMessages: [],
      message:
        `Le contrôleur de vol dispose de ${formatUartCount(uartCount)}. ` +
        `${peripheralSummary} Il reste ${formatUartCount(remainingUartCount)}.`,
    };
  }

  const insufficientUartMessage =
    `Le contrôleur de vol dispose de ${formatUartCount(uartCount)}. ` +
    peripheralSummary;

  return {
    ...baseResult,
    verdict: "incompatible",
    compatible: false,
    hasEnoughUarts: false,
    code: FLIGHT_CONTROLLER_RADIO_RECEIVER_VIDEO_TRANSMITTER_GPS_MODULE_COMPATIBILITY_CODES.hasTooFewUartsForRadioReceiverVideoTransmitterAndGpsModule,
    incompatibilityMessages: [insufficientUartMessage],
    message:
      `${insufficientUartMessage} ` +
      `Le budget UART est insuffisant de ${formatUartCount(Math.abs(remainingUartCount))}.`,
  };
}
