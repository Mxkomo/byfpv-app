import {
  VideoAntennaSpecificationsSchema,
  type VideoAntennaSpecifications,
} from "../../features/catalog/video-antenna-specifications";
import { FPV_PRODUCT_SPEC_EXTRACTOR_VERSION } from "../product-spec-extraction/product-spec-extractor";
import type { GenericPublicationCategoryConfig } from "../generic-component-publication";

function normalizeConnector(value: string) {
  switch (value) {
    case "sma":
      return "SMA";
    case "rp-sma":
      return "RP-SMA";
    case "mmcx":
      return "MMCX";
    case "u.fl":
      return "U.FL";
    default:
      return value;
  }
}

export const VIDEO_ANTENNA_PUBLICATION_CONFIG: GenericPublicationCategoryConfig<
  "video-antenna",
  VideoAntennaSpecifications
> = {
  category: "video-antenna",
  categoryDisplayName: "antenne vidéo",
  specsSchema: VideoAntennaSpecificationsSchema,
  structuredSourceVersion: "video-antenna-draft-v1",
  extractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
  specificationFields: [
    "antenna_type",
    "frequency_band",
    "polarization",
    "connector_type",
    "gain_dbi",
    "impedance_ohms",
    "vswr",
    "max_input_power_watts",
    "cable_length_mm",
    "antenna_length_mm",
    "mounting_style",
    "weather_resistant",
    "antenna_weight_grams",
  ],
  fieldMeta: {
    antenna_type: { label: "Type d’antenne" },
    frequency_band: { label: "Bande de fréquence" },
    polarization: { label: "Polarisation" },
    connector_type: { label: "Connecteur" },
    gain_dbi: { label: "Gain", unit: "dBi" },
    impedance_ohms: { label: "Impédance", unit: "Ω" },
    vswr: { label: "ROS (VSWR)" },
    max_input_power_watts: { label: "Puissance d’entrée maximale", unit: "W" },
    cable_length_mm: { label: "Longueur de câble", unit: "mm" },
    antenna_length_mm: { label: "Longueur d’antenne", unit: "mm" },
    mounting_style: { label: "Style de montage" },
    weather_resistant: { label: "Résistante aux intempéries" },
    antenna_weight_grams: { label: "Poids", unit: "g" },
  },
  criticalField: {
    catalogField: "connector_type",
    preferredExtractionKey: "connectorTypeText",
    rawExtractionKey: "connector",
    normalizeRawValue: normalizeConnector,
  },
  titleSignalKeywords: [
    "antenna",
    "antenne",
    "rhcp",
    "lhcp",
    "video antenna",
    "antenne video",
    "antenne vidéo",
  ],
};
