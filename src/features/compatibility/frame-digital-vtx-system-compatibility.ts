import type { DigitalVtxSystemSpecifications } from "@/features/catalog/digital-vtx-system-specifications";
import type { FrameSpecifications } from "@/features/catalog/frame-specifications";
import { findMissingCompatibilityFields } from "./compatibility-missing-data";
import type { CompatibilityCheckOutcome } from "./compatibility-verdict";
import { normalizeMountPatternMm } from "./normalize-mount-pattern";

export const FRAME_DIGITAL_VTX_SYSTEM_COMPATIBILITY_CODES = {
  fitsFrame: "DIGITAL_VTX_SYSTEM_MOUNT_PATTERN_FITS_FRAME",
  notSupportedByFrame: "DIGITAL_VTX_SYSTEM_MOUNT_PATTERN_NOT_SUPPORTED_BY_FRAME",
  missingData: "FRAME_DIGITAL_VTX_SYSTEM_COMPATIBILITY_MISSING_DATA",
} as const;

type FrameDigitalVtxSystemCompatibilityCode =
  (typeof FRAME_DIGITAL_VTX_SYSTEM_COMPATIBILITY_CODES)[keyof typeof FRAME_DIGITAL_VTX_SYSTEM_COMPATIBILITY_CODES];

type FrameDigitalVtxSystemCompatibilityContext = {
  code: FrameDigitalVtxSystemCompatibilityCode;
  systemMountPatternMm: string | null;
  frameDigitalVtxMountPatternsMm: string[] | null;
};

export type FrameDigitalVtxSystemCompatibilityResult =
  CompatibilityCheckOutcome<FrameDigitalVtxSystemCompatibilityContext>;

function formatMountPattern(pattern: string) {
  return `${pattern} mm`;
}

// Vérifie uniquement le motif de montage, avec la même normalisation
// insensible à la casse/décimale que checkFrameMotorCompatibility
// (normalizeMountPatternMm) — un système propriétaire fermé n'a pas de
// règle de compatibilité fréquence/connecteur/récepteur : voir
// digital-vtx-system-specifications.ts. mount_pattern_mm est nullable des
// deux côtés (système sans standard documenté, ou frame sans standard
// documenté pour ce type de montage) : une donnée manquante produit un
// verdict "missing-data" explicite plutôt qu'un faux compatible/incompatible
// (voir Priorité 5).
export function checkFrameDigitalVtxSystemCompatibility(
  frame: FrameSpecifications,
  system: DigitalVtxSystemSpecifications,
): FrameDigitalVtxSystemCompatibilityResult {
  const systemMountPatternMm = system.mount_pattern_mm;
  const frameDigitalVtxMountPatternsMm = frame.digital_vtx_mount_patterns_mm;

  const missingFields = findMissingCompatibilityFields([
    {
      component: "digitalVtxSystem",
      field: "mount_pattern_mm",
      value: systemMountPatternMm,
    },
    {
      component: "frame",
      field: "digital_vtx_mount_patterns_mm",
      value: frameDigitalVtxMountPatternsMm,
    },
  ]);

  if (missingFields.length > 0) {
    return {
      verdict: "missing-data",
      compatible: false,
      code: FRAME_DIGITAL_VTX_SYSTEM_COMPATIBILITY_CODES.missingData,
      message:
        "Le motif de montage du système vidéo numérique ou de la frame " +
        "n'est pas renseigné : la compatibilité ne peut pas être vérifiée.",
      missingFields,
      systemMountPatternMm,
      frameDigitalVtxMountPatternsMm,
    };
  }

  // Non-null: findMissingCompatibilityFields already returned above otherwise.
  const mountPatternMm = systemMountPatternMm as string;
  const frameMountPatternsMm = frameDigitalVtxMountPatternsMm as string[];
  const normalizedSystemMountPatternMm = normalizeMountPatternMm(mountPatternMm);

  if (
    frameMountPatternsMm.some(
      (pattern) =>
        normalizeMountPatternMm(pattern) === normalizedSystemMountPatternMm,
    )
  ) {
    return {
      verdict: "compatible",
      compatible: true,
      code: FRAME_DIGITAL_VTX_SYSTEM_COMPATIBILITY_CODES.fitsFrame,
      message: `Le motif ${formatMountPattern(mountPatternMm)} est accepté par la frame.`,
      systemMountPatternMm: mountPatternMm,
      frameDigitalVtxMountPatternsMm: frameMountPatternsMm,
    };
  }

  return {
    verdict: "incompatible",
    compatible: false,
    code: FRAME_DIGITAL_VTX_SYSTEM_COMPATIBILITY_CODES.notSupportedByFrame,
    message: `Le motif ${formatMountPattern(mountPatternMm)} n'est pas accepté par la frame. Motifs acceptés : ${frameMountPatternsMm.map(formatMountPattern).join(", ")}.`,
    incompatibilityMessages: [
      `Le motif ${formatMountPattern(mountPatternMm)} n'est pas accepté par la frame. Motifs acceptés : ${frameMountPatternsMm.map(formatMountPattern).join(", ")}.`,
    ],
    systemMountPatternMm: mountPatternMm,
    frameDigitalVtxMountPatternsMm: frameMountPatternsMm,
  };
}
