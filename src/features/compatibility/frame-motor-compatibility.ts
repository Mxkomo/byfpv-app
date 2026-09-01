import type { FrameSpecifications } from "@/features/catalog/frame-specifications";
import type { MotorSpecifications } from "@/features/catalog/motor-specifications";
import { normalizeCompatibilityString } from "./normalize-compatibility-string";

export const FRAME_MOTOR_COMPATIBILITY_CODES = {
  fitsFrame: "MOTOR_MOUNT_PATTERN_FITS_FRAME",
  notSupportedByFrame: "MOTOR_MOUNT_PATTERN_NOT_SUPPORTED_BY_FRAME",
} as const;

type FrameMotorCompatibilityCode =
  (typeof FRAME_MOTOR_COMPATIBILITY_CODES)[keyof typeof FRAME_MOTOR_COMPATIBILITY_CODES];

type FrameMotorCompatibilityBase = {
  code: FrameMotorCompatibilityCode;
  message: string;
  motorMountPatternMm: string;
  frameMotorMountPatternsMm: string[];
};

export type FrameMotorCompatibilityResult =
  | (FrameMotorCompatibilityBase & {
      compatible: true;
      code: typeof FRAME_MOTOR_COMPATIBILITY_CODES.fitsFrame;
    })
  | (FrameMotorCompatibilityBase & {
      compatible: false;
      code: typeof FRAME_MOTOR_COMPATIBILITY_CODES.notSupportedByFrame;
    });

function formatMountPattern(pattern: string) {
  return `${pattern} mm`;
}

// Vérifie uniquement le motif de montage moteur avec une égalité exacte.
// Les dimensions du stator, le KV, la batterie, le poids, le montage d'hélice,
// l'axe moteur, la stack, le format de frame et les hélices seront évalués plus tard.
// Les entrées doivent déjà avoir été validées avec les schémas Zod du catalogue.
export function checkFrameMotorCompatibility(
  frame: FrameSpecifications,
  motor: MotorSpecifications,
): FrameMotorCompatibilityResult {
  const motorMountPatternMm = motor.mount_pattern_mm;
  const frameMotorMountPatternsMm = [...frame.motor_mount_patterns_mm];

  const normalizedMotorMountPatternMm =
    normalizeCompatibilityString(motorMountPatternMm);

  if (
    frame.motor_mount_patterns_mm.some(
      (pattern) =>
        normalizeCompatibilityString(pattern) === normalizedMotorMountPatternMm,
    )
  ) {
    return {
      compatible: true,
      code: FRAME_MOTOR_COMPATIBILITY_CODES.fitsFrame,
      message: `Le motif moteur ${formatMountPattern(motorMountPatternMm)} est accepté par la frame.`,
      motorMountPatternMm,
      frameMotorMountPatternsMm,
    };
  }

  return {
    compatible: false,
    code: FRAME_MOTOR_COMPATIBILITY_CODES.notSupportedByFrame,
    message: `Le motif moteur ${formatMountPattern(motorMountPatternMm)} n'est pas accepté par la frame. Motifs acceptés : ${frameMotorMountPatternsMm.map(formatMountPattern).join(", ")}.`,
    motorMountPatternMm,
    frameMotorMountPatternsMm,
  };
}
