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
    uart_count_required: positiveInteger("uart_count_required"),
    supported_constellations: nonEmptyText("supported_constellations"),
    update_rate_hz: positiveNumber("update_rate_hz"),
    position_accuracy_meters: positiveNumber("position_accuracy_meters"),
    cold_start_time_seconds: positiveNumber("cold_start_time_seconds"),
    hot_start_time_seconds: positiveNumber("hot_start_time_seconds"),
    min_input_voltage_volts: positiveNumber("min_input_voltage_volts"),
    max_input_voltage_volts: positiveNumber("max_input_voltage_volts"),
    compass_supported: booleanValue("compass_supported"),
    antenna_type: nonEmptyText("antenna_type"),
    gps_weight_grams: positiveNumber("gps_weight_grams"),
  })
  .strict()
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
