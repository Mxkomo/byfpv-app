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

export const VideoTransmitterSpecificationsSchema = z
  .object({
    transmitter_type: nonEmptyText("transmitter_type"),
    video_system: nonEmptyText("video_system"),
    frequency_band: nonEmptyText("frequency_band"),
    channel_count: positiveInteger("channel_count"),
    min_battery_cells: positiveInteger("min_battery_cells"),
    max_battery_cells: positiveInteger("max_battery_cells"),
    max_output_power_mw: positiveNumber("max_output_power_mw"),
    fc_connection: nonEmptyText("fc_connection"),
    uart_count_required: positiveInteger("uart_count_required"),
    antenna_connector: nonEmptyText("antenna_connector"),
    // Nullable : fonctionnalités additionnelles souvent absentes des fiches
    // produit (ni confirmées ni infirmées explicitement) — aucune valeur
    // inventée plutôt que de bloquer l'import. Non consommés par une
    // vérification de compatibilité (voir src/features/compatibility/).
    pit_mode_supported: booleanValue("pit_mode_supported").nullable(),
    microphone_supported: booleanValue("microphone_supported").nullable(),
    vtx_weight_grams: positiveNumber("vtx_weight_grams"),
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

export type VideoTransmitterSpecifications = z.infer<
  typeof VideoTransmitterSpecificationsSchema
>;

export function parseVideoTransmitterSpecifications(
  input: unknown,
): VideoTransmitterSpecifications {
  return VideoTransmitterSpecificationsSchema.parse(input);
}

export function safeParseVideoTransmitterSpecifications(input: unknown) {
  return VideoTransmitterSpecificationsSchema.safeParse(input);
}
