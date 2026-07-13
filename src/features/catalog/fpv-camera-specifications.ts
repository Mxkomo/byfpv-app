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

export const FpvCameraSpecificationsSchema = z
  .object({
    camera_type: nonEmptyText("camera_type"),
    video_system: nonEmptyText("video_system"),
    sensor_type: nonEmptyText("sensor_type"),
    aspect_ratio: nonEmptyText("aspect_ratio"),
    video_resolution: nonEmptyText("video_resolution"),
    frame_rate_fps: positiveInteger("frame_rate_fps"),
    field_of_view_degrees: positiveNumber("field_of_view_degrees"),
    min_input_voltage_volts: positiveNumber("min_input_voltage_volts"),
    max_input_voltage_volts: positiveNumber("max_input_voltage_volts"),
    camera_format: nonEmptyText("camera_format"),
    camera_width_mm: positiveNumber("camera_width_mm"),
    low_light_supported: booleanValue("low_light_supported"),
    camera_weight_grams: positiveNumber("camera_weight_grams"),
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

export type FpvCameraSpecifications = z.infer<
  typeof FpvCameraSpecificationsSchema
>;

export function parseFpvCameraSpecifications(
  input: unknown,
): FpvCameraSpecifications {
  return FpvCameraSpecificationsSchema.parse(input);
}

export function safeParseFpvCameraSpecifications(input: unknown) {
  return FpvCameraSpecificationsSchema.safeParse(input);
}
