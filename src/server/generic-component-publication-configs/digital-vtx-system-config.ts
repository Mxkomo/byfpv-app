import {
  DigitalVtxSystemSpecificationsSchema,
  type DigitalVtxSystemSpecifications,
} from "../../features/catalog/digital-vtx-system-specifications";
import { FPV_PRODUCT_SPEC_EXTRACTOR_VERSION } from "../product-spec-extraction/product-spec-extractor";
import type { GenericPublicationCategoryConfig } from "../generic-component-publication";

export const DIGITAL_VTX_SYSTEM_PUBLICATION_CONFIG: GenericPublicationCategoryConfig<
  "digital-vtx-system",
  DigitalVtxSystemSpecifications
> = {
  category: "digital-vtx-system",
  categoryDisplayName: "système vidéo numérique",
  specsSchema: DigitalVtxSystemSpecificationsSchema,
  structuredSourceVersion: "digital-vtx-system-draft-v1",
  extractorVersion: FPV_PRODUCT_SPEC_EXTRACTOR_VERSION,
  specificationFields: [
    "system_brand",
    "system_generation",
    "video_ecosystem",
    "includes_air_unit",
    "includes_goggles",
    "includes_antenna",
    "max_resolution",
    "latency_ms",
    "weight_grams",
    "mount_patterns_mm",
    "compatible_goggles",
  ],
  fieldMeta: {
    system_brand: { label: "Marque du système" },
    system_generation: { label: "Génération" },
    video_ecosystem: { label: "Écosystème vidéo (dji, walksnail, hdzero)" },
    includes_air_unit: { label: "Module air unit inclus" },
    includes_goggles: { label: "Lunettes incluses" },
    includes_antenna: { label: "Antenne incluse" },
    max_resolution: { label: "Résolution maximale" },
    latency_ms: { label: "Latence", unit: "ms" },
    weight_grams: { label: "Poids (air unit)", unit: "g" },
    mount_patterns_mm: { label: "Entraxes de fixation", unit: "mm" },
    compatible_goggles: { label: "Lunettes compatibles" },
  },
  // Pas de champ critique : pas de recherche/classification automatique
  // pour cette catégorie (systèmes propriétaires en kit, sourcés
  // uniquement via l'import par ID exact) — voir titleSignalKeywords
  // ci-dessous, conservé pour éviter une mauvaise classification si un
  // produit de cette catégorie apparaît malgré tout dans une recherche.
  titleSignalKeywords: [
    "dji o4",
    "o4 air unit",
    "o4 pro",
    "walksnail avatar",
    "hdzero kit",
    "digital vtx system",
    "digital fpv system",
    "hd fpv system",
  ],
};
