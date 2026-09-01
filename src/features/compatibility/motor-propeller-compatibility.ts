import type { MotorSpecifications } from "@/features/catalog/motor-specifications";
import type { PropellerSpecifications } from "@/features/catalog/propeller-specifications";
import { findMissingCompatibilityFields } from "./compatibility-missing-data";
import { normalizeCompatibilityString } from "./normalize-compatibility-string";
import type { CompatibilityCheckOutcome } from "./compatibility-verdict";

export const MOTOR_PROPELLER_COMPATIBILITY_CODES = {
  fitsMotor: "PROPELLER_MOUNT_TYPE_FITS_MOTOR",
  doesNotFitMotor: "PROPELLER_MOUNT_TYPE_DOES_NOT_FIT_MOTOR",
  missingData: "MOTOR_PROPELLER_COMPATIBILITY_MISSING_DATA",
} as const;

type MotorPropellerCompatibilityCode =
  (typeof MOTOR_PROPELLER_COMPATIBILITY_CODES)[keyof typeof MOTOR_PROPELLER_COMPATIBILITY_CODES];

/** `mount_type` has no reliable source on any AliExpress propeller listing
 * checked (see docs/propeller-import-blocked-missing-specs.md) — widened
 * independently of the catalog schema, which still requires it today. See
 * Priority 5 design in compatibility-verdict.ts. */
type PropellerWithNullableMountType = Omit<
  PropellerSpecifications,
  "mount_type"
> & {
  mount_type: string | null;
};

/** `propeller_mount_type` has no reliable source for some AliExpress motor
 * listings (e.g. T-Motor Velox V2207 V2 1750KV — undocumented in title and
 * manufacturer page alike). Same widening as PropellerWithNullableMountType
 * above. See Priority 5 design in compatibility-verdict.ts. */
type MotorWithNullablePropellerMountType = Omit<
  MotorSpecifications,
  "propeller_mount_type"
> & {
  propeller_mount_type: string | null;
};

type MotorPropellerCompatibilityContext = {
  code: MotorPropellerCompatibilityCode;
  motorPropellerMountType: string | null;
  propellerMountType: string | null;
};

export type MotorPropellerCompatibilityResult =
  CompatibilityCheckOutcome<MotorPropellerCompatibilityContext>;

// Vérifie uniquement l'égalité exacte entre les types de montage moteur et hélice.
// Le diamètre d'hélice, la frame, le KV, la batterie, le stator, le poids moteur,
// l'axe, le pitch, les pales, le sens de rotation et le montage moteur-frame
// seront évalués par des règles séparées.
// Les entrées doivent déjà avoir été validées avec les schémas Zod du catalogue.
export function checkMotorPropellerCompatibility(
  motor: MotorWithNullablePropellerMountType,
  propeller: PropellerWithNullableMountType,
): MotorPropellerCompatibilityResult {
  const motorPropellerMountType = motor.propeller_mount_type;
  const propellerMountType = propeller.mount_type;

  const missingFields = findMissingCompatibilityFields([
    {
      component: "motor",
      field: "propeller_mount_type",
      value: motorPropellerMountType,
    },
    {
      component: "propeller",
      field: "mount_type",
      value: propellerMountType,
    },
  ]);

  if (missingFields.length > 0) {
    return {
      verdict: "missing-data",
      compatible: false,
      code: MOTOR_PROPELLER_COMPATIBILITY_CODES.missingData,
      message:
        "Le type de montage de l'hélice n'est pas renseigné : la " +
        "compatibilité avec le moteur ne peut pas être vérifiée.",
      missingFields,
      motorPropellerMountType,
      propellerMountType,
    };
  }

  const confirmedMotorPropellerMountType = motorPropellerMountType as string;
  const confirmedPropellerMountType = propellerMountType as string;

  if (
    normalizeCompatibilityString(confirmedMotorPropellerMountType) ===
    normalizeCompatibilityString(confirmedPropellerMountType)
  ) {
    return {
      verdict: "compatible",
      compatible: true,
      code: MOTOR_PROPELLER_COMPATIBILITY_CODES.fitsMotor,
      message: `Le montage moteur ${motorPropellerMountType} est compatible avec le montage hélice ${propellerMountType}.`,
      motorPropellerMountType,
      propellerMountType,
    };
  }

  return {
    verdict: "incompatible",
    compatible: false,
    code: MOTOR_PROPELLER_COMPATIBILITY_CODES.doesNotFitMotor,
    message: `Le moteur attend le montage ${motorPropellerMountType}, mais l'hélice fournit le montage ${propellerMountType}. Les deux types ne correspondent pas.`,
    incompatibilityMessages: [
      `Le moteur attend le montage ${motorPropellerMountType}, mais l'hélice fournit le montage ${propellerMountType}. Les deux types ne correspondent pas.`,
    ],
    motorPropellerMountType,
    propellerMountType,
  };
}
