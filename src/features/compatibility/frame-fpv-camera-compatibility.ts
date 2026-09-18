import type { FrameSpecifications } from "@/features/catalog/frame-specifications";
import type { FpvCameraSpecifications } from "@/features/catalog/fpv-camera-specifications";
import { findMissingCompatibilityFields } from "./compatibility-missing-data";
import type { CompatibilityCheckOutcome } from "./compatibility-verdict";
import { normalizeMountDimensionMm } from "./normalize-mount-pattern";

export const FRAME_FPV_CAMERA_COMPATIBILITY_CODES = {
  fitsFrame: "CAMERA_WIDTH_FITS_FRAME",
  notSupportedByFrame: "CAMERA_WIDTH_NOT_SUPPORTED_BY_FRAME",
  missingData: "FRAME_FPV_CAMERA_COMPATIBILITY_MISSING_DATA",
} as const;

type FrameFpvCameraCompatibilityCode =
  (typeof FRAME_FPV_CAMERA_COMPATIBILITY_CODES)[keyof typeof FRAME_FPV_CAMERA_COMPATIBILITY_CODES];

/** `camera_widths_mm` (frame) et `camera_width_mm` (caméra FPV) sont tous
 * deux nullable sur leur schéma catalogue respectif (sourcing AliExpress
 * incomplet sur certains modèles — voir frame-specifications.ts et
 * fpv-camera-specifications.ts), widened ici de la même façon défensive que
 * tout autre champ de compatibilité potentiellement manquant dans ce moteur
 * (voir motor-battery-compatibility.ts). */
type FrameWithNullableCameraWidths = Omit<
  FrameSpecifications,
  "camera_widths_mm"
> & {
  camera_widths_mm: number[] | null;
};

type FpvCameraWithNullableCameraWidth = Omit<
  FpvCameraSpecifications,
  "camera_width_mm"
> & {
  camera_width_mm: number | null;
};

type FrameFpvCameraCompatibilityContext = {
  code: FrameFpvCameraCompatibilityCode;
  frameCameraWidthsMm: number[] | null;
  fpvCameraWidthMm: number | null;
};

export type FrameFpvCameraCompatibilityResult =
  CompatibilityCheckOutcome<FrameFpvCameraCompatibilityContext>;

function formatCameraWidth(widthMm: number) {
  return `${widthMm} mm`;
}

// Vérifie uniquement si la largeur de la caméra FPV correspond à l'une des
// largeurs de plaque caméra supportées par la frame, avec la même
// tolérance par arrondi inférieur que le motif de montage moteur (voir
// normalizeMountDimensionMm) : "19" et "19.5" désignent la même largeur
// physique selon la convention d'arrondi du fabricant, comme pour le motif
// de montage moteur (frame-motor-compatibility.ts) — voir l'incident Mamba
// MK4 documenté dans normalize-mount-pattern.ts. Le format de caméra, le
// poids, le capteur, le système vidéo et tout le reste sont ignorés. Les
// entrées doivent déjà avoir été validées avec les schémas Zod du
// catalogue.
export function checkFrameFpvCameraCompatibility(
  frame: FrameWithNullableCameraWidths,
  fpvCamera: FpvCameraWithNullableCameraWidth,
): FrameFpvCameraCompatibilityResult {
  const frameCameraWidthsMm = frame.camera_widths_mm;
  const fpvCameraWidthMm = fpvCamera.camera_width_mm;

  const missingFields = findMissingCompatibilityFields([
    {
      component: "frame",
      field: "camera_widths_mm",
      value: frameCameraWidthsMm,
    },
    {
      component: "fpvCamera",
      field: "camera_width_mm",
      value: fpvCameraWidthMm,
    },
  ]);

  if (missingFields.length > 0) {
    return {
      verdict: "missing-data",
      compatible: false,
      code: FRAME_FPV_CAMERA_COMPATIBILITY_CODES.missingData,
      message:
        "La largeur de caméra supportée par la frame ou la largeur de la " +
        "caméra FPV n'est pas renseignée : la compatibilité ne peut pas " +
        "être vérifiée.",
      missingFields,
      frameCameraWidthsMm,
      fpvCameraWidthMm,
    };
  }

  const confirmedFrameCameraWidthsMm = frameCameraWidthsMm as number[];
  const confirmedFpvCameraWidthMm = fpvCameraWidthMm as number;

  const normalizedFpvCameraWidthMm = normalizeMountDimensionMm(
    confirmedFpvCameraWidthMm,
  );

  if (
    confirmedFrameCameraWidthsMm.some(
      (widthMm) =>
        normalizeMountDimensionMm(widthMm) === normalizedFpvCameraWidthMm,
    )
  ) {
    return {
      verdict: "compatible",
      compatible: true,
      code: FRAME_FPV_CAMERA_COMPATIBILITY_CODES.fitsFrame,
      message: `La caméra de ${formatCameraWidth(confirmedFpvCameraWidthMm)} est compatible avec la frame.`,
      frameCameraWidthsMm: confirmedFrameCameraWidthsMm,
      fpvCameraWidthMm: confirmedFpvCameraWidthMm,
    };
  }

  const message =
    `La caméra de ${formatCameraWidth(confirmedFpvCameraWidthMm)} n'est pas supportée par la frame. ` +
    `Largeurs acceptées : ${confirmedFrameCameraWidthsMm.map(formatCameraWidth).join(", ")}.`;

  return {
    verdict: "incompatible",
    compatible: false,
    code: FRAME_FPV_CAMERA_COMPATIBILITY_CODES.notSupportedByFrame,
    message,
    incompatibilityMessages: [message],
    frameCameraWidthsMm: confirmedFrameCameraWidthsMm,
    fpvCameraWidthMm: confirmedFpvCameraWidthMm,
  };
}
