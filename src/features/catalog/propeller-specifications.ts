import { z } from "zod";

const positiveNumber = (fieldName: string) =>
  z
    .number({
      error: `${fieldName} doit être un nombre.`,
    })
    .finite(`${fieldName} doit être un nombre fini.`)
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

export const PropellerSpecificationsSchema = z
  .object({
    diameter_inches: positiveNumber("diameter_inches"),
    // Nullable : aucune source AliExpress fiable trouvée pour ce champ (voir
    // docs/propeller-import-blocked-missing-specs.md). Non consommé par une
    // vérification de compatibilité (seul checkMotorPropellerCompatibility
    // existe côté hélice et ne lit que mount_type ; checkFramePropeller
    // Compatibility ne lit que diameter_inches) — affichage uniquement.
    pitch_inches: positiveNumber("pitch_inches").nullable(),
    blade_count: positiveInteger("blade_count"),
    // Nullable, même raison que pitch_inches ci-dessus. Le tableau "Détails"
    // AliExpress ne propose structurellement pas ce champ pour cette
    // catégorie (constaté sur le Gemfan Windancer T5043C, 3 annonces
    // vendeur distinctes) — affichage uniquement.
    shaft_hole_mm: positiveNumber("shaft_hole_mm").nullable(),
    // Nullable, même raison que pitch_inches ci-dessus — affichage uniquement.
    hub_thickness_mm: positiveNumber("hub_thickness_mm").nullable(),
    material: nonEmptyText("material"),
    // Nullable : aucune source AliExpress fiable trouvée pour ce champ (voir
    // docs/propeller-import-blocked-missing-specs.md). Consommé par
    // checkMotorPropellerCompatibility : la donnée manquante produit un
    // verdict "missing-data" explicite plutôt qu'un faux
    // compatible/incompatible (voir Priorité 5,
    // src/features/compatibility/compatibility-verdict.ts).
    mount_type: nonEmptyText("mount_type").nullable(),
    // Nullable, même raison que shaft_hole_mm ci-dessus — affichage uniquement.
    propeller_weight_grams: positiveNumber("propeller_weight_grams").nullable(),
  })
  .strict();

export type PropellerSpecifications = z.infer<
  typeof PropellerSpecificationsSchema
>;

export function parsePropellerSpecifications(
  input: unknown,
): PropellerSpecifications {
  return PropellerSpecificationsSchema.parse(input);
}

export function safeParsePropellerSpecifications(input: unknown) {
  return PropellerSpecificationsSchema.safeParse(input);
}
