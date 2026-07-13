import type { VideoAntennaSpecifications } from "@/features/catalog/video-antenna-specifications";
import type { VideoTransmitterSpecifications } from "@/features/catalog/video-transmitter-specifications";

export const VIDEO_TRANSMITTER_VIDEO_ANTENNA_COMPATIBILITY_CODES = {
  frequencyAndConnectorMatch:
    "VIDEO_TRANSMITTER_FREQUENCY_AND_CONNECTOR_MATCH_VIDEO_ANTENNA",
  frequencyDiffers: "VIDEO_TRANSMITTER_FREQUENCY_DIFFERS_FROM_VIDEO_ANTENNA",
  connectorDiffers:
    "VIDEO_TRANSMITTER_CONNECTOR_DIFFERS_FROM_VIDEO_ANTENNA",
  frequencyAndConnectorDiffer:
    "VIDEO_TRANSMITTER_FREQUENCY_AND_CONNECTOR_DIFFER_FROM_VIDEO_ANTENNA",
} as const;

type VideoTransmitterVideoAntennaCompatibilityCode =
  (typeof VIDEO_TRANSMITTER_VIDEO_ANTENNA_COMPATIBILITY_CODES)[keyof typeof VIDEO_TRANSMITTER_VIDEO_ANTENNA_COMPATIBILITY_CODES];

type VideoTransmitterVideoAntennaCompatibilityBase = {
  code: VideoTransmitterVideoAntennaCompatibilityCode;
  message: string;
  videoTransmitterFrequencyBand: string;
  videoAntennaFrequencyBand: string;
  videoTransmitterAntennaConnector: string;
  videoAntennaConnector: string;
};

export type VideoTransmitterVideoAntennaCompatibilityResult =
  | (VideoTransmitterVideoAntennaCompatibilityBase & {
      compatible: true;
      code: typeof VIDEO_TRANSMITTER_VIDEO_ANTENNA_COMPATIBILITY_CODES.frequencyAndConnectorMatch;
      frequencyBandMatches: true;
      connectorMatches: true;
      incompatibilityMessages: [];
    })
  | (VideoTransmitterVideoAntennaCompatibilityBase & {
      compatible: false;
      code: typeof VIDEO_TRANSMITTER_VIDEO_ANTENNA_COMPATIBILITY_CODES.frequencyDiffers;
      frequencyBandMatches: false;
      connectorMatches: true;
      incompatibilityMessages: [string];
    })
  | (VideoTransmitterVideoAntennaCompatibilityBase & {
      compatible: false;
      code: typeof VIDEO_TRANSMITTER_VIDEO_ANTENNA_COMPATIBILITY_CODES.connectorDiffers;
      frequencyBandMatches: true;
      connectorMatches: false;
      incompatibilityMessages: [string];
    })
  | (VideoTransmitterVideoAntennaCompatibilityBase & {
      compatible: false;
      code: typeof VIDEO_TRANSMITTER_VIDEO_ANTENNA_COMPATIBILITY_CODES.frequencyAndConnectorDiffer;
      frequencyBandMatches: false;
      connectorMatches: false;
      incompatibilityMessages: [string, string];
    });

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
  videoTransmitter: VideoTransmitterSpecifications,
  videoAntenna: VideoAntennaSpecifications,
): VideoTransmitterVideoAntennaCompatibilityResult {
  const frequencyBandMatches =
    videoTransmitter.frequency_band === videoAntenna.frequency_band;

  const connectorMatches =
    videoTransmitter.antenna_connector === videoAntenna.connector_type;

  const compatible = frequencyBandMatches && connectorMatches;

  const videoTransmitterFrequencyBand = videoTransmitter.frequency_band;
  const videoAntennaFrequencyBand = videoAntenna.frequency_band;
  const videoTransmitterAntennaConnector =
    videoTransmitter.antenna_connector;
  const videoAntennaConnector = videoAntenna.connector_type;
  const baseResult = {
    videoTransmitterFrequencyBand,
    videoAntennaFrequencyBand,
    videoTransmitterAntennaConnector,
    videoAntennaConnector,
  };

  if (compatible) {
    return {
      ...baseResult,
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

  const frequencyMismatchMessage = buildFrequencyMismatchMessage(
    videoTransmitterFrequencyBand,
    videoAntennaFrequencyBand,
  );
  const connectorMismatchMessage = buildConnectorMismatchMessage(
    videoTransmitterAntennaConnector,
    videoAntennaConnector,
  );

  if (!frequencyBandMatches && connectorMatches) {
    return {
      ...baseResult,
      compatible: false,
      code: VIDEO_TRANSMITTER_VIDEO_ANTENNA_COMPATIBILITY_CODES.frequencyDiffers,
      frequencyBandMatches: false,
      connectorMatches: true,
      incompatibilityMessages: [frequencyMismatchMessage],
      message:
        `Le VTX utilise la bande ${videoTransmitterFrequencyBand}, ` +
        `mais l'antenne vidéo utilise ${videoAntennaFrequencyBand}. ` +
        `Le connecteur ${videoTransmitterAntennaConnector} correspond.`,
    };
  }

  if (frequencyBandMatches && !connectorMatches) {
    return {
      ...baseResult,
      compatible: false,
      code: VIDEO_TRANSMITTER_VIDEO_ANTENNA_COMPATIBILITY_CODES.connectorDiffers,
      frequencyBandMatches: true,
      connectorMatches: false,
      incompatibilityMessages: [connectorMismatchMessage],
      message:
        `Le VTX et l'antenne vidéo utilisent la bande ${videoTransmitterFrequencyBand}, ` +
        `mais le VTX fournit le connecteur ${videoTransmitterAntennaConnector} ` +
        `et l'antenne vidéo attend ${videoAntennaConnector}.`,
    };
  }

  return {
    ...baseResult,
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
      `${videoTransmitterAntennaConnector}, tandis que l'antenne vidéo utilise ` +
      `la bande ${videoAntennaFrequencyBand} et le connecteur ${videoAntennaConnector}.`,
  };
}
