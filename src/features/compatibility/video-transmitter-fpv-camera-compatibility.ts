import type { FpvCameraSpecifications } from "@/features/catalog/fpv-camera-specifications";
import type { VideoTransmitterSpecifications } from "@/features/catalog/video-transmitter-specifications";

export const VIDEO_TRANSMITTER_FPV_CAMERA_COMPATIBILITY_CODES = {
  videoSystemMatches:
    "VIDEO_TRANSMITTER_VIDEO_SYSTEM_MATCHES_FPV_CAMERA_VIDEO_SYSTEM",
  videoSystemDiffers:
    "VIDEO_TRANSMITTER_VIDEO_SYSTEM_DIFFERS_FROM_FPV_CAMERA_VIDEO_SYSTEM",
} as const;

type VideoTransmitterFpvCameraCompatibilityCode =
  (typeof VIDEO_TRANSMITTER_FPV_CAMERA_COMPATIBILITY_CODES)[keyof typeof VIDEO_TRANSMITTER_FPV_CAMERA_COMPATIBILITY_CODES];

type VideoTransmitterFpvCameraCompatibilityBase = {
  code: VideoTransmitterFpvCameraCompatibilityCode;
  message: string;
  videoTransmitterVideoSystem: string;
  fpvCameraVideoSystem: string;
};

export type VideoTransmitterFpvCameraCompatibilityResult =
  | (VideoTransmitterFpvCameraCompatibilityBase & {
      compatible: true;
      code: typeof VIDEO_TRANSMITTER_FPV_CAMERA_COMPATIBILITY_CODES.videoSystemMatches;
    })
  | (VideoTransmitterFpvCameraCompatibilityBase & {
      compatible: false;
      code: typeof VIDEO_TRANSMITTER_FPV_CAMERA_COMPATIBILITY_CODES.videoSystemDiffers;
    });

// Vérifie uniquement l'égalité stricte du système vidéo entre le VTX et la caméra FPV.
// La fréquence, la puissance, la résolution, le frame rate, le ratio d'image,
// les tensions, le format mécanique et la largeur de caméra sont ignorés.
// Les entrées doivent déjà avoir été validées avec les schémas Zod du catalogue.
export function checkVideoTransmitterFpvCameraCompatibility(
  videoTransmitter: VideoTransmitterSpecifications,
  fpvCamera: FpvCameraSpecifications,
): VideoTransmitterFpvCameraCompatibilityResult {
  const videoTransmitterVideoSystem = videoTransmitter.video_system;
  const fpvCameraVideoSystem = fpvCamera.video_system;

  if (videoTransmitterVideoSystem === fpvCameraVideoSystem) {
    return {
      compatible: true,
      code: VIDEO_TRANSMITTER_FPV_CAMERA_COMPATIBILITY_CODES.videoSystemMatches,
      message: `Le VTX et la caméra FPV utilisent tous les deux le système vidéo ${videoTransmitterVideoSystem}.`,
      videoTransmitterVideoSystem,
      fpvCameraVideoSystem,
    };
  }

  return {
    compatible: false,
    code: VIDEO_TRANSMITTER_FPV_CAMERA_COMPATIBILITY_CODES.videoSystemDiffers,
    message:
      `Le VTX utilise le système vidéo ${videoTransmitterVideoSystem}, ` +
      `tandis que la caméra FPV utilise ${fpvCameraVideoSystem}.`,
    videoTransmitterVideoSystem,
    fpvCameraVideoSystem,
  };
}
