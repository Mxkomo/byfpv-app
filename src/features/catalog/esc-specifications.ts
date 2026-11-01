import { z } from "zod";
import { powerConnectorMounting } from "./power-connector-mounting";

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

export const EscSpecificationsSchema = z
  .object({
    esc_type: nonEmptyText("esc_type"),
    motor_output_count: positiveInteger("motor_output_count"),
    continuous_current_amps: positiveNumber("continuous_current_amps"),
    // Nullable : certains fabricants et revendeurs ne donnent que le courant
    // continu (JHEMCU GHF405AIO-HD : « 40A », aucune rafale publiée).
    // Affichage uniquement, non consommé par une vérification.
    burst_current_amps: positiveNumber("burst_current_amps").nullable(),
    min_battery_cells: positiveInteger("min_battery_cells"),
    max_battery_cells: positiveInteger("max_battery_cells"),
    mount_pattern_mm: nonEmptyText("mount_pattern_mm"),
    firmware: nonEmptyText("firmware"),
    // Nullable : ni SpeedyBee ni Holybro ne documentent le connecteur
    // d'alimentation sur leur propre page officielle (Holybro précise même
    // que le fil batterie doit être soudé, suggérant l'absence de
    // connecteur pré-installé) — aucune valeur inventée plutôt que de
    // bloquer l'import. Consommé par checkBatteryConnectorCompatibility,
    // qui ne se prononce que si la valeur est connue et reconnue.
    power_connector_type: nonEmptyText("power_connector_type").nullable(),
    // Optionnel et nullable : la prise ci-dessus est-elle au bout d'un câble
    // soudé (« pigtail », remplaçable : une batterie à autre prise donne un
    // avertissement « prise à remplacer ») ou intégrée à la carte
    // (« board », reste incompatible) ? Absent ou null = inconnu, traité
    // comme non remplaçable — jamais supposé.
    power_connector_mounting: powerConnectorMounting("power_connector_mounting")
      .nullable()
      .optional(),
    // Nullable : non documenté par certains fabricants (ex. Diatone Mamba
    // F55, absent de la page officielle diatone.us et des revendeurs) —
    // même raison que ci-dessus.
    esc_weight_grams: positiveNumber("esc_weight_grams").nullable(),
  })
  .strict()
  .refine(
    (specifications) =>
      specifications.burst_current_amps === null ||
      specifications.burst_current_amps >=
        specifications.continuous_current_amps,
    {
      message:
        "burst_current_amps doit être supérieur ou égal à continuous_current_amps.",
      path: ["burst_current_amps"],
    },
  )
  .refine(
    (specifications) =>
      specifications.max_battery_cells >= specifications.min_battery_cells,
    {
      message:
        "max_battery_cells doit être supérieur ou égal à min_battery_cells.",
      path: ["max_battery_cells"],
    },
  );

export type EscSpecifications = z.infer<typeof EscSpecificationsSchema>;

export function parseEscSpecifications(input: unknown): EscSpecifications {
  return EscSpecificationsSchema.parse(input);
}

export function safeParseEscSpecifications(input: unknown) {
  return EscSpecificationsSchema.safeParse(input);
}
