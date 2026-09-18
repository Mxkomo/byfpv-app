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

export const BuzzerSpecificationsSchema = z
  .object({
    buzzer_type: nonEmptyText("buzzer_type"),
    power_source: nonEmptyText("power_source"),
    // Nullable : la plupart des buzzers FPV sont alimentés en 5V régulé
    // depuis le BEC du contrôleur de vol et n'affichent donc pas de plage
    // de cellules batterie sur leur fiche produit — non fabriqué. Purement
    // informatif : le moteur de compatibilité ne vérifie plus cette plage
    // (voir l'audit du 2026-09-18 — les buzzers réels du catalogue sont
    // tous alimentés par le rail 5V du FC, jamais par le nombre de
    // cellules de la batterie principale, donc rien à vérifier ici).
    min_battery_cells: positiveInteger("min_battery_cells").nullable(),
    max_battery_cells: positiveInteger("max_battery_cells").nullable(),
    // Nullable : spécification datasheet, quasi jamais publiée sur une
    // fiche produit AliExpress — non consommée par le moteur de
    // compatibilité.
    control_interface: nonEmptyText("control_interface").nullable(),
    self_powered: booleanValue("self_powered"),
    backup_battery_capacity_mah: positiveNumber(
      "backup_battery_capacity_mah",
    ).nullable(),
    backup_runtime_minutes: positiveNumber(
      "backup_runtime_minutes",
    ).nullable(),
    sound_level_db: positiveNumber("sound_level_db").nullable(),
    lost_model_alarm_supported: booleanValue(
      "lost_model_alarm_supported",
    ).nullable(),
    low_voltage_alarm_supported: booleanValue(
      "low_voltage_alarm_supported",
    ).nullable(),
    mounting_style: nonEmptyText("mounting_style").nullable(),
    // Nullable : poids rarement publié sur les fiches AliExpress pour les
    // petits buzzers — non consommé par le moteur de compatibilité.
    buzzer_weight_grams: positiveNumber("buzzer_weight_grams").nullable(),
  })
  .strict()
  .refine(
    (specifications) =>
      specifications.max_battery_cells === null ||
      specifications.min_battery_cells === null ||
      specifications.max_battery_cells >= specifications.min_battery_cells,
    {
      message:
        "max_battery_cells doit être supérieur ou égal à min_battery_cells.",
      path: ["max_battery_cells"],
    },
  );

export type BuzzerSpecifications = z.infer<typeof BuzzerSpecificationsSchema>;

export function parseBuzzerSpecifications(input: unknown): BuzzerSpecifications {
  return BuzzerSpecificationsSchema.parse(input);
}

export function safeParseBuzzerSpecifications(input: unknown) {
  return BuzzerSpecificationsSchema.safeParse(input);
}
