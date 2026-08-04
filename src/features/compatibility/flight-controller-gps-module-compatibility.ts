import type { FlightControllerSpecifications } from "@/features/catalog/flight-controller-specifications";
import type { GpsModuleSpecifications } from "@/features/catalog/gps-module-specifications";
import { findMissingCompatibilityFields } from "./compatibility-missing-data";
import type { CompatibilityCheckOutcome } from "./compatibility-verdict";

export const FLIGHT_CONTROLLER_GPS_MODULE_COMPATIBILITY_CODES = {
  hasEnoughUartsForGpsModule:
    "FLIGHT_CONTROLLER_HAS_ENOUGH_UARTS_FOR_GPS_MODULE",
  hasTooFewUartsForGpsModule:
    "FLIGHT_CONTROLLER_HAS_TOO_FEW_UARTS_FOR_GPS_MODULE",
  missingData: "FLIGHT_CONTROLLER_GPS_MODULE_COMPATIBILITY_MISSING_DATA",
} as const;

type FlightControllerGpsModuleCompatibilityCode =
  (typeof FLIGHT_CONTROLLER_GPS_MODULE_COMPATIBILITY_CODES)[keyof typeof FLIGHT_CONTROLLER_GPS_MODULE_COMPATIBILITY_CODES];

/** `uart_count` (FC, supply side — fabricated on the SoloGood stack) is
 * widened independently of the catalog schema, which still requires it
 * today. See Priority 5 design in compatibility-verdict.ts. */
type FlightControllerWithNullableUartCount = Omit<
  FlightControllerSpecifications,
  "uart_count"
> & {
  uart_count: number | null;
};

type FlightControllerGpsModuleCompatibilityContext = {
  code: FlightControllerGpsModuleCompatibilityCode;
  flightControllerUartCount: number | null;
  gpsModuleUartCountRequired: number;
  remainingUartCount: number | null;
  hasEnoughUarts: boolean;
  incompatibilityMessages: string[];
};

export type FlightControllerGpsModuleCompatibilityResult =
  CompatibilityCheckOutcome<FlightControllerGpsModuleCompatibilityContext>;

function formatUartCount(count: number) {
  return `${count} UART`;
}

function buildInsufficientUartMessage(
  flightControllerUartCount: number,
  gpsModuleUartCountRequired: number,
) {
  return (
    `Le contrôleur de vol dispose de ${formatUartCount(flightControllerUartCount)}, ` +
    `mais le module GPS nécessite ${formatUartCount(gpsModuleUartCountRequired)}.`
  );
}

// Vérifie uniquement le budget UART direct entre le contrôleur de vol et le GPS.
// La connexion FC, les constellations, la fréquence de mise à jour, la précision,
// les temps de démarrage, les tensions, le compas, l'antenne, le poids et les
// autres propriétés du contrôleur de vol sont ignorés.
// Les entrées doivent déjà avoir été validées avec les schémas Zod du catalogue.
export function checkFlightControllerGpsModuleCompatibility(
  flightController: FlightControllerWithNullableUartCount,
  gpsModule: GpsModuleSpecifications,
): FlightControllerGpsModuleCompatibilityResult {
  const flightControllerUartCount = flightController.uart_count;
  const gpsModuleUartCountRequired = gpsModule.uart_count_required;

  const missingFields = findMissingCompatibilityFields([
    {
      component: "flightController",
      field: "uart_count",
      value: flightControllerUartCount,
    },
  ]);

  if (missingFields.length > 0) {
    return {
      verdict: "missing-data",
      compatible: false,
      code: FLIGHT_CONTROLLER_GPS_MODULE_COMPATIBILITY_CODES.missingData,
      message:
        "Le nombre d'UART du contrôleur de vol n'est pas renseigné : la " +
        "compatibilité avec le module GPS ne peut pas être vérifiée.",
      missingFields,
      flightControllerUartCount,
      gpsModuleUartCountRequired,
      remainingUartCount: null,
      hasEnoughUarts: false,
      incompatibilityMessages: [],
    };
  }

  const uartCount = flightControllerUartCount as number;
  const compatible = uartCount >= gpsModuleUartCountRequired;
  const remainingUartCount = uartCount - gpsModuleUartCountRequired;

  const baseResult = {
    flightControllerUartCount: uartCount,
    gpsModuleUartCountRequired,
    remainingUartCount,
  };

  if (compatible) {
    return {
      ...baseResult,
      verdict: "compatible",
      compatible: true,
      hasEnoughUarts: true,
      code: FLIGHT_CONTROLLER_GPS_MODULE_COMPATIBILITY_CODES.hasEnoughUartsForGpsModule,
      incompatibilityMessages: [],
      message:
        `Le contrôleur de vol dispose de ${formatUartCount(uartCount)} ` +
        `pour ${formatUartCount(gpsModuleUartCountRequired)} requis par le module GPS. ` +
        `Il reste ${formatUartCount(remainingUartCount)}.`,
    };
  }

  const insufficientUartMessage = buildInsufficientUartMessage(
    uartCount,
    gpsModuleUartCountRequired,
  );

  return {
    ...baseResult,
    verdict: "incompatible",
    compatible: false,
    hasEnoughUarts: false,
    code: FLIGHT_CONTROLLER_GPS_MODULE_COMPATIBILITY_CODES.hasTooFewUartsForGpsModule,
    incompatibilityMessages: [insufficientUartMessage],
    message:
      `${insufficientUartMessage} ` +
      `Le budget UART est insuffisant de ${formatUartCount(Math.abs(remainingUartCount))}.`,
  };
}
