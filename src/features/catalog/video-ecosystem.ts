import { z } from "zod";

// The four FPV video ecosystems: a camera and a VTX of different ecosystems
// don't talk to each other (a DJI camera on a Walksnail VTX shows nothing).
// `video_ecosystem` sits next to the coarser `video_system` text (Analog /
// PAL / Digital…) on cameras, VTXs, digital kits and the VTX integrated on
// a whoop AIO; it is optional and nullable — never deduced from the brand
// alone (Caddx, RunCam and Foxeer make analog cameras and digital ones; a
// "HD" camera isn't necessarily HDZero).
export const VIDEO_ECOSYSTEMS = ["analog", "dji", "walksnail", "hdzero"] as const;
export type VideoEcosystem = (typeof VIDEO_ECOSYSTEMS)[number];

export const DIGITAL_VIDEO_ECOSYSTEMS = ["dji", "walksnail", "hdzero"] as const satisfies readonly VideoEcosystem[];

export const videoEcosystemField = z
  .enum(VIDEO_ECOSYSTEMS, {
    error: `video_ecosystem doit valoir ${VIDEO_ECOSYSTEMS.join(", ")} ou null.`,
  })
  .nullable()
  .optional();

/** A digital kit is never analog. */
export const digitalVideoEcosystemField = z
  .enum(DIGITAL_VIDEO_ECOSYSTEMS, {
    error: `video_ecosystem doit valoir ${DIGITAL_VIDEO_ECOSYSTEMS.join(", ")} ou null.`,
  })
  .nullable()
  .optional();

// `video_system` is free text: "Analog", "PAL", "NTSC/PAL", "Digital",
// "Walksnail Avatar", "Numérique HD (DJI Digital System, non NTSC/PAL)"…
// A value explicitly called digital is never analog, even when it mentions
// NTSC/PAL in a negation.
export const DIGITAL_VIDEO_SYSTEM_PATTERN = /digital|num[ée]rique/i;
export const ANALOG_BROADCAST_FORMAT_PATTERN = /\b(pal|ntsc|secam)\b/i;
const ANALOG_VIDEO_SYSTEM_PATTERN = /\banalog/i;

export function isAnalogVideoSystem(videoSystem: string): boolean {
  if (DIGITAL_VIDEO_SYSTEM_PATTERN.test(videoSystem)) return false;
  return ANALOG_VIDEO_SYSTEM_PATTERN.test(videoSystem) || ANALOG_BROADCAST_FORMAT_PATTERN.test(videoSystem);
}

/** analog ⇔ an analog video_system; dji / walksnail / hdzero ⇔ a digital one. */
export function videoEcosystemMatchesVideoSystem(
  ecosystem: VideoEcosystem | null | undefined,
  videoSystem: string,
): boolean {
  if (ecosystem === null || ecosystem === undefined) return true;
  return (ecosystem === "analog") === isAnalogVideoSystem(videoSystem);
}

export const VIDEO_ECOSYSTEM_CONSISTENCY_MESSAGE =
  "video_ecosystem doit correspondre à video_system : « analog » pour un système analogique, « dji », « walksnail » ou « hdzero » pour un système numérique.";
