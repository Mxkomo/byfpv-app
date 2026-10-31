import type { VideoAntennaSpecifications } from "@/features/catalog/video-antenna-specifications";
import type { VideoTransmitterSpecifications } from "@/features/catalog/video-transmitter-specifications";
import { findMissingCompatibilityFields } from "./compatibility-missing-data";
import { normalizeCompatibilityString } from "./normalize-compatibility-string";
import {
  frequencyBandRangesOverlap,
  parseFrequencyBandGhz,
} from "./parse-frequency-band";
import type { CompatibilityCheckOutcome } from "./compatibility-verdict";

export const VIDEO_TRANSMITTER_VIDEO_ANTENNA_COMPATIBILITY_CODES = {
  frequencyAndConnectorMatch:
    "VIDEO_TRANSMITTER_FREQUENCY_AND_CONNECTOR_MATCH_VIDEO_ANTENNA",
  frequencyDiffers: "VIDEO_TRANSMITTER_FREQUENCY_DIFFERS_FROM_VIDEO_ANTENNA",
  connectorDiffers:
    "VIDEO_TRANSMITTER_CONNECTOR_DIFFERS_FROM_VIDEO_ANTENNA",
  connectorAdaptable:
    "VIDEO_TRANSMITTER_CONNECTOR_ADAPTABLE_TO_VIDEO_ANTENNA",
  frequencyAndConnectorDiffer:
    "VIDEO_TRANSMITTER_FREQUENCY_AND_CONNECTOR_DIFFER_FROM_VIDEO_ANTENNA",
  missingData: "VIDEO_TRANSMITTER_VIDEO_ANTENNA_COMPATIBILITY_MISSING_DATA",
  missingConnectorDataBothSides:
    "VIDEO_TRANSMITTER_VIDEO_ANTENNA_MISSING_CONNECTOR_DATA_BOTH_SIDES",
  unrecognizedFrequencyBand:
    "VIDEO_TRANSMITTER_VIDEO_ANTENNA_UNRECOGNIZED_FREQUENCY_BAND",
} as const;

type VideoTransmitterVideoAntennaCompatibilityCode =
  (typeof VIDEO_TRANSMITTER_VIDEO_ANTENNA_COMPATIBILITY_CODES)[keyof typeof VIDEO_TRANSMITTER_VIDEO_ANTENNA_COMPATIBILITY_CODES];

/** `antenna_connector` has no reliable source on many AliExpress VTX
 * listings (see docs/video-transmitter-import-blocked-missing-specs.md) —
 * widened independently of the catalog schema, which still requires it
 * today. See Priority 5 design in compatibility-verdict.ts.
 * `frequency_band` (both sides) and the antenna's `connector_type` are
 * required in every catalog schema today with no documented sourcing gap,
 * but are widened the same defensive way as every other cell-range/mount
 * check in this engine (see motor-battery-compatibility.ts) so a future
 * gap doesn't silently misclassify missing data as incompatible. */
type VideoTransmitterWithNullableFrequencyAndConnector = Omit<
  VideoTransmitterSpecifications,
  "frequency_band" | "antenna_connector"
> & {
  frequency_band: string | null;
  antenna_connector: string | null;
};

type VideoAntennaWithNullableFrequencyAndConnector = Omit<
  VideoAntennaSpecifications,
  "frequency_band" | "connector_type"
> & {
  frequency_band: string | null;
  connector_type: string | null;
};

type VideoTransmitterVideoAntennaCompatibilityContext = {
  code: VideoTransmitterVideoAntennaCompatibilityCode;
  videoTransmitterFrequencyBand: string | null;
  videoAntennaFrequencyBand: string | null;
  videoTransmitterAntennaConnector: string | null;
  videoAntennaConnector: string | null;
  frequencyBandMatches: boolean;
  connectorMatches: boolean;
  /** Adaptateur nécessaire (connecteur côté VTX → connecteur côté antenne),
   * uniquement sur le verdict "warning" — null partout ailleurs. */
  adapterFromConnector: string | null;
  adapterToConnector: string | null;
  /** Kept on every verdict (including "compatible") for backward
   * compatibility — this field pre-dates the shared verdict type. */
  incompatibilityMessages: string[];
};

export type VideoTransmitterVideoAntennaCompatibilityResult =
  CompatibilityCheckOutcome<VideoTransmitterVideoAntennaCompatibilityContext>;

