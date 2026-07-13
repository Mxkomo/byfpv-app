import type { FlightControllerSpecifications } from "@/features/catalog/flight-controller-specifications";
import type { GpsModuleSpecifications } from "@/features/catalog/gps-module-specifications";

export const FLIGHT_CONTROLLER_GPS_MODULE_COMPATIBILITY_CODES = {
  hasEnoughUartsForGpsModule:
    "FLIGHT_CONTROLLER_HAS_ENOUGH_UARTS_FOR_GPS_MODULE",
  hasTooFewUartsForGpsModule:
    "FLIGHT_CONTROLLER_HAS_TOO_FEW_UARTS_FOR_GPS_MODULE",
} as const;

type FlightControllerGpsModuleCompatibilityCode =
  (typeof FLIGHT_CONTROLLER_GPS_MODULE_COMPATIBILITY_CODES)[keyof typeof FLIGHT_CONTROLLER_GPS_MODULE_COMPATIBILITY_CODES];

type FlightControllerGpsModuleCompatibilityBase = {
  code: FlightControllerGpsModuleCompatibilityCode;
  message: string;
  flightControllerUartCount: number;
  gpsModuleUartCountRequired: number;
  remainingUartCount: number;
};

export type FlightControllerGpsModuleCompatibilityResult =
  | (FlightControllerGpsModuleCompatibilityBase & {
      compatible: true;
      code: typeof FLIGHT_CONTROLLER_GPS_MODULE_COMPATIBILITY_CODES.hasEnoughUartsForGpsModule;
      hasEnoughUarts: true;
      incompatibilityMessages: [];
    })
  | (FlightControllerGpsModuleCompatibilityBase & {
      compatible: false;
      code: typeof FLIGHT_CONTROLLER_GPS_MODULE_COMPATIBILITY_CODES.hasTooFewUartsForGpsModule;
      hasEnoughUarts: false;
      incompatibilityMessages: [string];
    });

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
  flightController: FlightControllerSpecifications,
  gpsModule: GpsModuleSpecifications,
): FlightControllerGpsModuleCompatibilityResult {
  const flightControllerUartCount = flightController.uart_count;
  const gpsModuleUartCountRequired = gpsModule.uart_count_required;

  const compatible =
    flightControllerUartCount >= gpsModuleUartCountRequired;

  const remainingUartCount =
    flightControllerUartCount - gpsModuleUartCountRequired;

  const baseResult = {
    flightControllerUartCount,
    gpsModuleUartCountRequired,
    remainingUartCount,
  };

  if (compatible) {
    return {
      ...baseResult,
      compatible: true,
      hasEnoughUarts: true,
      code: FLIGHT_CONTROLLER_GPS_MODULE_COMPATIBILITY_CODES.hasEnoughUartsForGpsModule,
      incompatibilityMessages: [],
      message:
        `Le contrôleur de vol dispose de ${formatUartCount(flightControllerUartCount)} ` +
        `pour ${formatUartCount(gpsModuleUartCountRequired)} requis par le module GPS. ` +
        `Il reste ${formatUartCount(remainingUartCount)}.`,
    };
  }

  const insufficientUartMessage = buildInsufficientUartMessage(
    flightControllerUartCount,
    gpsModuleUartCountRequired,
  );

  return {
    ...baseResult,
    compatible: false,
    hasEnoughUarts: false,
    code: FLIGHT_CONTROLLER_GPS_MODULE_COMPATIBILITY_CODES.hasTooFewUartsForGpsModule,
    incompatibilityMessages: [insufficientUartMessage],
    message:
      `${insufficientUartMessage} ` +
      `Le budget UART est insuffisant de ${formatUartCount(Math.abs(remainingUartCount))}.`,
  };
}
