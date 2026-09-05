import type { FpvCameraSpecifications } from "@/features/catalog/fpv-camera-specifications";
import type { VideoTransmitterSpecifications } from "@/features/catalog/video-transmitter-specifications";
import { findMissingCompatibilityFields } from "./compatibility-missing-data";
import { normalizeCompatibilityString } from "./normalize-compatibility-string";
import type { CompatibilityCheckOutcome } from "./compatibility-verdict";

export const VIDEO_TRANSMITTER_FPV_CAMERA_COMPATIBILITY_CODES = {
  videoSystemMatches:
    "VIDEO_TRANSMITTER_VIDEO_SYSTEM_MATCHES_FPV_CAMERA_VIDEO_SYSTEM",
  videoSystemDiffers:
    "VIDEO_TRANSMITTER_VIDEO_SYSTEM_DIFFERS_FROM_FPV_CAMERA_VIDEO_SYSTEM",
  missingData: "VIDEO_TRANSMITTER_FPV_CAMERA_COMPATIBILITY_MISSING_DATA",
} as const;

type VideoTransmitterFpvCameraCompatibilityCode =
  (typeof VIDEO_TRANSMITTER_FPV_CAMERA_COMPATIBILITY_CODES)[keyof typeof VIDEO_TRANSMITTER_FPV_CAMERA_COMPATIBILITY_CODES];

/** `video_system` is required today on both the VTX and the FPV camera
 * schemas with no documented sourcing gap, but is widened the same
 * defensive way as every other equality check in this engine (see
 * motor-battery-compatibility.ts) so a future gap doesn't silently
 * misclassify missing data as incompatible (e.g. an analog VTX paired
 * with a camera whose video_system was never confirmed). */
type VideoTransmitterWithNullableVideoSystem = Omit<
  VideoTransmitterSpecifications,
  "video_system"
> & {
  video_system: string | null;
};

type FpvCameraWithNullableVideoSystem = Omit<
  FpvCameraSpecifications,
  "video_system"
> & {
  video_system: string | null;
};

type VideoTransmitterFpvCameraCompatibilityContext = {
  code: VideoTransmitterFpvCameraCompatibilityCode;
  videoTransmitterVideoSystem: string | null;
  fpvCameraVideoSystem: string | null;
};

export type VideoTransmitterFpvCameraCompatibilityResult =
  CompatibilityCheckOutcome<VideoTransmitterFpvCameraCompatibilityContext>;

const DIGITAL_VIDEO_SYSTEM_PATTERN = /digital|num[ée]rique/i;
const ANALOG_BROADCAST_FORMAT_PATTERN = /\b(pal|ntsc|secam)\b/i;

/**
 * PAL/NTSC/SECAM sont des standards de diffusion analogique (une
 * résolution/fréquence de rafraîchissement historique), pas des systèmes
 * vidéo distincts du "Analog" générique : une caméra PAL fonctionne
 * normalement avec n'importe quel VTX analogique, sans restriction de
 * format. `video_system` étant un champ texte libre du catalogue, on y
 * trouve indifféremment "Analog", "PAL", "NTSC/PAL" pour des produits
 * pourtant tous analogiques. On recode donc les libellés de diffusion
 * analogique connus vers la valeur canonique "Analog" avant de comparer,
 * pour qu'ils ne produisent jamais une incompatibilité artificielle face
 * à "Analog" (ou entre eux). Un système explicitement qualifié de
 * numérique (ex. "Numérique HD (DJI Digital System, non NTSC/PAL)")
 * n'est jamais recodé, même s'il mentionne NTSC/PAL en négation.
 */
export function canonicalizeVideoSystem(value: string): string {
  if (DIGITAL_VIDEO_SYSTEM_PATTERN.test(value)) {
    return value;
  }

  return ANALOG_BROADCAST_FORMAT_PATTERN.test(value) ? "Analog" : value;
}

// Vérifie l'égalité du système vidéo (analogique/numérique) entre le VTX
// et la caméra FPV, après avoir replié les standards de diffusion
// analogique (PAL/NTSC/SECAM) sur "Analog" — voir canonicalizeVideoSystem.
// La fréquence, la puissance, la résolution, le frame rate, le ratio d'image,
// les tensions, le format mécanique et la largeur de caméra sont ignorés.
// Les entrées doivent déjà avoir été validées avec les schémas Zod du catalogue.
export function checkVideoTransmitterFpvCameraCompatibility(
  videoTransmitter: VideoTransmitterWithNullableVideoSystem,
  fpvCamera: FpvCameraWithNullableVideoSystem,
): VideoTransmitterFpvCameraCompatibilityResult {
  const videoTransmitterVideoSystem = videoTransmitter.video_system;
  const fpvCameraVideoSystem = fpvCamera.video_system;

  const missingFields = findMissingCompatibilityFields([
    {
      component: "videoTransmitter",
      field: "video_system",
      value: videoTransmitterVideoSystem,
    },
    {
      component: "fpvCamera",
      field: "video_system",
      value: fpvCameraVideoSystem,
    },
  ]);

  if (missingFields.length > 0) {
    return {
      verdict: "missing-data",
      compatible: false,
      code: VIDEO_TRANSMITTER_FPV_CAMERA_COMPATIBILITY_CODES.missingData,
      message:
        "Le système vidéo du VTX ou de la caméra FPV n'est pas renseigné : " +
        "la compatibilité ne peut pas être vérifiée.",
      missingFields,
      videoTransmitterVideoSystem,
      fpvCameraVideoSystem,
    };
  }

  const confirmedVideoTransmitterVideoSystem = videoTransmitterVideoSystem as string;
  const confirmedFpvCameraVideoSystem = fpvCameraVideoSystem as string;
  const videoTransmitterVideoSystemFamily = canonicalizeVideoSystem(
    confirmedVideoTransmitterVideoSystem,
  );
  const fpvCameraVideoSystemFamily = canonicalizeVideoSystem(
    confirmedFpvCameraVideoSystem,
  );

  if (
    normalizeCompatibilityString(videoTransmitterVideoSystemFamily) ===
    normalizeCompatibilityString(fpvCameraVideoSystemFamily)
  ) {
    const message =
      confirmedVideoTransmitterVideoSystem === confirmedFpvCameraVideoSystem
        ? `Le VTX et la caméra FPV utilisent tous les deux le système vidéo ${confirmedVideoTransmitterVideoSystem}.`
        : `Le VTX (${confirmedVideoTransmitterVideoSystem}) et la caméra FPV (${confirmedFpvCameraVideoSystem}) ` +
          `utilisent tous les deux un système vidéo ${videoTransmitterVideoSystemFamily}.`;

    return {
      verdict: "compatible",
      compatible: true,
      code: VIDEO_TRANSMITTER_FPV_CAMERA_COMPATIBILITY_CODES.videoSystemMatches,
      message,
      videoTransmitterVideoSystem: confirmedVideoTransmitterVideoSystem,
      fpvCameraVideoSystem: confirmedFpvCameraVideoSystem,
    };
  }

  const message =
    `Le VTX utilise le système vidéo ${confirmedVideoTransmitterVideoSystem}, ` +
    `tandis que la caméra FPV utilise ${confirmedFpvCameraVideoSystem}.`;

  return {
    verdict: "incompatible",
    compatible: false,
    code: VIDEO_TRANSMITTER_FPV_CAMERA_COMPATIBILITY_CODES.videoSystemDiffers,
    message,
    incompatibilityMessages: [message],
    videoTransmitterVideoSystem: confirmedVideoTransmitterVideoSystem,
    fpvCameraVideoSystem: confirmedFpvCameraVideoSystem,
  };
}
