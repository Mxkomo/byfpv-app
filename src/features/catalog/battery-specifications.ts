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

export const BatterySpecificationsSchema = z
  .object({
    chemistry: nonEmptyText("chemistry"),
    cell_count: positiveInteger("cell_count"),
    capacity_mah: positiveInteger("capacity_mah"),
    continuous_discharge_c: positiveNumber("continuous_discharge_c"),
    burst_discharge_c: positiveNumber("burst_discharge_c"),
    connector_type: nonEmptyText("connector_type"),
    battery_weight_grams: positiveNumber("battery_weight_grams"),
  })
  .strict()
  .refine(
    (specifications) =>
      specifications.burst_discharge_c >=
      specifications.continuous_discharge_c,
    {
      message:
        "burst_discharge_c doit être supérieur ou égal à continuous_discharge_c.",
      path: ["burst_discharge_c"],
    },
  );

export type BatterySpecifications = z.infer<typeof BatterySpecificationsSchema>;

export function parseBatterySpecifications(
  input: unknown,
): BatterySpecifications {
  return BatterySpecificationsSchema.parse(input);
}

export function safeParseBatterySpecifications(input: unknown) {
  return BatterySpecificationsSchema.safeParse(input);
}
