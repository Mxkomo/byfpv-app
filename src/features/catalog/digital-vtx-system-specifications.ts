import { z } from "zod";
import { digitalVideoEcosystemField } from "./video-ecosystem";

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
    // Optionnel et nullable (voir video-ecosystem.ts) : dji, walksnail ou
    // hdzero — un kit numérique n'est jamais analogique. Affichage et
    // cohérence pour l'instant : aucune règle ne le lit encore (la caméra
    // n'est pas vérifiée face au kit, voir builder-result.ts).
    video_ecosystem: digitalVideoEcosystemField,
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
    // Entraxes de fixation de l'unité aérienne — une liste : l'O4 Air Unit
    // Pro en a deux (20 × 20 et 25,5 × 25,5, manuel DJI p. 6). Nullable :
    // système propriétaire fermé, pas toujours de standard documenté.
    // Consommé par checkFrameDigitalVtxSystemCompatibility : compatible si
    // un entraxe correspond à un de ceux de la frame ; donnée manquante →
    // "missing-data" (voir Priorité 5). Lire via
    // getDigitalVtxSystemMountPatterns, qui tient compte de l'ancien champ.
    mount_patterns_mm: z
      .array(nonEmptyText("mount_patterns_mm"), {
        error: "mount_patterns_mm doit être un tableau.",
      })
      .nonempty("mount_patterns_mm doit contenir au moins une valeur.")
      .nullable()
      .optional(),
    // Ancien champ à un seul entraxe, encore accepté pour que le code se
    // déploie avant le SQL qui le remplace par mount_patterns_mm
    // (scripts/cloud/digital-vtx-mount-patterns-2026-11-01.sql). Jamais
    // écrit : le formulaire de publication ne connaît que mount_patterns_mm.
    mount_pattern_mm: nonEmptyText("mount_pattern_mm").nullable().optional(),
    // Nullable : uniquement pertinent quand le kit est vendu sans lunettes
    // (includes_goggles = false) ; affichage uniquement, non consommé par
    // une vérification de compatibilité automatique (système fermé).
    compatible_goggles: nonEmptyText("compatible_goggles").nullable(),
  })
  .strict();

export type DigitalVtxSystemSpecifications = z.infer<
  typeof DigitalVtxSystemSpecificationsSchema
>;

/** Entraxes de fixation du système, nouveau champ d'abord, ancien champ
 * (une valeur) sinon ; null quand aucun n'est renseigné. */
export function getDigitalVtxSystemMountPatterns(
  specifications: Pick<DigitalVtxSystemSpecifications, "mount_patterns_mm" | "mount_pattern_mm">,
): string[] | null {
  if (specifications.mount_patterns_mm) return [...specifications.mount_patterns_mm];
  return specifications.mount_pattern_mm ? [specifications.mount_pattern_mm] : null;
}

export function parseDigitalVtxSystemSpecifications(
  input: unknown,
): DigitalVtxSystemSpecifications {
  return DigitalVtxSystemSpecificationsSchema.parse(input);
}

export function safeParseDigitalVtxSystemSpecifications(input: unknown) {
  return DigitalVtxSystemSpecificationsSchema.safeParse(input);
}
