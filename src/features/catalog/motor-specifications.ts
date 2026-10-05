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

export const MotorSpecificationsSchema = z
  .object({
    stator_width_mm: positiveNumber("stator_width_mm"),
    stator_height_mm: positiveNumber("stator_height_mm"),
    kv: positiveInteger("kv"),
    mount_pattern_mm: nonEmptyText("mount_pattern_mm"),
    // Nullable : aucune source (titre AliExpress, fiche fabricant,
    // revendeurs) ne documente ce champ pour le T-Motor Velox V2207 V2
    // 1750KV. Consommé par checkMotorPropellerCompatibility : la donnée
    // manquante produit un verdict "missing-data" explicite plutôt qu'un
    // faux compatible/incompatible (voir Priorité 5,
    // src/features/compatibility/compatibility-verdict.ts).
    propeller_mount_type: nonEmptyText("propeller_mount_type").nullable(),
    // Diamètre de l'arbre de fixation de l'hélice (côté hélice, celui qui
    // traverse le moyeu : 5 pour un arbre M5), pas l'arbre interne du rotor.
    // Une page qui donne les deux (« prop mounting shaft diameter: 5mm » et
    // « Shaft Diameter: 4.0mm ») → 5. Décidé après le pilote de revue du
    // 2026-10-05 (docs/review-semi-automatic-pilot-2026-10.md).
    shaft_diameter_mm: positiveNumber("shaft_diameter_mm"),
    motor_weight_grams: positiveNumber("motor_weight_grams"),
    min_battery_cells: positiveInteger("min_battery_cells"),
    max_battery_cells: positiveInteger("max_battery_cells"),
  })
  .strict()
  .refine(
    (specifications) =>
      specifications.max_battery_cells >= specifications.min_battery_cells,
    {
      message:
        "max_battery_cells doit être supérieur ou égal à min_battery_cells.",
      path: ["max_battery_cells"],
    },
  );

export type MotorSpecifications = z.infer<typeof MotorSpecificationsSchema>;

export function parseMotorSpecifications(input: unknown): MotorSpecifications {
  return MotorSpecificationsSchema.parse(input);
}

export function safeParseMotorSpecifications(input: unknown) {
  return MotorSpecificationsSchema.safeParse(input);
}
