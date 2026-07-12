import type { MotorSpecifications } from "@/features/catalog/motor-specifications";
import type { PropellerSpecifications } from "@/features/catalog/propeller-specifications";

export const MOTOR_PROPELLER_COMPATIBILITY_CODES = {
  fitsMotor: "PROPELLER_MOUNT_TYPE_FITS_MOTOR",
  doesNotFitMotor: "PROPELLER_MOUNT_TYPE_DOES_NOT_FIT_MOTOR",
} as const;

type MotorPropellerCompatibilityCode =
  (typeof MOTOR_PROPELLER_COMPATIBILITY_CODES)[keyof typeof MOTOR_PROPELLER_COMPATIBILITY_CODES];

type MotorPropellerCompatibilityBase = {
  code: MotorPropellerCompatibilityCode;
  message: string;
  motorPropellerMountType: string;
  propellerMountType: string;
};

export type MotorPropellerCompatibilityResult =
  | (MotorPropellerCompatibilityBase & {
      compatible: true;
      code: typeof MOTOR_PROPELLER_COMPATIBILITY_CODES.fitsMotor;
    })
  | (MotorPropellerCompatibilityBase & {
      compatible: false;
      code: typeof MOTOR_PROPELLER_COMPATIBILITY_CODES.doesNotFitMotor;
    });

// Vérifie uniquement l'égalité exacte entre les types de montage moteur et hélice.
// Le diamètre d'hélice, la frame, le KV, la batterie, le stator, le poids moteur,
// l'axe, le pitch, les pales, le sens de rotation et le montage moteur-frame
// seront évalués par des règles séparées.
// Les entrées doivent déjà avoir été validées avec les schémas Zod du catalogue.
export function checkMotorPropellerCompatibility(
  motor: MotorSpecifications,
  propeller: PropellerSpecifications,
): MotorPropellerCompatibilityResult {
  const motorPropellerMountType = motor.propeller_mount_type;
  const propellerMountType = propeller.mount_type;

  if (motorPropellerMountType === propellerMountType) {
    return {
      compatible: true,
      code: MOTOR_PROPELLER_COMPATIBILITY_CODES.fitsMotor,
      message: `Le montage moteur ${motorPropellerMountType} est compatible avec le montage hélice ${propellerMountType}.`,
      motorPropellerMountType,
      propellerMountType,
    };
  }

  return {
    compatible: false,
    code: MOTOR_PROPELLER_COMPATIBILITY_CODES.doesNotFitMotor,
    message: `Le moteur attend le montage ${motorPropellerMountType}, mais l'hélice fournit le montage ${propellerMountType}. Les deux types ne correspondent pas.`,
    motorPropellerMountType,
    propellerMountType,
  };
}
