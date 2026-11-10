import { z } from "zod";
import {
  VIDEO_ECOSYSTEM_CONSISTENCY_MESSAGE,
  videoEcosystemField,
  videoEcosystemMatchesVideoSystem,
} from "./video-ecosystem";

const positiveNumber = (fieldName: string) =>
  z
    .number({
      error: `${fieldName} doit être un nombre.`,
    })
    .positive(`${fieldName} doit être strictement positif.`);

const positiveInteger = (fieldName: string) =>
  z
    .number({
      error: `${fieldName} doit être un nombre entier.`,
    })
    .int(`${fieldName} doit être un nombre entier.`)
    .positive(`${fieldName} doit être strictement positif.`);

const nonEmptyText = (fieldName: string) =>
  z
    .string({
      error: `${fieldName} doit être du texte.`,
    })
    .trim()
    .min(1, `${fieldName} ne doit pas être vide.`);

const booleanValue = (fieldName: string) =>
  z.boolean({
    error: `${fieldName} doit être un booléen.`,
  });

export const FpvCameraSpecificationsSchema = z
  .object({
    // Nullable : aucun libellé de "type" explicite n'est publié par les
    // vendeurs observés (voir docs/fpv-camera-import-blocked-missing-specs.md).
    // Non consommé par une vérification de compatibilité.
    camera_type: nonEmptyText("camera_type").nullable(),
    video_system: nonEmptyText("video_system"),
    // Optionnel et nullable (voir video-ecosystem.ts) : analog, dji,
    // walksnail ou hdzero, cohérent avec video_system. Consommé par
    // checkVideoTransmitterFpvCameraCompatibility.
    video_ecosystem: videoEcosystemField,
    // Nullable : non publié de façon fiable par fiche produit — plusieurs
    // annonces Foxeer Razer Mini V3 réelles omettent tout libellé de type de
    // capteur (voir docs/fpv-camera-import-blocked-missing-specs.md). Non
    // consommé par une vérification de compatibilité.
    sensor_type: nonEmptyText("sensor_type").nullable(),
    aspect_ratio: nonEmptyText("aspect_ratio"),
    video_resolution: nonEmptyText("video_resolution"),
    // Nullable : non publié par les vendeurs observés pour les caméras
    // analogiques (voir docs/fpv-camera-import-blocked-missing-specs.md).
    // Non consommé par une vérification de compatibilité.
    frame_rate_fps: positiveInteger("frame_rate_fps").nullable(),
    // Nullable : idem — non publié de façon fiable par fiche produit.
    field_of_view_degrees: positiveNumber("field_of_view_degrees").nullable(),
    min_input_voltage_volts: positiveNumber("min_input_voltage_volts"),
    max_input_voltage_volts: positiveNumber("max_input_voltage_volts"),
    // Nullable : idem — les dimensions de boîtier (ex. "22x22mm") ne sont
    // pas systématiquement publiées sur toutes les annonces du même modèle
    // (voir docs/fpv-camera-import-blocked-missing-specs.md). Non consommé
    // par une vérification de compatibilité.
    camera_format: nonEmptyText("camera_format").nullable(),
    // Nullable : idem — même source que camera_format ("22x22mm"), absente
    // de cette annonce. Consommé par checkFrameFpvCameraCompatibility
    // (src/features/compatibility/), comparé à camera_widths_mm PLURIEL sur
    // le Frame : la donnée manquante produit un verdict "missing-data"
    // explicite plutôt qu'un faux compatible/incompatible.
    camera_width_mm: positiveNumber("camera_width_mm").nullable(),
    // Nullable : les revendications basse lumière sont souvent vagues côté
    // vendeur (marketing sans confirmation nette) — aucune valeur inventée
    // plutôt que de bloquer l'import. Non consommé par une vérification de
    // compatibilité (voir src/features/compatibility/).
    low_light_supported: booleanValue("low_light_supported").nullable(),
    // Nullable : idem — poids rarement publié pour les caméras analogiques
    // observées.
    camera_weight_grams: positiveNumber("camera_weight_grams").nullable(),
  })
  .strict()
  .refine(
    (specifications) =>
      videoEcosystemMatchesVideoSystem(specifications.video_ecosystem, specifications.video_system),
    { message: VIDEO_ECOSYSTEM_CONSISTENCY_MESSAGE, path: ["video_ecosystem"] },
  )
  .refine(
    (specifications) =>
      specifications.max_input_voltage_volts >=
      specifications.min_input_voltage_volts,
    {
      message:
        "max_input_voltage_volts doit être supérieur ou égal à min_input_voltage_volts.",
      path: ["max_input_voltage_volts"],
    },
  );

export type FpvCameraSpecifications = z.infer<
  typeof FpvCameraSpecificationsSchema
>;

export function parseFpvCameraSpecifications(
  input: unknown,
): FpvCameraSpecifications {
  return FpvCameraSpecificationsSchema.parse(input);
}

export function safeParseFpvCameraSpecifications(input: unknown) {
  return FpvCameraSpecificationsSchema.safeParse(input);
}