function frequencyBandsOverlap(
  videoTransmitterFrequencyBand: string,
  videoAntennaFrequencyBand: string,
) {
  const videoTransmitterRange = parseFrequencyBandGhz(videoTransmitterFrequencyBand);
  const videoAntennaRange = parseFrequencyBandGhz(videoAntennaFrequencyBand);

  return (
    videoTransmitterRange !== null &&
    videoAntennaRange !== null &&
    frequencyBandRangesOverlap(videoTransmitterRange, videoAntennaRange)
  );
}

/** Familles de connecteurs RF d'antenne FPV, toutes 50 Ω et reliables entre
 * elles par un adaptateur ou un pigtail courant (MMCX vers SMA, U.FL vers
 * RP-SMA…). Les alias (IPEX, IPX, MHF1 = U.FL) suivent ceux du parseur de
 * citations (spec-quote-parsers.ts). Un connecteur hors de ces familles
 * reste comparé à l'égalité stricte : on ne sait pas quel adaptateur le
 * relierait. */
const ADAPTABLE_ANTENNA_CONNECTORS: ReadonlyArray<[string, RegExp]> = [
  ["RP-SMA", /^rp-?sma$/],
  ["U.FL", /^(u\.?fl|ipex(-?1)?|ipx|mhf-?1?)$/],
  ["MMCX", /^mmcx$/],
  ["SMA", /^sma$/],
];

function canonicalizeAntennaConnector(connector: string): string | null {
  const normalized = normalizeCompatibilityString(connector);

  for (const [family, pattern] of ADAPTABLE_ANTENNA_CONNECTORS) {
    if (pattern.test(normalized)) {
      return family;
    }
  }

  return null;
}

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

