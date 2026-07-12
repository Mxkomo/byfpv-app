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

export const FlightControllerSpecificationsSchema = z
  .object({
    controller_type: nonEmptyText("controller_type"),
    mcu: nonEmptyText("mcu"),
    gyro: nonEmptyText("gyro"),
    uart_count: positiveInteger("uart_count"),
    motor_output_count: positiveInteger("motor_output_count"),
    min_battery_cells: positiveInteger("min_battery_cells"),
    max_battery_cells: positiveInteger("max_battery_cells"),
    mount_pattern_mm: nonEmptyText("mount_pattern_mm"),
    firmware: nonEmptyText("firmware"),
    has_osd: booleanValue("has_osd"),
    blackbox_storage_mb: positiveInteger("blackbox_storage_mb"),
    has_barometer: booleanValue("has_barometer"),
    fc_weight_grams: positiveNumber("fc_weight_grams"),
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

export type FlightControllerSpecifications = z.infer<
  typeof FlightControllerSpecificationsSchema
>;

export function parseFlightControllerSpecifications(
  input: unknown,
): FlightControllerSpecifications {
  return FlightControllerSpecificationsSchema.parse(input);
}

export function safeParseFlightControllerSpecifications(input: unknown) {
  return FlightControllerSpecificationsSchema.safeParse(input);
}
