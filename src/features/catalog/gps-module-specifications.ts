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

export const GpsModuleSpecificationsSchema = z
  .object({
    module_type: nonEmptyText("module_type"),
    fc_connection: nonEmptyText("fc_connection"),
    // Compat-critique (budget UART FC/récepteur/VTX/GPS) : aucun gap de
    // données connu pour l'instant, reste obligatoire.
    uart_count_required: positiveInteger("uart_count_required"),
    supported_constellations: nonEmptyText("supported_constellations"),
    // Nullable : spécification datasheet, quasi jamais publiée sur une
    // fiche produit AliExpress — non consommée par le moteur de
    // compatibilité.
    update_rate_hz: positiveNumber("update_rate_hz").nullable(),
    position_accuracy_meters: positiveNumber(
      "position_accuracy_meters",
    ).nullable(),
    cold_start_time_seconds: positiveNumber(
      "cold_start_time_seconds",
    ).nullable(),
    hot_start_time_seconds: positiveNumber(
      "hot_start_time_seconds",
    ).nullable(),
    min_input_voltage_volts: positiveNumber(
      "min_input_voltage_volts",
    ).nullable(),
    max_input_voltage_volts: positiveNumber(
      "max_input_voltage_volts",
    ).nullable(),
    compass_supported: booleanValue("compass_supported"),
    antenna_type: nonEmptyText("antenna_type").nullable(),
    // Nullable : poids rarement publié sur les fiches AliExpress pour les
    // petits modules GPS — non consommé par le moteur de compatibilité.
    gps_weight_grams: positiveNumber("gps_weight_grams").nullable(),
  })
  .strict()
  .refine(
    (specifications) =>
      specifications.max_input_voltage_volts === null ||
      specifications.min_input_voltage_volts === null ||
      specifications.max_input_voltage_volts >=
        specifications.min_input_voltage_volts,
    {
      message:
        "max_input_voltage_volts doit être supérieur ou égal à min_input_voltage_volts.",
      path: ["max_input_voltage_volts"],
    },
  );

export type GpsModuleSpecifications = z.infer<
  typeof GpsModuleSpecificationsSchema
>;

export function parseGpsModuleSpecifications(
  input: unknown,
): GpsModuleSpecifications {
  return GpsModuleSpecificationsSchema.parse(input);
}

export function safeParseGpsModuleSpecifications(input: unknown) {
  return GpsModuleSpecificationsSchema.safeParse(input);
}
