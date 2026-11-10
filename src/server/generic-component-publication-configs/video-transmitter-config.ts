import {
  VideoTransmitterSpecificationsSchema,
  type VideoTransmitterSpecifications,
} from "../../features/catalog/video-transmitter-specifications";
import { FPV_PRODUCT_SPEC_EXTRACTOR_VERSION } from "../product-spec-extraction/product-spec-extractor";
import type { GenericPublicationCategoryConfig } from "../generic-component-publication";

function normalizeVideoSystem(value: string) {
  switch (value) {
    case "analog":
      return "Analog";
    case "dji":
      return "DJI";
    case "walksnail":
      return "Walksnail";
    case "hdzero":
      return "HDZero";
    default:
      return value;
  }
}

export const VIDEO_TRANSMITTER_PUBLICATION_CONFIG: GenericPublicationCategoryConfig<
  "video-transmitter",
  VideoTransmitterSpecifications
> = {
  category: "video-transmitter",
  categoryDisplayName: "émetteur vidéo",
  specsSchema: VideoTransmitterSpecificationsSchema,
  structuredSourceVersion: "video-transmitter-draft-v1",
  extractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
  specificationFields: [
    "transmitter_type",
    "video_system",
    "video_ecosystem",
    "frequency_band",
    "channel_count",
    "min_battery_cells",
    "max_battery_cells",
    "power_source",
    "max_output_power_mw",
    "fc_connection",
    "uart_count_required",
    "antenna_connector",
    "pit_mode_supported",
    "microphone_supported",
    "vtx_weight_grams",
    "includes_camera",
  ],
  fieldMeta: {
    transmitter_type: { label: "Type d’émetteur" },
    video_system: { label: "Système vidéo" },
    video_ecosystem: { label: "Écosystème vidéo (analog, dji, walksnail, hdzero)" },
    frequency_band: { label: "Bande de fréquence" },
    channel_count: { label: "Nombre de canaux" },
    min_battery_cells: { label: "Cellules batterie minimales", unit: "S" },
    max_battery_cells: { label: "Cellules batterie maximales", unit: "S" },
    power_source: { label: "Alimentation" },
    max_output_power_mw: { label: "Puissance de sortie maximale", unit: "mW" },
    fc_connection: { label: "Connexion contrôleur de vol" },
    uart_count_required: { label: "UART requis" },
    antenna_connector: { label: "Connecteur d’antenne" },
    pit_mode_supported: { label: "Mode Pit" },
    microphone_supported: { label: "Microphone" },
    vtx_weight_grams: { label: "Poids", unit: "g" },
    includes_camera: { label: "Caméra incluse (combo caméra + VTX)" },
  },
  criticalField: {
    catalogField: "video_system",
    preferredExtractionKey: "videoSystemText",
    rawExtractionKey: "videoSystem",
    normalizeRawValue: normalizeVideoSystem,
  },
  titleSignalKeywords: [
    "vtx",
    "video transmitter",
    "emetteur video",
    "émetteur vidéo",
    "video tx",
  ],
};
