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

export const EscSpecificationsSchema = z
  .object({
    esc_type: nonEmptyText("esc_type"),
    motor_output_count: positiveInteger("motor_output_count"),
    continuous_current_amps: positiveNumber("continuous_current_amps"),
    burst_current_amps: positiveNumber("burst_current_amps"),
    min_battery_cells: positiveInteger("min_battery_cells"),
    max_battery_cells: positiveInteger("max_battery_cells"),
    mount_pattern_mm: nonEmptyText("mount_pattern_mm"),
    firmware: nonEmptyText("firmware"),
    power_connector_type: nonEmptyText("power_connector_type"),
    esc_weight_grams: positiveNumber("esc_weight_grams"),
  })
  .strict()
  .refine(
    (specifications) =>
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