// Vérifie uniquement que les plages de fréquence se chevauchent (une antenne
// "5.5-6.0 GHz" couvre un VTX "5.8GHz", voir parse-frequency-band.ts) et
// le connecteur : identique → compatible ; différent mais adaptable (U.FL,
// MMCX, SMA, RP-SMA, voir ADAPTABLE_ANTENNA_CONNECTORS) → "warning" qui nomme
// l'adaptateur ; sinon → incompatible. Les builds de référence n'acceptent
// que "compatible" (reference-build-health.ts), donc exigent un connecteur
// direct.
// La polarisation, le gain, l'impédance, le VSWR, la puissance admissible,
// les longueurs, le montage, la résistance aux intempéries, le poids,
// la puissance du VTX et son système vidéo sont ignorés.
// Les entrées doivent déjà avoir été validées avec les schémas Zod du catalogue.
export function checkVideoTransmitterVideoAntennaCompatibility(
  videoTransmitter: VideoTransmitterWithNullableFrequencyAndConnector,
  videoAntenna: VideoAntennaWithNullableFrequencyAndConnector,
): VideoTransmitterVideoAntennaCompatibilityResult {
  const videoTransmitterFrequencyBand = videoTransmitter.frequency_band;
  const videoAntennaFrequencyBand = videoAntenna.frequency_band;
  const videoTransmitterAntennaConnector = videoTransmitter.antenna_connector;
  const videoAntennaConnector = videoAntenna.connector_type;

  const missingFields = findMissingCompatibilityFields([
    {
      component: "videoTransmitter",
      field: "frequency_band",
      value: videoTransmitterFrequencyBand,
    },
    {
      component: "videoTransmitter",
      field: "antenna_connector",
      value: videoTransmitterAntennaConnector,
    },
    {
      component: "videoAntenna",
      field: "frequency_band",
      value: videoAntennaFrequencyBand,
    },
    {
      component: "videoAntenna",
      field: "connector_type",
      value: videoAntennaConnector,
    },
  ]);

  if (missingFields.length > 0) {
    // Cas fréquent : la bande de fréquence est connue des deux côtés mais le
    // connecteur d'antenne n'est renseigné ni côté VTX ni côté antenne
    // (sourcing gap connu sur de nombreuses fiches AliExpress, voir
    // docs/video-transmitter-import-blocked-missing-specs.md). Afficher le
    // même message générique que pour une bande de fréquence manquante
    // laisserait croire à une incompatibilité potentielle, alors que les
    // connecteurs RF (U.FL, MMCX, SMA, RP-SMA…) sont en pratique adaptables
    // avec un câble ou un connecteur de rechange. On distingue donc ce cas
    // (et uniquement celui-ci — s'il manque aussi la bande d'un côté, le
    // doute porte sur plus que le connecteur et le message générique reste
    // approprié) pour un message moins alarmiste, tout en gardant le verdict
    // "missing-data" (ne bloque pas la progression, n'affiche jamais
    // "compatible" pour une donnée non vérifiée — voir Priority 5 dans
    // compatibility-verdict.ts).
    const connectorDataMissingOnBothSidesOnly =
      videoTransmitterAntennaConnector === null &&
      videoAntennaConnector === null &&
      videoTransmitterFrequencyBand !== null &&
      videoAntennaFrequencyBand !== null;

    if (connectorDataMissingOnBothSidesOnly) {
      return {
        verdict: "missing-data",
        compatible: false,
        code: VIDEO_TRANSMITTER_VIDEO_ANTENNA_COMPATIBILITY_CODES
          .missingConnectorDataBothSides,
        message:
          "Le connecteur d'antenne n'est renseigné ni pour le VTX ni pour " +
          "l'antenne vidéo : cette information ne peut pas être vérifiée " +
          "automatiquement. Les connecteurs RF (U.FL, MMCX, SMA, RP-SMA…) " +
          "sont généralement adaptables avec un câble ou un connecteur de " +
          "rechange, donc cela ne signifie pas que le VTX et l'antenne " +
          "sont incompatibles.",
        missingFields,
        videoTransmitterFrequencyBand,
        videoAntennaFrequencyBand,
        videoTransmitterAntennaConnector,
        videoAntennaConnector,
        frequencyBandMatches:
          videoTransmitterFrequencyBand !== null &&
          videoAntennaFrequencyBand !== null &&
          frequencyBandsOverlap(
            videoTransmitterFrequencyBand,
            videoAntennaFrequencyBand,
          ),
        connectorMatches: false,
        adapterFromConnector: null,
        adapterToConnector: null,
        incompatibilityMessages: [],
      };
    }

    return {
      verdict: "missing-data",
      compatible: false,
      code: VIDEO_TRANSMITTER_VIDEO_ANTENNA_COMPATIBILITY_CODES.missingData,
      message:
        "La bande de fréquence ou le connecteur d'antenne du VTX ou de " +
        "l'antenne vidéo n'est pas renseigné : la compatibilité ne peut " +
        "pas être vérifiée.",
      missingFields,
      videoTransmitterFrequencyBand,
      videoAntennaFrequencyBand,
      videoTransmitterAntennaConnector,
      videoAntennaConnector,
      frequencyBandMatches: false,
      connectorMatches: false,
      adapterFromConnector: null,
      adapterToConnector: null,
      incompatibilityMessages: [],
    };
  }

  // Non-null: findMissingCompatibilityFields already returned above otherwise.
  const confirmedVideoTransmitterFrequencyBand = videoTransmitterFrequencyBand as string;
  const confirmedVideoAntennaFrequencyBand = videoAntennaFrequencyBand as string;
  const confirmedVideoTransmitterAntennaConnector = videoTransmitterAntennaConnector as string;
  const confirmedVideoAntennaConnector = videoAntennaConnector as string;

  // Une bande présente mais au format non reconnu ne permet pas de conclure :
  // missing-data plutôt qu'un faux "compatible" ou "incompatible".
  const videoTransmitterFrequencyRange = parseFrequencyBandGhz(
    confirmedVideoTransmitterFrequencyBand,
  );
  const videoAntennaFrequencyRange = parseFrequencyBandGhz(
    confirmedVideoAntennaFrequencyBand,
  );

  if (videoTransmitterFrequencyRange === null || videoAntennaFrequencyRange === null) {
    return {
      verdict: "missing-data",
      compatible: false,
      code: VIDEO_TRANSMITTER_VIDEO_ANTENNA_COMPATIBILITY_CODES.unrecognizedFrequencyBand,
      message:
        `La bande de fréquence du VTX (${confirmedVideoTransmitterFrequencyBand}) ` +
        `ou de l'antenne vidéo (${confirmedVideoAntennaFrequencyBand}) est dans ` +
        "un format non reconnu : la compatibilité ne peut pas être vérifiée.",
      missingFields: [
        ...(videoTransmitterFrequencyRange === null
          ? [{ component: "videoTransmitter", field: "frequency_band" }]
          : []),
        ...(videoAntennaFrequencyRange === null
          ? [{ component: "videoAntenna", field: "frequency_band" }]
          : []),
      ],
      videoTransmitterFrequencyBand: confirmedVideoTransmitterFrequencyBand,
      videoAntennaFrequencyBand: confirmedVideoAntennaFrequencyBand,
      videoTransmitterAntennaConnector: confirmedVideoTransmitterAntennaConnector,
      videoAntennaConnector: confirmedVideoAntennaConnector,
      frequencyBandMatches: false,
      connectorMatches: false,
      adapterFromConnector: null,
      adapterToConnector: null,
      incompatibilityMessages: [],
    };
  }

  const frequencyBandMatches = frequencyBandRangesOverlap(
    videoTransmitterFrequencyRange,
    videoAntennaFrequencyRange,
  );
  const videoTransmitterConnectorFamily = canonicalizeAntennaConnector(
    confirmedVideoTransmitterAntennaConnector,
  );
  const videoAntennaConnectorFamily = canonicalizeAntennaConnector(
    confirmedVideoAntennaConnector,
  );
  // "IPEX" et "U.FL" désignent le même connecteur : même famille = égalité.
  const connectorMatches =
    normalizeCompatibilityString(confirmedVideoTransmitterAntennaConnector) ===
      normalizeCompatibilityString(confirmedVideoAntennaConnector) ||
    (videoTransmitterConnectorFamily !== null &&
      videoTransmitterConnectorFamily === videoAntennaConnectorFamily);
  const connectorAdaptable =
    !connectorMatches &&
    videoTransmitterConnectorFamily !== null &&
    videoAntennaConnectorFamily !== null;
  const compatible = frequencyBandMatches && connectorMatches;

  const baseResult = {
    videoTransmitterFrequencyBand: confirmedVideoTransmitterFrequencyBand,
    videoAntennaFrequencyBand: confirmedVideoAntennaFrequencyBand,
    videoTransmitterAntennaConnector: confirmedVideoTransmitterAntennaConnector,
    videoAntennaConnector: confirmedVideoAntennaConnector,
    adapterFromConnector: null,
    adapterToConnector: null,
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
        `Le VTX et l'antenne vidéo utilisent la bande ${confirmedVideoTransmitterFrequencyBand} ` +
        `et le connecteur ${confirmedVideoTransmitterAntennaConnector}.`,
    };
  }

  const frequencyMismatchMessage = buildFrequencyMismatchMessage(
    confirmedVideoTransmitterFrequencyBand,
    confirmedVideoAntennaFrequencyBand,
  );
  const connectorMismatchMessage = buildConnectorMismatchMessage(
    confirmedVideoTransmitterAntennaConnector,
    confirmedVideoAntennaConnector,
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
        `Le VTX utilise la bande ${confirmedVideoTransmitterFrequencyBand}, ` +
        `mais l'antenne vidéo utilise ${confirmedVideoAntennaFrequencyBand}. ` +
        `Le connecteur ${confirmedVideoTransmitterAntennaConnector} correspond.`,
    };
  }

  // Bande commune, connecteurs différents mais adaptables : sélectionnable
  // avec un avertissement qui nomme l'adaptateur. Une bande différente reste
  // incompatible (branches ci-dessous), adaptateur ou pas.
  if (frequencyBandMatches && connectorAdaptable) {
    const adapterFromConnector = videoTransmitterConnectorFamily as string;
    const adapterToConnector = videoAntennaConnectorFamily as string;
    const message =
      `Compatible avec adaptateur : le VTX fournit le connecteur ` +
      `${confirmedVideoTransmitterAntennaConnector} et l'antenne vidéo attend ` +
      `${confirmedVideoAntennaConnector}. Il faut un adaptateur ` +
      `${adapterFromConnector} vers ${adapterToConnector}.`;

    return {
      ...baseResult,
      verdict: "warning",
      compatible: true,
      code: VIDEO_TRANSMITTER_VIDEO_ANTENNA_COMPATIBILITY_CODES.connectorAdaptable,
      frequencyBandMatches: true,
      connectorMatches: false,
      adapterFromConnector,
      adapterToConnector,
      incompatibilityMessages: [],
      warningMessages: [message],
      message,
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
        `Le VTX et l'antenne vidéo utilisent la bande ${confirmedVideoTransmitterFrequencyBand}, ` +
        `mais le VTX fournit le connecteur ${confirmedVideoTransmitterAntennaConnector} ` +
        `et l'antenne vidéo attend ${confirmedVideoAntennaConnector}.`,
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
      `Le VTX utilise la bande ${confirmedVideoTransmitterFrequencyBand} et le connecteur ` +
      `${confirmedVideoTransmitterAntennaConnector}, tandis que l'antenne vidéo utilise ` +
      `la bande ${confirmedVideoAntennaFrequencyBand} et le connecteur ${confirmedVideoAntennaConnector}.`,
  };
}
