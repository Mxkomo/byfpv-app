import type { EscSpecifications } from "@/features/catalog/esc-specifications";
import type { FlightControllerSpecifications } from "@/features/catalog/flight-controller-specifications";
import { normalizeCompatibilityString } from "./normalize-compatibility-string";

export const ESC_FLIGHT_CONTROLLER_COMPATIBILITY_CODES = {
  compatible: "ESC_FLIGHT_CONTROLLER_COMPATIBLE",
  mountPatternMismatch: "ESC_FLIGHT_CONTROLLER_MOUNT_PATTERN_MISMATCH",
  insufficientMotorOutputs:
    "ESC_FLIGHT_CONTROLLER_INSUFFICIENT_MOTOR_OUTPUTS",
  mountPatternAndMotorOutputCountMismatch:
    "ESC_FLIGHT_CONTROLLER_MOUNT_PATTERN_AND_MOTOR_OUTPUT_COUNT_MISMATCH",
} as const;

type EscFlightControllerCompatibilityCode =
  (typeof ESC_FLIGHT_CONTROLLER_COMPATIBILITY_CODES)[keyof typeof ESC_FLIGHT_CONTROLLER_COMPATIBILITY_CODES];

type EscFlightControllerCompatibilityBase = {
  code: EscFlightControllerCompatibilityCode;
  message: string;
  escMountPatternMm: string;
  flightControllerMountPatternMm: string;
  escMotorOutputCount: number;
  flightControllerMotorOutputCount: number;
  mountPatternMatches: boolean;
  motorOutputCountFits: boolean;
};

export type EscFlightControllerCompatibilityResult =
  | (EscFlightControllerCompatibilityBase & {
      compatible: true;
      code: typeof ESC_FLIGHT_CONTROLLER_COMPATIBILITY_CODES.compatible;
      mountPatternMatches: true;
      motorOutputCountFits: true;
    })
  | (EscFlightControllerCompatibilityBase & {
      compatible: false;
      code:
        | typeof ESC_FLIGHT_CONTROLLER_COMPATIBILITY_CODES.mountPatternMismatch
        | typeof ESC_FLIGHT_CONTROLLER_COMPATIBILITY_CODES.insufficientMotorOutputs
        | typeof ESC_FLIGHT_CONTROLLER_COMPATIBILITY_CODES.mountPatternAndMotorOutputCountMismatch;
    });

function formatMountPattern(pattern: string) {
  return `${pattern} mm`;
}

function formatMotorOutputCount(count: number) {
  return `${count} sortie${count > 1 ? "s" : ""} moteur`;
}

// Vérifie uniquement le motif de montage ESC-FC et le nombre de sorties moteur.
// Les plages de cellules, le courant ESC, le firmware, les connecteurs, le MCU,
// le gyroscope, les UART, l'OSD, la blackbox, le baromètre et le poids sont ignorés.
// Les entrées doivent déjà avoir été validées avec les schémas Zod du catalogue.
export function checkEscFlightControllerCompatibility(
  esc: EscSpecifications,
  flightController: FlightControllerSpecifications,
): EscFlightControllerCompatibilityResult {
  const escMountPatternMm = esc.mount_pattern_mm;
  const flightControllerMountPatternMm = flightController.mount_pattern_mm;
  const escMotorOutputCount = esc.motor_output_count;
  const flightControllerMotorOutputCount =
    flightController.motor_output_count;
  const mountPatternMatches =
    normalizeCompatibilityString(escMountPatternMm) ===
    normalizeCompatibilityString(flightControllerMountPatternMm);
  const motorOutputCountFits =
    flightControllerMotorOutputCount >= escMotorOutputCount;
  const baseResult = {
    escMountPatternMm,
    flightControllerMountPatternMm,
    escMotorOutputCount,
    flightControllerMotorOutputCount,
    mountPatternMatches,
    motorOutputCountFits,
  };

  if (mountPatternMatches && motorOutputCountFits) {
    return {
      ...baseResult,
      compatible: true,
      code: ESC_FLIGHT_CONTROLLER_COMPATIBILITY_CODES.compatible,
      mountPatternMatches: true,
      motorOutputCountFits: true,
      message:
        `L'ESC en ${formatMountPattern(escMountPatternMm)} et ` +
        `${formatMotorOutputCount(escMotorOutputCount)} est compatible avec ` +
        `le contrôleur de vol (${formatMotorOutputCount(flightControllerMotorOutputCount)}).`,
    };
  }

  if (!mountPatternMatches && !motorOutputCountFits) {
    return {
      ...baseResult,
      compatible: false,
      code: ESC_FLIGHT_CONTROLLER_COMPATIBILITY_CODES.mountPatternAndMotorOutputCountMismatch,
      message:
        `Le motif ESC ${formatMountPattern(escMountPatternMm)} ne correspond pas ` +
        `au motif FC ${formatMountPattern(flightControllerMountPatternMm)}, et ` +
        `le FC fournit ${formatMotorOutputCount(flightControllerMotorOutputCount)} ` +
        `pour un ESC qui demande ${formatMotorOutputCount(escMotorOutputCount)}.`,
    };
  }

  if (!mountPatternMatches) {
    return {
      ...baseResult,
      compatible: false,
      code: ESC_FLIGHT_CONTROLLER_COMPATIBILITY_CODES.mountPatternMismatch,
      message:
        `Le motif ESC ${formatMountPattern(escMountPatternMm)} ne correspond pas ` +
        `au motif FC ${formatMountPattern(flightControllerMountPatternMm)}.`,
    };
  }

  return {
    ...baseResult,
    compatible: false,
    code: ESC_FLIGHT_CONTROLLER_COMPATIBILITY_CODES.insufficientMotorOutputs,
    message:
      `Le FC fournit ${formatMotorOutputCount(flightControllerMotorOutputCount)}, ` +
      `mais l'ESC demande ${formatMotorOutputCount(escMotorOutputCount)}.`,
  };
}
