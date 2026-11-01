import {
  getDigitalVtxSystemMountPatterns,
  type DigitalVtxSystemSpecifications,
} from "@/features/catalog/digital-vtx-system-specifications";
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
  systemMountPatternsMm: string[] | null;
  /** The system's first pattern the frame accepts — "compatible" only. */
  matchingMountPatternMm: string | null;
  frameDigitalVtxMountPatternsMm: string[] | null;
};

export type FrameDigitalVtxSystemCompatibilityResult =
  CompatibilityCheckOutcome<FrameDigitalVtxSystemCompatibilityContext>;

function formatMountPatterns(patterns: readonly string[]) {
  return patterns.map((pattern) => `${pattern} mm`).join(", ");
}

// Vérifie uniquement les entraxes de fixation, avec la même normalisation
// insensible à la casse/décimale que checkFrameMotorCompatibility
// (normalizeMountPatternMm) — un système propriétaire fermé n'a pas de
// règle de compatibilité fréquence/connecteur/récepteur : voir
// digital-vtx-system-specifications.ts. Les deux côtés sont des listes
// (l'O4 Air Unit Pro se fixe en 20 × 20 ou en 25,5 × 25,5) : compatible dès
// qu'un entraxe du système figure parmi ceux de la frame. Les deux sont
// nullables (système ou frame sans standard documenté) : une donnée
// manquante produit un verdict "missing-data" explicite plutôt qu'un faux
// compatible/incompatible (voir Priorité 5).
export function checkFrameDigitalVtxSystemCompatibility(
  frame: FrameSpecifications,
  system: Pick<DigitalVtxSystemSpecifications, "mount_patterns_mm" | "mount_pattern_mm">,
): FrameDigitalVtxSystemCompatibilityResult {
  const systemMountPatternsMm = getDigitalVtxSystemMountPatterns(system);
  const frameDigitalVtxMountPatternsMm = frame.digital_vtx_mount_patterns_mm;

  const missingFields = findMissingCompatibilityFields([
    {
      component: "digitalVtxSystem",
      field: "mount_patterns_mm",
      value: systemMountPatternsMm,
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
      systemMountPatternsMm,
      matchingMountPatternMm: null,
      frameDigitalVtxMountPatternsMm,
    };
  }

  // Non-null: findMissingCompatibilityFields already returned above otherwise.
  const systemPatterns = systemMountPatternsMm as string[];
  const framePatterns = frameDigitalVtxMountPatternsMm as string[];
  const normalizedFramePatterns = new Set(framePatterns.map(normalizeMountPatternMm));
  const matchingMountPatternMm =
    systemPatterns.find((pattern) =>
      normalizedFramePatterns.has(normalizeMountPatternMm(pattern)),
    ) ?? null;

  if (matchingMountPatternMm !== null) {
    return {
      verdict: "compatible",
      compatible: true,
      code: FRAME_DIGITAL_VTX_SYSTEM_COMPATIBILITY_CODES.fitsFrame,
      message: `Le motif ${matchingMountPatternMm} mm du système est accepté par la frame.`,
      systemMountPatternsMm: systemPatterns,
      matchingMountPatternMm,
      frameDigitalVtxMountPatternsMm: framePatterns,
    };
  }

  const message =
    `Aucun motif du système (${formatMountPatterns(systemPatterns)}) n'est accepté ` +
    `par la frame. Motifs acceptés : ${formatMountPatterns(framePatterns)}.`;
  return {
    verdict: "incompatible",
    compatible: false,
    code: FRAME_DIGITAL_VTX_SYSTEM_COMPATIBILITY_CODES.notSupportedByFrame,
    message,
    incompatibilityMessages: [message],
    systemMountPatternsMm: systemPatterns,
    matchingMountPatternMm: null,
    frameDigitalVtxMountPatternsMm: framePatterns,
  };
}
