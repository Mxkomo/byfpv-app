import type { FrameSpecifications } from "@/features/catalog/frame-specifications";
import type { PropellerSpecifications } from "@/features/catalog/propeller-specifications";

export const FRAME_PROPELLER_COMPATIBILITY_CODES = {
  fitsFrame: "PROP_DIAMETER_FITS_FRAME",
  exceedsFrameLimit: "PROP_DIAMETER_EXCEEDS_FRAME_LIMIT",
} as const;

type FramePropellerCompatibilityCode =
  (typeof FRAME_PROPELLER_COMPATIBILITY_CODES)[keyof typeof FRAME_PROPELLER_COMPATIBILITY_CODES];

type FramePropellerCompatibilityBase = {
  code: FramePropellerCompatibilityCode;
  message: string;
  frameMaxPropSizeInches: number;
  propellerDiameterInches: number;
};

export type FramePropellerCompatibilityResult =
  | (FramePropellerCompatibilityBase & {
      compatible: true;
      code: typeof FRAME_PROPELLER_COMPATIBILITY_CODES.fitsFrame;
    })
  | (FramePropellerCompatibilityBase & {
      compatible: false;
      code: typeof FRAME_PROPELLER_COMPATIBILITY_CODES.exceedsFrameLimit;
    });

// Vérifie uniquement le diamètre : l'égalité est compatible.
// Les autres contraintes physiques seront évaluées plus tard.
// Les entrées doivent déjà avoir été validées avec les schémas Zod du catalogue.
export function checkFramePropellerCompatibility(
  frame: FrameSpecifications,
  propeller: PropellerSpecifications,
): FramePropellerCompatibilityResult {
  const frameMaxPropSizeInches = frame.max_prop_size_inches;
  const propellerDiameterInches = propeller.diameter_inches;

  if (propellerDiameterInches <= frameMaxPropSizeInches) {
    return {
      compatible: true,
      code: FRAME_PROPELLER_COMPATIBILITY_CODES.fitsFrame,
      message: `L’hélice de ${propellerDiameterInches} pouces est compatible avec la limite frame de ${frameMaxPropSizeInches} pouces.`,
      frameMaxPropSizeInches,
      propellerDiameterInches,
    };
  }

  return {
    compatible: false,
    code: FRAME_PROPELLER_COMPATIBILITY_CODES.exceedsFrameLimit,
    message: `L’hélice de ${propellerDiameterInches} pouces dépasse la limite frame de ${frameMaxPropSizeInches} pouces.`,
    frameMaxPropSizeInches,
    propellerDiameterInches,
  };
}
