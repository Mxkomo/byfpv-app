import type { VideoAntennaSpecifications } from "@/features/catalog/video-antenna-specifications";
import type { VideoTransmitterSpecifications } from "@/features/catalog/video-transmitter-specifications";
import { findMissingCompatibilityFields } from "./compatibility-missing-data";
import type { CompatibilityCheckOutcome } from "./compatibility-verdict";

export const VIDEO_TRANSMITTER_VIDEO_ANTENNA_COMPATIBILITY_CODES = {
  frequencyAndConnectorMatch:
    "VIDEO_TRANSMITTER_FREQUENCY_AND_CONNECTOR_MATCH_VIDEO_ANTENNA",
  frequencyDiffers: "VIDEO_TRANSMITTER_FREQUENCY_DIFFERS_FROM_VIDEO_ANTENNA",
  connectorDiffers:
    "VIDEO_TRANSMITTER_CONNECTOR_DIFFERS_FROM_VIDEO_ANTENNA",
  frequencyAndConnectorDiffer:
    "VIDEO_TRANSMITTER_FREQUENCY_AND_CONNECTOR_DIFFER_FROM_VIDEO_ANTENNA",
  missingData: "VIDEO_TRANSMITTER_VIDEO_ANTENNA_COMPATIBILITY_MISSING_DATA",
} as const;

type VideoTransmitterVideoAntennaCompatibilityCode =
  (typeof VIDEO_TRANSMITTER_VIDEO_ANTENNA_COMPATIBILITY_CODES)[keyof typeof VIDEO_TRANSMITTER_VIDEO_ANTENNA_COMPATIBILITY_CODES];

/** `antenna_connector` has no reliable source on many AliExpress VTX
 * listings (see docs/video-transmitter-import-blocked-missing-specs.md) —
 * widened independently of the catalog schema, which still requires it
 * today. See Priority 5 design in compatibility-verdict.ts. */
type VideoTransmitterWithNullableAntennaConnector = Omit<
  VideoTransmitterSpecifications,
  "antenna_connector"
> & {
  antenna_connector: string | null;
};

type VideoTransmitterVideoAntennaCompatibilityContext = {
  code: VideoTransmitterVideoAntennaCompatibilityCode;
  videoTransmitterFrequencyBand: string;
  videoAntennaFrequencyBand: string;
  videoTransmitterAntennaConnector: string | null;
  videoAntennaConnector: string;
  frequencyBandMatches: boolean;
  connectorMatches: boolean;
  /** Kept on every verdict (including "compatible") for backward
   * compatibility — this field pre-dates the shared verdict type. */
  incompatibilityMessages: string[];
};

export type VideoTransmitterVideoAntennaCompatibilityResult =
  CompatibilityCheckOutcome<VideoTransmitterVideoAntennaCompatibilityContext>;

function buildFrequencyMismatchMessage(
  videoTransmitterFrequencyBand: string,
  videoAntennaFrequencyBand: string,
) {
  return (
    `La bande de fréquence du VTX (${videoTransmitterFrequencyBand}) ` +
    `diffère de celle de l'antenne vidéo (${videoAntennaFrequencyBand}).`
  );
}

function buildConnectorMismatchMessage(
  videoTransmitterAntennaConnector: string,
  videoAntennaConnector: string,
) {
  return (
    `Le connecteur d'antenne du VTX (${videoTransmitterAntennaConnector}) ` +
    `diffère du connecteur de l'antenne vidéo (${videoAntennaConnector}).`
  );
}

