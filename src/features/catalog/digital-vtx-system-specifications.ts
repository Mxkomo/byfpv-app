import { z } from "zod";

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

export const DigitalVtxSystemSpecificationsSchema = z
  .object({
    system_brand: nonEmptyText("system_brand"),
    system_generation: nonEmptyText("system_generation"),
    includes_air_unit: booleanValue("includes_air_unit"),
    includes_goggles: booleanValue("includes_goggles"),
    includes_antenna: booleanValue("includes_antenna"),
    // Caméra FPV intégrée à l'unité aérienne (DJI O4 Air Unit Pro : « module
    // caméra inclus »). Nullable et optionnel : absent ou null = inconnu, la
    // caméra FPV reste alors requise dans le Builder — jamais supposé.
    includes_camera: booleanValue("includes_camera").nullable().optional(),
    max_resolution: nonEmptyText("max_resolution"),
    // Nullable : la latence n'est pas systématiquement publiée par les
    // revendeurs pour chaque kit — aucune valeur inventée plutôt que de
    // bloquer l'import. Affichage uniquement.
    latency_ms: positiveInteger("latency_ms").nullable(),
    // Nullable, même raison que latency_ms — convention identique à tous
    // les autres poids du catalogue (vtx_weight_grams, antenna_weight_grams...).
    weight_grams: positiveNumber("weight_grams").nullable(),
    // Nullable : système propriétaire fermé, pas toujours de standard de
    // montage documenté. Consommé par checkFrameDigitalVtxSystemCompatibility
    // (src/features/compatibility/) : la donnée manquante produit un
    // verdict "missing-data" explicite plutôt qu'un faux
    // compatible/incompatible (voir Priorité 5).
    mount_pattern_mm: nonEmptyText("mount_pattern_mm").nullable(),
    // Nullable : uniquement pertinent quand le kit est vendu sans lunettes
    // (includes_goggles = false) ; affichage uniquement, non consommé par
    // une vérification de compatibilité automatique (système fermé).
    compatible_goggles: nonEmptyText("compatible_goggles").nullable(),
  })
  .strict();

export type DigitalVtxSystemSpecifications = z.infer<
  typeof DigitalVtxSystemSpecificationsSchema
>;

export function parseDigitalVtxSystemSpecifications(
  input: unknown,
): DigitalVtxSystemSpecifications {
  return DigitalVtxSystemSpecificationsSchema.parse(input);
}

export function safeParseDigitalVtxSystemSpecifications(input: unknown) {
  return DigitalVtxSystemSpecificationsSchema.safeParse(input);
}
