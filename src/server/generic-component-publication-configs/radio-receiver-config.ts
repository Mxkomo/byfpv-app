import {
  RadioReceiverSpecificationsSchema,
  type RadioReceiverSpecifications,
} from "../../features/catalog/radio-receiver-specifications";
import { FPV_PRODUCT_SPEC_EXTRACTOR_VERSION } from "../product-spec-extraction/product-spec-extractor";
import type { GenericPublicationCategoryConfig } from "../generic-component-publication";

function normalizeRadioProtocol(value: string) {
  switch (value) {
    case "elrs":
      return "ELRS";
    case "crossfire":
      return "Crossfire";
    case "tracer":
      return "Tracer";
    case "frsky":
      return "FrSky";
    case "ghost":
      return "Ghost";
    default:
      return value;
  }
}

export const RADIO_RECEIVER_PUBLICATION_CONFIG: GenericPublicationCategoryConfig<
  "radio-receiver",
  RadioReceiverSpecifications
> = {
  category: "radio-receiver",
  categoryDisplayName: "récepteur radio",
  specsSchema: RadioReceiverSpecificationsSchema,
  structuredSourceVersion: "radio-receiver-draft-v1",
  extractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
  specificationFields: [
    "receiver_type",
    "radio_protocol",
    "frequency_band",
    "fc_connection",
    "uart_count_required",
    "telemetry_supported",
    "diversity_type",
    "antenna_count",
    "min_input_voltage_volts",
    "max_input_voltage_volts",
    "failsafe_supported",
    "receiver_weight_grams",
  ],
  fieldMeta: {
    receiver_type: { label: "Type de récepteur" },
    radio_protocol: { label: "Protocole radio" },
    frequency_band: { label: "Bande de fréquence" },
    fc_connection: { label: "Connexion contrôleur de vol" },
    uart_count_required: { label: "UART requis" },
    telemetry_supported: { label: "Télémétrie" },
    diversity_type: { label: "Type de diversité" },
    antenna_count: { label: "Nombre d’antennes" },
    min_input_voltage_volts: { label: "Tension d’alimentation minimale", unit: "V" },
    max_input_voltage_volts: { label: "Tension d’alimentation maximale", unit: "V" },
    failsafe_supported: { label: "Failsafe" },
    receiver_weight_grams: { label: "Poids", unit: "g" },
  },
  criticalField: {
    catalogField: "radio_protocol",
    preferredExtractionKey: "radioProtocolText",
    rawExtractionKey: "protocol",
    normalizeRawValue: normalizeRadioProtocol,
  },
  titleSignalKeywords: [
    "receiver",
    "récepteur",
    "recepteur",
    "rx",
    "elrs",
    "crossfire",
    "radio receiver",
  ],
};