// Vérifie uniquement l'égalité stricte de la bande de fréquence et du connecteur.
// La polarisation, le gain, l'impédance, le VSWR, la puissance admissible,
// les longueurs, le montage, la résistance aux intempéries, le poids,
// la puissance du VTX et son système vidéo sont ignorés.
// Les entrées doivent déjà avoir été validées avec les schémas Zod du catalogue.
export function checkVideoTransmitterVideoAntennaCompatibility(
  videoTransmitter: VideoTransmitterWithNullableAntennaConnector,
  videoAntenna: VideoAntennaSpecifications,
): VideoTransmitterVideoAntennaCompatibilityResult {
  const videoTransmitterFrequencyBand = videoTransmitter.frequency_band;
  const videoAntennaFrequencyBand = videoAntenna.frequency_band;
  const videoTransmitterAntennaConnector = videoTransmitter.antenna_connector;
  const videoAntennaConnector = videoAntenna.connector_type;

  const missingFields = findMissingCompatibilityFields([
    {
      component: "videoTransmitter",
      field: "antenna_connector",
      value: videoTransmitterAntennaConnector,
    },
  ]);

  if (missingFields.length > 0) {
    return {
      verdict: "missing-data",
      compatible: false,
      code: VIDEO_TRANSMITTER_VIDEO_ANTENNA_COMPATIBILITY_CODES.missingData,
      message:
        "Le connecteur d'antenne du VTX n'est pas renseigné : la compatibilité " +
        "avec l'antenne vidéo ne peut pas être vérifiée.",
      missingFields,
      videoTransmitterFrequencyBand,
      videoAntennaFrequencyBand,
      videoTransmitterAntennaConnector,
      videoAntennaConnector,
      frequencyBandMatches: videoTransmitterFrequencyBand === videoAntennaFrequencyBand,
      connectorMatches: false,
      incompatibilityMessages: [],
    };
  }

  const frequencyBandMatches =
    videoTransmitterFrequencyBand === videoAntennaFrequencyBand;
  const connectorMatches =
    videoTransmitterAntennaConnector === videoAntennaConnector;
  const compatible = frequencyBandMatches && connectorMatches;

  const baseResult = {
    videoTransmitterFrequencyBand,
    videoAntennaFrequencyBand,
    videoTransmitterAntennaConnector,
    videoAntennaConnector,
  };

  if (compatible) {
    return {
      ...baseResult,
      verdict: "compatible",
      compatible: true,
      code: VIDEO_TRANSMITTER_VIDEO_ANTENNA_COMPATIBILITY_CODES.frequencyAndConnectorMatch,
      frequencyBandMatches: true,
      connectorMatches: true,
      incompatibilityMessages: [],
      message:
        `Le VTX et l'antenne vidéo utilisent la bande ${videoTransmitterFrequencyBand} ` +
        `et le connecteur ${videoTransmitterAntennaConnector}.`,
    };
  }

  // Non-null: findMissingCompatibilityFields already returned above when null.
  const confirmedVideoTransmitterAntennaConnector = videoTransmitterAntennaConnector as string;

  const frequencyMismatchMessage = buildFrequencyMismatchMessage(
    videoTransmitterFrequencyBand,
    videoAntennaFrequencyBand,
  );
  const connectorMismatchMessage = buildConnectorMismatchMessage(
    confirmedVideoTransmitterAntennaConnector,
    videoAntennaConnector,
  );

  if (!frequencyBandMatches && connectorMatches) {
    return {
      ...baseResult,
      verdict: "incompatible",
      compatible: false,
      code: VIDEO_TRANSMITTER_VIDEO_ANTENNA_COMPATIBILITY_CODES.frequencyDiffers,
      frequencyBandMatches: false,
      connectorMatches: true,
      incompatibilityMessages: [frequencyMismatchMessage],
      message:
        `Le VTX utilise la bande ${videoTransmitterFrequencyBand}, ` +
        `mais l'antenne vidéo utilise ${videoAntennaFrequencyBand}. ` +
        `Le connecteur ${confirmedVideoTransmitterAntennaConnector} correspond.`,
    };
  }

  if (frequencyBandMatches && !connectorMatches) {
    return {
      ...baseResult,
      verdict: "incompatible",
      compatible: false,
      code: VIDEO_TRANSMITTER_VIDEO_ANTENNA_COMPATIBILITY_CODES.connectorDiffers,
      frequencyBandMatches: true,
      connectorMatches: false,
      incompatibilityMessages: [connectorMismatchMessage],
      message:
        `Le VTX et l'antenne vidéo utilisent la bande ${videoTransmitterFrequencyBand}, ` +
        `mais le VTX fournit le connecteur ${confirmedVideoTransmitterAntennaConnector} ` +
        `et l'antenne vidéo attend ${videoAntennaConnector}.`,
    };
  }

  return {
    ...baseResult,
    verdict: "incompatible",
    compatible: false,
    code: VIDEO_TRANSMITTER_VIDEO_ANTENNA_COMPATIBILITY_CODES.frequencyAndConnectorDiffer,
    frequencyBandMatches: false,
    connectorMatches: false,
    incompatibilityMessages: [
      frequencyMismatchMessage,
      connectorMismatchMessage,
    ],
    message:
      `Le VTX utilise la bande ${videoTransmitterFrequencyBand} et le connecteur ` +
      `${confirmedVideoTransmitterAntennaConnector}, tandis que l'antenne vidéo utilise ` +
      `la bande ${videoAntennaFrequencyBand} et le connecteur ${videoAntennaConnector}.`,
  };
}
