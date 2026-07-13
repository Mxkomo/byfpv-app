import type { BatterySpecifications } from "@/features/catalog/battery-specifications";
import type { VideoTransmitterSpecifications } from "@/features/catalog/video-transmitter-specifications";

export const BATTERY_VIDEO_TRANSMITTER_COMPATIBILITY_CODES = {
  fitsVideoTransmitterRange:
    "BATTERY_CELL_COUNT_FITS_VIDEO_TRANSMITTER_RANGE",
  outsideVideoTransmitterRange:
    "BATTERY_CELL_COUNT_OUTSIDE_VIDEO_TRANSMITTER_RANGE",
} as const;

type BatteryVideoTransmitterCompatibilityCode =
  (typeof BATTERY_VIDEO_TRANSMITTER_COMPATIBILITY_CODES)[keyof typeof BATTERY_VIDEO_TRANSMITTER_COMPATIBILITY_CODES];

type BatteryVideoTransmitterCompatibilityBase = {
  code: BatteryVideoTransmitterCompatibilityCode;
  message: string;
  batteryCellCount: number;
  videoTransmitterMinBatteryCells: number;
  videoTransmitterMaxBatteryCells: number;
};

export type BatteryVideoTransmitterCompatibilityResult =
  | (BatteryVideoTransmitterCompatibilityBase & {
      compatible: true;
      code: typeof BATTERY_VIDEO_TRANSMITTER_COMPATIBILITY_CODES.fitsVideoTransmitterRange;
    })
  | (BatteryVideoTransmitterCompatibilityBase & {
      compatible: false;
      code: typeof BATTERY_VIDEO_TRANSMITTER_COMPATIBILITY_CODES.outsideVideoTransmitterRange;
    });

function formatCellCount(cellCount: number) {
  return `${cellCount}S`;
}

function formatCellRange(minCellCount: number, maxCellCount: number) {
  return `${formatCellCount(minCellCount)}-${formatCellCount(maxCellCount)}`;
}

// Vérifie uniquement que le nombre de cellules de la batterie est dans la plage VTX.
// Le système vidéo, la puissance, la fréquence, la connexion FC, les UART,
// le connecteur d'antenne, le mode pit, le microphone et le poids sont ignorés.
// Les entrées doivent déjà avoir été validées avec les schémas Zod du catalogue.
export function checkBatteryVideoTransmitterCompatibility(
  battery: BatterySpecifications,
  videoTransmitter: VideoTransmitterSpecifications,
): BatteryVideoTransmitterCompatibilityResult {
  const batteryCellCount = battery.cell_count;
  const videoTransmitterMinBatteryCells =
    videoTransmitter.min_battery_cells;
  const videoTransmitterMaxBatteryCells =
    videoTransmitter.max_battery_cells;
  const videoTransmitterBatteryRange = formatCellRange(
    videoTransmitterMinBatteryCells,
    videoTransmitterMaxBatteryCells,
  );

  if (
    videoTransmitterMinBatteryCells <= batteryCellCount &&
    batteryCellCount <= videoTransmitterMaxBatteryCells
  ) {
    return {
      compatible: true,
      code: BATTERY_VIDEO_TRANSMITTER_COMPATIBILITY_CODES.fitsVideoTransmitterRange,
      message: `La batterie ${formatCellCount(batteryCellCount)} est compatible avec la plage VTX ${videoTransmitterBatteryRange}.`,
      batteryCellCount,
      videoTransmitterMinBatteryCells,
      videoTransmitterMaxBatteryCells,
    };
  }

  return {
    compatible: false,
    code: BATTERY_VIDEO_TRANSMITTER_COMPATIBILITY_CODES.outsideVideoTransmitterRange,
    message: `La batterie ${formatCellCount(batteryCellCount)} est hors plage pour ce VTX. Plage acceptée : ${videoTransmitterBatteryRange}.`,
    batteryCellCount,
    videoTransmitterMinBatteryCells,
    videoTransmitterMaxBatteryCells,
  };
}
