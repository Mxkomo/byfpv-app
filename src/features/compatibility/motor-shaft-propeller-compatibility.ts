import type { MotorSpecifications } from "@/features/catalog/motor-specifications";
import type { PropellerSpecifications } from "@/features/catalog/propeller-specifications";
import type { CompatibilityCheckOutcome } from "./compatibility-verdict";

export const MOTOR_SHAFT_PROPELLER_COMPATIBILITY_CODES = {
  fits: "PROPELLER_HOLE_FITS_MOTOR_SHAFT",
  mismatch: "PROPELLER_HOLE_DIFFERS_FROM_MOTOR_SHAFT",
} as const;

/** Listings round hole and shaft sizes differently (1 / 1.0, 1.5 / 1.50). */
const SHAFT_TOLERANCE_MM = 0.05;

/** Press-fit micro shafts (tinywhoop 1 / 1.5 mm, up to 2 mm): the prop's
 * hole sits directly on the shaft. Larger motors are left out on purpose:
 * their listed shaft is not what the prop sits on — the Emax ECO III 2207
 * and RCinPower SmooX 2306 list a 4 mm shaft and take M5 props on a
 * threaded prop mount — so comparing it to a 5 mm hole would be wrong. */
const PRESS_FIT_MAX_SHAFT_MM = 2;

type MotorShaftPropellerCompatibilityContext = {
  code: (typeof MOTOR_SHAFT_PROPELLER_COMPATIBILITY_CODES)[keyof typeof MOTOR_SHAFT_PROPELLER_COMPATIBILITY_CODES];
  motorShaftDiameterMm: number;
  propellerShaftHoleMm: number;
};

export type MotorShaftPropellerCompatibilityResult =
  CompatibilityCheckOutcome<MotorShaftPropellerCompatibilityContext>;

/**
 * A press-fit propeller's hole must match the motor shaft: a 1.5 mm whoop
 * prop spins loose on a 1 mm shaft, a 1 mm one doesn't go on 1.5 mm.
 * Returns null when a value is unknown or either side is above
 * PRESS_FIT_MAX_SHAFT_MM (not a press-fit pair).
 */
export function checkMotorShaftPropellerCompatibility(
  motor: Pick<MotorSpecifications, "shaft_diameter_mm">,
  propeller: Pick<PropellerSpecifications, "shaft_hole_mm">,
): MotorShaftPropellerCompatibilityResult | null {
  const motorShaftDiameterMm = motor.shaft_diameter_mm;
  const propellerShaftHoleMm = propeller.shaft_hole_mm;
  if (
    typeof motorShaftDiameterMm !== "number" ||
    typeof propellerShaftHoleMm !== "number" ||
    motorShaftDiameterMm > PRESS_FIT_MAX_SHAFT_MM ||
    propellerShaftHoleMm > PRESS_FIT_MAX_SHAFT_MM
  ) {
    return null;
  }

  const context = { motorShaftDiameterMm, propellerShaftHoleMm };

  if (Math.abs(motorShaftDiameterMm - propellerShaftHoleMm) <= SHAFT_TOLERANCE_MM) {
    return {
      ...context,
      verdict: "compatible",
      compatible: true,
      code: MOTOR_SHAFT_PROPELLER_COMPATIBILITY_CODES.fits,
      message: `Le trou d'hélice de ${propellerShaftHoleMm} mm correspond à l'arbre moteur de ${motorShaftDiameterMm} mm.`,
    };
  }

  const message = `Le trou d'hélice de ${propellerShaftHoleMm} mm ne correspond pas à l'arbre moteur de ${motorShaftDiameterMm} mm.`;
  return {
    ...context,
    verdict: "incompatible",
    compatible: false,
    code: MOTOR_SHAFT_PROPELLER_COMPATIBILITY_CODES.mismatch,
    message,
    incompatibilityMessages: [message],
  };
}
