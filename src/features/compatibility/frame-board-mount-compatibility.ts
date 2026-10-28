import type { FrameSpecifications } from "@/features/catalog/frame-specifications";
import type { CompatibilityCheckOutcome } from "./compatibility-verdict";
import { areMountPatternsEquivalent } from "./normalize-mount-pattern";

export const FRAME_BOARD_MOUNT_COMPATIBILITY_CODES = {
  fitsFrame: "BOARD_MOUNT_PATTERN_FITS_FRAME",
  notSupportedByFrame: "BOARD_MOUNT_PATTERN_NOT_SUPPORTED_BY_FRAME",
} as const;

type FrameBoardMountCompatibilityContext = {
  code: (typeof FRAME_BOARD_MOUNT_COMPATIBILITY_CODES)[keyof typeof FRAME_BOARD_MOUNT_COMPATIBILITY_CODES];
  boardMountPatternMm: string;
  frameStackMountPatternsMm: string[];
};

export type FrameBoardMountCompatibilityResult =
  CompatibilityCheckOutcome<FrameBoardMountCompatibilityContext>;

/**
 * Does the frame take the board stacked on it — a flight controller, a
 * two-board FC + ESC stack, or a whoop AIO — by its mount pattern?
 * Notation tolerance (30x30 / 30.5x30.5, 25.5 / 26 on whoops) comes from
 * areMountPatternsEquivalent. Returns null when a value is unknown: the
 * rule never turns a build into "missing data".
 */
export function checkFrameBoardMountCompatibility(
  frame: Pick<FrameSpecifications, "stack_mount_patterns_mm">,
  boardMountPatternMm: string | null | undefined,
): FrameBoardMountCompatibilityResult | null {
  const frameStackMountPatternsMm = [...(frame.stack_mount_patterns_mm ?? [])];
  if (!boardMountPatternMm || frameStackMountPatternsMm.length === 0) return null;

  const context = { boardMountPatternMm, frameStackMountPatternsMm };

  if (
    frameStackMountPatternsMm.some((pattern) =>
      areMountPatternsEquivalent(pattern, boardMountPatternMm),
    )
  ) {
    return {
      ...context,
      verdict: "compatible",
      compatible: true,
      code: FRAME_BOARD_MOUNT_COMPATIBILITY_CODES.fitsFrame,
      message: `La frame accepte le montage ${boardMountPatternMm} mm.`,
    };
  }

  const message = `La frame n'accepte pas le montage ${boardMountPatternMm} mm. Montages acceptés : ${frameStackMountPatternsMm.map((pattern) => `${pattern} mm`).join(", ")}.`;
  return {
    ...context,
    verdict: "incompatible",
    compatible: false,
    code: FRAME_BOARD_MOUNT_COMPATIBILITY_CODES.notSupportedByFrame,
    message,
    incompatibilityMessages: [message],
  };
}
