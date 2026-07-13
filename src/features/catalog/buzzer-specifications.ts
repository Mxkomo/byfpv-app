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
    min_battery_cells: positiveInteger("min_battery_cells"),
    max_battery_cells: positiveInteger("max_battery_cells"),
    control_interface: nonEmptyText("control_interface"),
    self_powered: booleanValue("self_powered"),
    backup_battery_capacity_mah: positiveNumber(
      "backup_battery_capacity_mah",
    ),
    backup_runtime_minutes: positiveNumber("backup_runtime_minutes"),
    sound_level_db: positiveNumber("sound_level_db"),
    lost_model_alarm_supported: booleanValue("lost_model_alarm_supported"),
    low_voltage_alarm_supported: booleanValue("low_voltage_alarm_supported"),
    mounting_style: nonEmptyText("mounting_style"),
    buzzer_weight_grams: positiveNumber("buzzer_weight_grams"),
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

export type BuzzerSpecifications = z.infer<typeof BuzzerSpecificationsSchema>;

export function parseBuzzerSpecifications(input: unknown): BuzzerSpecifications {
  return BuzzerSpecificationsSchema.parse(input);
}

export function safeParseBuzzerSpecifications(input: unknown) {
  return BuzzerSpecificationsSchema.safeParse(input);
}
