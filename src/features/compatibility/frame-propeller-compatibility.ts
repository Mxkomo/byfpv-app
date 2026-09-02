import type { FrameSpecifications } from "@/features/catalog/frame-specifications";
import type { PropellerSpecifications } from "@/features/catalog/propeller-specifications";
import type { CompatibilityCheckOutcome } from "./compatibility-verdict";

export const FRAME_PROPELLER_COMPATIBILITY_CODES = {
  fitsFrame: "PROP_DIAMETER_FITS_FRAME",
  exceedsFrameLimitWithinTolerance:
    "PROP_DIAMETER_EXCEEDS_FRAME_LIMIT_WITHIN_TOLERANCE",
  exceedsFrameLimit: "PROP_DIAMETER_EXCEEDS_FRAME_LIMIT",
} as const;

type FramePropellerCompatibilityCode =
  (typeof FRAME_PROPELLER_COMPATIBILITY_CODES)[keyof typeof FRAME_PROPELLER_COMPATIBILITY_CODES];

/** Au-delà du diamètre théorique d'une frame, un léger dépassement reste
 * souvent volable en pratique (montage moteur légèrement en biais, hélice
 * juste au-dessus du nominal) — voir les signalements utilisateurs sur les
 * frames 5" refusant des hélices 5.1"/5.5". Un dépassement dans cette
 * marge passe en verdict "warning" (sélectionnable, avec un message
 * d'avertissement) plutôt qu'en "incompatible" strict. */
const PROP_DIAMETER_TOLERANCE_INCHES = 0.3;

type FramePropellerCompatibilityContext = {
  code: FramePropellerCompatibilityCode;
  frameMaxPropSizeInches: number;
  propellerDiameterInches: number;
};

export type FramePropellerCompatibilityResult =
  CompatibilityCheckOutcome<FramePropellerCompatibilityContext>;

// Vérifie uniquement le diamètre, avec une marge de tolérance au-dessus de
// la limite théorique de la frame (voir PROP_DIAMETER_TOLERANCE_INCHES).
// Les autres contraintes physiques seront évaluées plus tard.
// Les entrées doivent déjà avoir été validées avec les schémas Zod du catalogue.
export function checkFramePropellerCompatibility(
  frame: FrameSpecifications,
  propeller: PropellerSpecifications,
): FramePropellerCompatibilityResult {
  const frameMaxPropSizeInches = frame.max_prop_size_inches;
  const propellerDiameterInches = propeller.diameter_inches;
  const baseContext = { frameMaxPropSizeInches, propellerDiameterInches };

  if (propellerDiameterInches <= frameMaxPropSizeInches) {
    return {
      ...baseContext,
      verdict: "compatible",
      compatible: true,
      code: FRAME_PROPELLER_COMPATIBILITY_CODES.fitsFrame,
      message: `L’hélice de ${propellerDiameterInches} pouces est compatible avec la limite frame de ${frameMaxPropSizeInches} pouces.`,
    };
  }

  if (
    propellerDiameterInches <=
    frameMaxPropSizeInches + PROP_DIAMETER_TOLERANCE_INCHES
  ) {
    const message =
      `Cette taille dépasse légèrement la limite officielle (${frameMaxPropSizeInches} pouces), ` +
      `mais peut fonctionner selon le montage moteur. À vérifier sur ta frame.`;

    return {
      ...baseContext,
      verdict: "warning",
      compatible: true,
      code: FRAME_PROPELLER_COMPATIBILITY_CODES.exceedsFrameLimitWithinTolerance,
      message,
      warningMessages: [message],
    };
  }

  const message = `L’hélice de ${propellerDiameterInches} pouces dépasse la limite frame de ${frameMaxPropSizeInches} pouces.`;

  return {
    ...baseContext,
    verdict: "incompatible",
    compatible: false,
    code: FRAME_PROPELLER_COMPATIBILITY_CODES.exceedsFrameLimit,
    message,
    incompatibilityMessages: [message],
  };
}
