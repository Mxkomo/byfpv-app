import {
  BuzzerSpecificationsSchema,
  type BuzzerSpecifications,
} from "../../features/catalog/buzzer-specifications";
import { FPV_PRODUCT_SPEC_EXTRACTOR_VERSION } from "../product-spec-extraction/product-spec-extractor";
import type { GenericPublicationCategoryConfig } from "../generic-component-publication";

export const BUZZER_PUBLICATION_CONFIG: GenericPublicationCategoryConfig<
  "buzzer",
  BuzzerSpecifications
> = {
  category: "buzzer",
  categoryDisplayName: "buzzer",
  specsSchema: BuzzerSpecificationsSchema,
  structuredSourceVersion: "buzzer-draft-v1",
  extractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
  specificationFields: [
    "buzzer_type",
    "power_source",
    "min_battery_cells",
    "max_battery_cells",
    "control_interface",
    "self_powered",
    "backup_battery_capacity_mah",
    "backup_runtime_minutes",
    "sound_level_db",
    "lost_model_alarm_supported",
    "low_voltage_alarm_supported",
    "mounting_style",
    "buzzer_weight_grams",
  ],
  fieldMeta: {
    buzzer_type: { label: "Type de buzzer" },
    power_source: { label: "Alimentation" },
    min_battery_cells: { label: "Cellules minimales", unit: "S" },
    max_battery_cells: { label: "Cellules maximales", unit: "S" },
    control_interface: { label: "Interface de contrôle" },
    self_powered: { label: "Actif (auto-alimenté)" },
    backup_battery_capacity_mah: { label: "Capacité batterie de secours", unit: "mAh" },
    backup_runtime_minutes: { label: "Autonomie batterie de secours", unit: "min" },
    sound_level_db: { label: "Niveau sonore", unit: "dB" },
    lost_model_alarm_supported: { label: "Alarme modèle perdu" },
    low_voltage_alarm_supported: { label: "Alarme basse tension" },
    mounting_style: { label: "Style de montage" },
    buzzer_weight_grams: { label: "Poids", unit: "g" },
  },
  titleSignalKeywords: [
    "buzzer",
    "alarm",
    "alarme",
    "lost model",
    "finder",
    "led buzzer",
    "buzzer board",
  ],
};
