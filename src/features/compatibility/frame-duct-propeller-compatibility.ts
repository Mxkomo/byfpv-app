import type { FrameSpecifications } from "@/features/catalog/frame-specifications";
import type { PropellerSpecifications } from "@/features/catalog/propeller-specifications";
import type { CompatibilityCheckOutcome } from "./compatibility-verdict";

export const FRAME_DUCT_PROPELLER_COMPATIBILITY_CODES = {
  fits: "PROPELLER_FITS_FRAME_DUCTS",
  mismatch: "PROPELLER_DOES_NOT_FIT_FRAME_DUCTS",
} as const;

const MM_PER_INCH = 25.4;

/** A whoop prop's nominal size and its inch notation differ by up to about
 * a millimetre ("31 mm" Gemfan 1219S, "1.2 inch" = 30.5 mm Gemfan 1207,
 * 1610 = 1.6 inch = 40.6 mm for a 40 mm duct). Beyond that the prop is
 * either too big for the duct or another size class (31 mm in a 40 mm
 * duct). */
const DUCT_TOLERANCE_MM = 1.5;

type FrameDuctPropellerCompatibilityContext = {
  code: (typeof FRAME_DUCT_PROPELLER_COMPATIBILITY_CODES)[keyof typeof FRAME_DUCT_PROPELLER_COMPATIBILITY_CODES];
  frameDuctDiameterMm: number;
  propellerDiameterMm: number;
};

export type FrameDuctPropellerCompatibilityResult =
  CompatibilityCheckOutcome<FrameDuctPropellerCompatibilityContext>;

/**
 * A ducted frame takes one propeller size: the one its ducts are made for
 * (frame.duct_diameter_mm). Unlike the open-frame maximum
 * (checkFramePropellerCompatibility), a smaller prop is wrong too. Returns
 * null for a frame without ducts or an unknown diameter.
 */
export function checkFrameDuctPropellerCompatibility(
  frame: Pick<FrameSpecifications, "duct_diameter_mm">,
  propeller: Pick<PropellerSpecifications, "diameter_inches">,
): FrameDuctPropellerCompatibilityResult | null {
  const frameDuctDiameterMm = frame.duct_diameter_mm;
  if (typeof frameDuctDiameterMm !== "number" || typeof propeller.diameter_inches !== "number") {
    return null;
  }
  const propellerDiameterMm = Math.round(propeller.diameter_inches * MM_PER_INCH * 10) / 10;
  const context = { frameDuctDiameterMm, propellerDiameterMm };

  if (Math.abs(propellerDiameterMm - frameDuctDiameterMm) <= DUCT_TOLERANCE_MM) {
    return {
      ...context,
      verdict: "compatible",
      compatible: true,
      code: FRAME_DUCT_PROPELLER_COMPATIBILITY_CODES.fits,
      message: `L'hélice de ${propellerDiameterMm} mm correspond aux conduits de ${frameDuctDiameterMm} mm de la frame.`,
    };
  }

  const message = `L'hélice de ${propellerDiameterMm} mm ne correspond pas aux conduits de la frame, prévus pour des hélices de ${frameDuctDiameterMm} mm.`;
  return {
    ...context,
    verdict: "incompatible",
    compatible: false,
    code: FRAME_DUCT_PROPELLER_COMPATIBILITY_CODES.mismatch,
    message,
    incompatibilityMessages: [message],
  };
}
