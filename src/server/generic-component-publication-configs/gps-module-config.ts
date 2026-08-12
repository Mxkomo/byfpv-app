import {
  GpsModuleSpecificationsSchema,
  type GpsModuleSpecifications,
} from "../../features/catalog/gps-module-specifications";
import { FPV_PRODUCT_SPEC_EXTRACTOR_VERSION } from "../product-spec-extraction/product-spec-extractor";
import type { GenericPublicationCategoryConfig } from "../generic-component-publication";

export const GPS_MODULE_PUBLICATION_CONFIG: GenericPublicationCategoryConfig<
  "gps-module",
  GpsModuleSpecifications
> = {
  category: "gps-module",
  categoryDisplayName: "module GPS",
  specsSchema: GpsModuleSpecificationsSchema,
  structuredSourceVersion: "gps-module-draft-v1",
  extractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
  specificationFields: [
    "module_type",
    "fc_connection",
    "uart_count_required",
    "supported_constellations",
    "update_rate_hz",
    "position_accuracy_meters",
    "cold_start_time_seconds",
    "hot_start_time_seconds",
    "min_input_voltage_volts",
    "max_input_voltage_volts",
    "compass_supported",
    "antenna_type",
    "gps_weight_grams",
  ],
  fieldMeta: {
    module_type: { label: "Type de module" },
    fc_connection: { label: "Connexion contrôleur de vol (protocole)" },
    uart_count_required: { label: "UART requis" },
    supported_constellations: { label: "Constellations supportées" },
    update_rate_hz: { label: "Fréquence de mise à jour", unit: "Hz" },
    position_accuracy_meters: { label: "Précision de position", unit: "m" },
    cold_start_time_seconds: { label: "Temps de démarrage à froid", unit: "s" },
    hot_start_time_seconds: { label: "Temps de démarrage à chaud", unit: "s" },
    min_input_voltage_volts: { label: "Tension d’alimentation minimale", unit: "V" },
    max_input_voltage_volts: { label: "Tension d’alimentation maximale", unit: "V" },
    compass_supported: { label: "Compas intégré" },
    antenna_type: { label: "Type d’antenne" },
    gps_weight_grams: { label: "Poids", unit: "g" },
  },
  titleSignalKeywords: [
    "gps",
    "gnss",
    "compass",
    "compas",
    "module gps",
    "beitian",
    "ublox",
    "m8n",
    "m8q",
    "m9n",
    "m10q",
  ],
};
