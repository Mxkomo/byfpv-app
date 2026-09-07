import { z } from "zod";

const positiveNumber = (fieldName: string) =>
  z
    .number({
      error: `${fieldName} doit être un nombre.`,
    })
    .positive(`${fieldName} doit être strictement positif.`);

const nonEmptyText = (fieldName: string) =>
  z
    .string({
      error: `${fieldName} doit être du texte.`,
    })
    .trim()
    .min(1, `${fieldName} ne doit pas être vide.`);

export const FrameSpecificationsSchema = z
  .object({
    wheelbase_mm: positiveNumber("wheelbase_mm"),
    max_prop_size_inches: positiveNumber("max_prop_size_inches"),
    motor_mount_patterns_mm: z
      .array(nonEmptyText("motor_mount_patterns_mm"), {
        error: "motor_mount_patterns_mm doit être un tableau.",
      })
      .nonempty("motor_mount_patterns_mm doit contenir au moins une valeur."),
    stack_mount_patterns_mm: z
      .array(nonEmptyText("stack_mount_patterns_mm"), {
        error: "stack_mount_patterns_mm doit être un tableau.",
      })
      .nonempty("stack_mount_patterns_mm doit contenir au moins une valeur."),
    // Nullable : aucune source fiable (AliExpress ni fabricant) trouvée pour
    // ce champ sur certains modèles (ex. Diatone Roma F5 V2). Consommé par
    // checkFrameFpvCameraCompatibility (src/features/compatibility/) : la
    // donnée manquante produit un verdict "missing-data" explicite plutôt
    // qu'un faux compatible/incompatible.
    camera_widths_mm: z
      .array(positiveNumber("camera_widths_mm"), {
        error: "camera_widths_mm doit être un tableau.",
      })
      .nonempty("camera_widths_mm doit contenir au moins une valeur.")
      .nullable(),
    // Nullable, même raison que camera_widths_mm ci-dessus — affichage uniquement.
    frame_weight_grams: positiveNumber("frame_weight_grams").nullable(),
    // Nullable, même raison que camera_widths_mm ci-dessus — affichage uniquement.
    frame_format: nonEmptyText("frame_format").nullable(),
    // Nullable : distinct de stack_mount_patterns_mm — un système vidéo
    // numérique intégré (DJI O4, Walksnail, HDZero en kit) n'utilise pas
    // forcément le même standard de montage qu'un stack FC/ESC classique,
    // et de nombreuses frames n'ont pas de standard documenté pour ce cas.
    // Consommé par checkFrameDigitalVtxSystemCompatibility
    // (src/features/compatibility/) : la donnée manquante produit un
    // verdict "missing-data" explicite plutôt qu'un faux
    // compatible/incompatible (voir Priorité 5).
    digital_vtx_mount_patterns_mm: z
      .array(nonEmptyText("digital_vtx_mount_patterns_mm"), {
        error: "digital_vtx_mount_patterns_mm doit être un tableau.",
      })
      .nonempty("digital_vtx_mount_patterns_mm doit contenir au moins une valeur.")
      .nullable(),
  })
  .strict();

export type FrameSpecifications = z.infer<typeof FrameSpecificationsSchema>;

export function parseFrameSpecifications(input: unknown): FrameSpecifications {
  return FrameSpecificationsSchema.parse(input);
}

export function safeParseFrameSpecifications(input: unknown) {
  return FrameSpecificationsSchema.safeParse(input);
}
