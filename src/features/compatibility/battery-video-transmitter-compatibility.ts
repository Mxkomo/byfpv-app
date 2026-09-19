import type { BatterySpecifications } from "@/features/catalog/battery-specifications";
import type { VideoTransmitterSpecifications } from "@/features/catalog/video-transmitter-specifications";
import { findMissingCompatibilityFields } from "./compatibility-missing-data";
import type { CompatibilityCheckOutcome } from "./compatibility-verdict";

export const BATTERY_VIDEO_TRANSMITTER_COMPATIBILITY_CODES = {
  fitsVideoTransmitterRange:
    "BATTERY_CELL_COUNT_FITS_VIDEO_TRANSMITTER_RANGE",
  outsideVideoTransmitterRange:
    "BATTERY_CELL_COUNT_OUTSIDE_VIDEO_TRANSMITTER_RANGE",
  missingData: "BATTERY_VIDEO_TRANSMITTER_COMPATIBILITY_MISSING_DATA",
  regulatedFixedPowerSource: "BATTERY_VIDEO_TRANSMITTER_REGULATED_FIXED_POWER_SOURCE",
} as const;

type BatteryVideoTransmitterCompatibilityCode =
  (typeof BATTERY_VIDEO_TRANSMITTER_COMPATIBILITY_CODES)[keyof typeof BATTERY_VIDEO_TRANSMITTER_COMPATIBILITY_CODES];

/** `min_battery_cells`/`max_battery_cells` have no reliable source on many
 * AliExpress VTX listings (see
 * docs/video-transmitter-import-blocked-missing-specs.md) — widened
 * independently of the catalog schema, which still requires them today.
 * See Priority 5 design in compatibility-verdict.ts. */
type VideoTransmitterWithNullableBatteryRange = Omit<
  VideoTransmitterSpecifications,
  "min_battery_cells" | "max_battery_cells"
> & {
  min_battery_cells: number | null;
  max_battery_cells: number | null;
};

type BatteryVideoTransmitterCompatibilityContext = {
  code: BatteryVideoTransmitterCompatibilityCode;
  batteryCellCount: number;
  videoTransmitterMinBatteryCells: number | null;
  videoTransmitterMaxBatteryCells: number | null;
};

export type BatteryVideoTransmitterCompatibilityResult =
  CompatibilityCheckOutcome<BatteryVideoTransmitterCompatibilityContext>;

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
  videoTransmitter: VideoTransmitterWithNullableBatteryRange,
): BatteryVideoTransmitterCompatibilityResult {
  const batteryCellCount = battery.cell_count;
  const videoTransmitterMinBatteryCells = videoTransmitter.min_battery_cells;
  const videoTransmitterMaxBatteryCells = videoTransmitter.max_battery_cells;

  // Un VTX alimenté par une tension régulée fixe/BEC (ex. RUSHFPV TINY TANK
  // Nano à 5V, SpeedyBee TX800 à 3.7-5.5V) n'a pas de plage de cellules
  // applicable : le nombre de cellules de la batterie principale n'a aucune
  // incidence sur lui. Compatible par défaut, même logique que le fix
  // buzzer du 2026-09-18 (voir battery-video-transmitter-compatibility.test.ts).
  if (videoTransmitter.power_source === "regulated-fixed") {
    return {
      verdict: "compatible",
      compatible: true,
      code: BATTERY_VIDEO_TRANSMITTER_COMPATIBILITY_CODES.regulatedFixedPowerSource,
      message:
        "Ce VTX est alimenté par une tension régulée fixe (BEC), pas " +
        "directement par la batterie principale : le nombre de cellules " +
        "n'a pas d'incidence sur la compatibilité.",
      batteryCellCount,
      videoTransmitterMinBatteryCells,
      videoTransmitterMaxBatteryCells,
    };
  }

  const missingFields = findMissingCompatibilityFields([
    {
      component: "videoTransmitter",
      field: "min_battery_cells",
      value: videoTransmitterMinBatteryCells,
    },
    {
      component: "videoTransmitter",
      field: "max_battery_cells",
      value: videoTransmitterMaxBatteryCells,
    },
  ]);

  if (missingFields.length > 0) {
    return {
      verdict: "missing-data",
      compatible: false,
      code: BATTERY_VIDEO_TRANSMITTER_COMPATIBILITY_CODES.missingData,
      message:
        "La plage de cellules batterie du VTX n'est pas renseignée : la " +
        "compatibilité avec la batterie ne peut pas être vérifiée.",
      missingFields,
      batteryCellCount,
      videoTransmitterMinBatteryCells,
      videoTransmitterMaxBatteryCells,
    };
  }

  // Non-null: findMissingCompatibilityFields already returned above otherwise.
  const minBatteryCells = videoTransmitterMinBatteryCells as number;
  const maxBatteryCells = videoTransmitterMaxBatteryCells as number;
  const videoTransmitterBatteryRange = formatCellRange(
    minBatteryCells,
    maxBatteryCells,
  );

  if (
    minBatteryCells <= batteryCellCount &&
    batteryCellCount <= maxBatteryCells
  ) {
    return {
      verdict: "compatible",
      compatible: true,
      code: BATTERY_VIDEO_TRANSMITTER_COMPATIBILITY_CODES.fitsVideoTransmitterRange,
      message: `La batterie ${formatCellCount(batteryCellCount)} est compatible avec la plage VTX ${videoTransmitterBatteryRange}.`,
      batteryCellCount,
      videoTransmitterMinBatteryCells: minBatteryCells,
      videoTransmitterMaxBatteryCells: maxBatteryCells,
    };
  }

  return {
    verdict: "incompatible",
    compatible: false,
    code: BATTERY_VIDEO_TRANSMITTER_COMPATIBILITY_CODES.outsideVideoTransmitterRange,
    message: `La batterie ${formatCellCount(batteryCellCount)} est hors plage pour ce VTX. Plage acceptée : ${videoTransmitterBatteryRange}.`,
    incompatibilityMessages: [
      `La batterie ${formatCellCount(batteryCellCount)} est hors plage pour ce VTX. Plage acceptée : ${videoTransmitterBatteryRange}.`,
    ],
    batteryCellCount,
    videoTransmitterMinBatteryCells: minBatteryCells,
    videoTransmitterMaxBatteryCells: maxBatteryCells,
  };
}
