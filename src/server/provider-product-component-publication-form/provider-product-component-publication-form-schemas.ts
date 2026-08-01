import { z } from "zod";
import {
  BatterySpecificationsSchema,
} from "../../features/catalog/battery-specifications";
import {
  FrameSpecificationsSchema,
} from "../../features/catalog/frame-specifications";
import { EscSpecificationsSchema } from "../../features/catalog/esc-specifications";
import { FlightControllerSpecificationsSchema } from "../../features/catalog/flight-controller-specifications";
import {
  BATTERY_PUBLICATION_QUALITY_WARNING_CODES,
} from "../battery-publication-quality";
import {
  MotorSpecificationsSchema,
} from "../../features/catalog/motor-specifications";
import {
  PropellerSpecificationsSchema,
} from "../../features/catalog/propeller-specifications";
import {
  FRAME_PUBLICATION_QUALITY_WARNING_CODES,
} from "../frame-publication-quality";
import { ESC_PUBLICATION_QUALITY_WARNING_CODES } from "../esc-publication-quality";
import { FLIGHT_CONTROLLER_PUBLICATION_QUALITY_WARNING_CODES } from "../flight-controller-publication-quality";
import {
  MOTOR_PUBLICATION_QUALITY_WARNING_CODES,
} from "../motor-publication-quality/motor-publication-quality-types";
import {
  PROPELLER_PUBLICATION_QUALITY_ISSUE_CODES,
} from "../propeller-publication-quality";

export const ProviderProductComponentPublicationFormIntentSchema = z.enum([
  "preview",
  "publish",
]);

const optionalText = z.preprocess(
  (value) =>
    value === null ||
    (typeof value === "string" && value.trim().length === 0)
      ? undefined
      : value,
  z.string().trim().min(1).optional(),
);

const nullableText = z.preprocess(
  (value) => (value === null || value === "" ? null : value),
  z
    .string()
    .trim()
    .transform((value) => value || null)
    .nullable(),
);

const nullableHttpUrl = z.preprocess(
  (value) =>
    value === null ||
    (typeof value === "string" && value.trim().length === 0)
      ? null
      : value,
  z
    .string()
    .trim()
    .refine((value) => {
      try {
        const url = new URL(value);
        return url.protocol === "http:" || url.protocol === "https:";
      } catch {
        return false;
      }
    })
    .nullable(),
);

const finiteNumericText = z
  .string()
  .trim()
  .regex(/^\+?(?:\d+(?:\.\d+)?|\.\d+)$/)
  .transform(Number)
  .pipe(z.number().finite());

function numericText(schema: z.ZodType<number, number>) {
  return finiteNumericText.pipe(schema);
}

function optionalNumericText(schema: z.ZodType<number, number>) {
  return z.preprocess(
    (value) =>
      value === null ||
      (typeof value === "string" && value.trim().length === 0)
        ? undefined
        : value,
    numericText(schema).optional(),
  );
}

function optionalSpecificationText(
  schema: z.ZodType<string, string>,
) {
  return z.preprocess(
    (value) =>
      value === null ||
      (typeof value === "string" && value.trim().length === 0)
        ? undefined
        : value,
    z.string().pipe(schema).optional(),
  );
}

const strictBooleanText = z
  .enum(["true", "false"])
  .transform((value) => value === "true");

const optionalBooleanText = z.preprocess(
  (value) =>
    value === null ||
    (typeof value === "string" && value.trim().length === 0)
      ? undefined
      : value,
  strictBooleanText.optional(),
);

function acknowledgementJson<TSchema extends z.ZodType>(
  schema: TSchema,
) {
  return z
    .string()
    .transform((value, context): unknown => {
      try {
        return JSON.parse(value) as unknown;
      } catch {
        context.addIssue({
          code: "custom",
          message: "Confirmation qualité invalide.",
        });
        return z.NEVER;
      }
    })
    .pipe(schema);
}

const commonShape = {
  brand: optionalText,
  model: optionalText,
  slug: optionalText,
  description: nullableText,
  imageUrl: nullableHttpUrl,
};

const explicitConfirmation = z
  .union([z.literal("on"), z.null()])
  .transform((value) => value === "on");

const FrameAcknowledgementSchema = acknowledgementJson(
  z
    .object({
      code: z.enum(FRAME_PUBLICATION_QUALITY_WARNING_CODES),
      fingerprint: z
        .string()
        .regex(/^frame-quality-v1:[a-f0-9]{64}$/),
    })
    .strict(),
);

const MotorAcknowledgementSchema = acknowledgementJson(
  z
    .object({
      code: z.enum(MOTOR_PUBLICATION_QUALITY_WARNING_CODES),
      fingerprint: z
        .string()
        .regex(/^motor-quality-v1:[a-f0-9]{64}$/),
    })
    .strict(),
);

const BatteryAcknowledgementSchema = acknowledgementJson(
  z
    .object({
      code: z.enum(BATTERY_PUBLICATION_QUALITY_WARNING_CODES),
      fingerprint: z
        .string()
        .regex(/^battery-quality-v1:[a-f0-9]{64}$/),
    })
    .strict(),
);

const EscAcknowledgementSchema = acknowledgementJson(
  z
    .object({
      code: z.enum(ESC_PUBLICATION_QUALITY_WARNING_CODES),
      fingerprint: z.string().regex(/^esc-quality-v1:[a-f0-9]{64}$/),
    })
    .strict(),
);

const FlightControllerAcknowledgementSchema = acknowledgementJson(
  z
    .object({
      code: z.enum(FLIGHT_CONTROLLER_PUBLICATION_QUALITY_WARNING_CODES),
      fingerprint: z
        .string()
        .regex(/^flight-controller-quality-v1:[a-f0-9]{64}$/),
    })
    .strict(),
);

const batteryShape = {
  ...commonShape,
  chemistry: optionalSpecificationText(
    BatterySpecificationsSchema.shape.chemistry,
  ),
  cell_count: optionalNumericText(
    BatterySpecificationsSchema.shape.cell_count,
  ),
  capacity_mah: optionalNumericText(
    BatterySpecificationsSchema.shape.capacity_mah,
  ),
  continuous_discharge_c: optionalNumericText(
    BatterySpecificationsSchema.shape.continuous_discharge_c,
  ),
  burst_discharge_c: optionalNumericText(
    BatterySpecificationsSchema.shape.burst_discharge_c,
  ),
  connector_type: optionalSpecificationText(
    BatterySpecificationsSchema.shape.connector_type,
  ),
  battery_weight_grams: optionalNumericText(
    BatterySpecificationsSchema.shape.battery_weight_grams,
  ),
  qualityWarningAcknowledgement: z.array(BatteryAcknowledgementSchema),
};

const escShape = {
  ...commonShape,
  esc_type: optionalSpecificationText(EscSpecificationsSchema.shape.esc_type),
  motor_output_count: optionalNumericText(
    EscSpecificationsSchema.shape.motor_output_count,
  ),
  continuous_current_amps: optionalNumericText(
    EscSpecificationsSchema.shape.continuous_current_amps,
  ),
  burst_current_amps: optionalNumericText(
    EscSpecificationsSchema.shape.burst_current_amps,
  ),
  min_battery_cells: optionalNumericText(
    EscSpecificationsSchema.shape.min_battery_cells,
  ),
  max_battery_cells: optionalNumericText(
    EscSpecificationsSchema.shape.max_battery_cells,
  ),
  mount_pattern_mm: optionalSpecificationText(
    EscSpecificationsSchema.shape.mount_pattern_mm,
  ),
  firmware: optionalSpecificationText(EscSpecificationsSchema.shape.firmware),
  power_connector_type: optionalSpecificationText(
    EscSpecificationsSchema.shape.power_connector_type,
  ),
  esc_weight_grams: optionalNumericText(
    EscSpecificationsSchema.shape.esc_weight_grams,
  ),
  qualityWarningAcknowledgement: z.array(EscAcknowledgementSchema),
};

const flightControllerShape = {
  ...commonShape,
  controller_type: optionalSpecificationText(
    FlightControllerSpecificationsSchema.shape.controller_type,
  ),
  mcu: optionalSpecificationText(
    FlightControllerSpecificationsSchema.shape.mcu,
  ),
  gyro: optionalSpecificationText(
    FlightControllerSpecificationsSchema.shape.gyro,
  ),
  uart_count: optionalNumericText(
    FlightControllerSpecificationsSchema.shape.uart_count,
  ),
  motor_output_count: optionalNumericText(
    FlightControllerSpecificationsSchema.shape.motor_output_count,
  ),
  min_battery_cells: optionalNumericText(
    FlightControllerSpecificationsSchema.shape.min_battery_cells,
  ),
  max_battery_cells: optionalNumericText(
    FlightControllerSpecificationsSchema.shape.max_battery_cells,
  ),
  mount_pattern_mm: optionalSpecificationText(
    FlightControllerSpecificationsSchema.shape.mount_pattern_mm,
  ),
  firmware: optionalSpecificationText(
    FlightControllerSpecificationsSchema.shape.firmware,
  ),
  has_osd: optionalBooleanText,
  blackbox_storage_mb: optionalNumericText(
    FlightControllerSpecificationsSchema.shape.blackbox_storage_mb,
  ),
  has_barometer: optionalBooleanText,
  fc_weight_grams: optionalNumericText(
    FlightControllerSpecificationsSchema.shape.fc_weight_grams,
  ),
  qualityWarningAcknowledgement: z.array(
    FlightControllerAcknowledgementSchema,
  ),
};

const frameShape = {
  ...commonShape,
  wheelbase_mm: optionalNumericText(
    FrameSpecificationsSchema.shape.wheelbase_mm,
  ),
  max_prop_size_inches: optionalNumericText(
    FrameSpecificationsSchema.shape.max_prop_size_inches,
  ),
  motor_mount_patterns_mm: z
    .array(z.string())
    .pipe(FrameSpecificationsSchema.shape.motor_mount_patterns_mm)
    .optional(),
  stack_mount_patterns_mm: z
    .array(z.string())
    .pipe(FrameSpecificationsSchema.shape.stack_mount_patterns_mm)
    .optional(),
  camera_widths_mm: z
    .array(finiteNumericText)
    .pipe(FrameSpecificationsSchema.shape.camera_widths_mm)
    .optional(),
  frame_weight_grams: optionalNumericText(
    FrameSpecificationsSchema.shape.frame_weight_grams,
  ),
  frame_format: optionalSpecificationText(
    FrameSpecificationsSchema.shape.frame_format,
  ),
  qualityWarningAcknowledgement: z.array(FrameAcknowledgementSchema),
};

const motorShape = {
  ...commonShape,
  confirmIdentity: explicitConfirmation,
  confirmSpecifications: explicitConfirmation,
  structuredSourceRevision: z.preprocess(
    (value) => value === null ? undefined : value,
    z.coerce.number().int().positive().optional(),
  ),
  variantResolutionKey: z.preprocess(
    (value) => value === null ? undefined : value,
    z.string().trim().min(1).optional(),
  ),
  stator_width_mm: optionalNumericText(
    MotorSpecificationsSchema.shape.stator_width_mm,
  ),
  stator_height_mm: optionalNumericText(
    MotorSpecificationsSchema.shape.stator_height_mm,
  ),
  kv: optionalNumericText(MotorSpecificationsSchema.shape.kv),
  mount_pattern_mm: optionalSpecificationText(
    MotorSpecificationsSchema.shape.mount_pattern_mm,
  ),
  propeller_mount_type: optionalSpecificationText(
    MotorSpecificationsSchema.shape.propeller_mount_type,
  ),
  shaft_diameter_mm: optionalNumericText(
    MotorSpecificationsSchema.shape.shaft_diameter_mm,
  ),
  motor_weight_grams: optionalNumericText(
    MotorSpecificationsSchema.shape.motor_weight_grams,
  ),
  min_battery_cells: optionalNumericText(
    MotorSpecificationsSchema.shape.min_battery_cells,
  ),
  max_battery_cells: optionalNumericText(
    MotorSpecificationsSchema.shape.max_battery_cells,
  ),
  note: nullableText,
  qualityWarningAcknowledgement: z.array(MotorAcknowledgementSchema),
};

const propellerShape = {
  ...commonShape,
  diameter_inches: optionalNumericText(
    PropellerSpecificationsSchema.shape.diameter_inches,
  ),
  pitch_inches: optionalNumericText(
    PropellerSpecificationsSchema.shape.pitch_inches,
  ),
  blade_count: optionalNumericText(
    PropellerSpecificationsSchema.shape.blade_count,
  ),
  shaft_hole_mm: optionalNumericText(
    PropellerSpecificationsSchema.shape.shaft_hole_mm,
  ),
  hub_thickness_mm: optionalNumericText(
    PropellerSpecificationsSchema.shape.hub_thickness_mm,
  ),
  propeller_weight_grams: optionalNumericText(
    PropellerSpecificationsSchema.shape.propeller_weight_grams,
  ),
  material: optionalSpecificationText(
    PropellerSpecificationsSchema.shape.material,
  ),
  mount_type: optionalSpecificationText(
    PropellerSpecificationsSchema.shape.mount_type,
  ),
  qualityWarningAcknowledgement: z.array(
    z.enum(PROPELLER_PUBLICATION_QUALITY_ISSUE_CODES),
  ),
};

export const FramePublicationFormSchema = z.object(frameShape).strict();
export const FramePublicationFormPublishSchema =
  FramePublicationFormSchema.required({
    brand: true,
    model: true,
    slug: true,
    wheelbase_mm: true,
    max_prop_size_inches: true,
    motor_mount_patterns_mm: true,
    stack_mount_patterns_mm: true,
    camera_widths_mm: true,
    frame_weight_grams: true,
    frame_format: true,
  });

export const MotorPublicationFormSchema = z.object(motorShape).strict();
export const MotorPublicationFormPublishSchema =
  MotorPublicationFormSchema.required({
    brand: true,
    model: true,
    slug: true,
    stator_width_mm: true,
    stator_height_mm: true,
    kv: true,
    mount_pattern_mm: true,
    propeller_mount_type: true,
    shaft_diameter_mm: true,
    motor_weight_grams: true,
    min_battery_cells: true,
    max_battery_cells: true,
  }).refine(
    (value) => value.max_battery_cells >= value.min_battery_cells,
    {
      path: ["max_battery_cells"],
      message: "Plage de cellules moteur invalide.",
    },
  );

export const PropellerPublicationFormSchema = z
  .object(propellerShape)
  .strict();
export const PropellerPublicationFormPublishSchema =
  PropellerPublicationFormSchema.required({
    brand: true,
    model: true,
    slug: true,
    diameter_inches: true,
    pitch_inches: true,
    blade_count: true,
    shaft_hole_mm: true,
    hub_thickness_mm: true,
    propeller_weight_grams: true,
    material: true,
    mount_type: true,
  });

export const BatteryPublicationFormSchema = z.object(batteryShape).strict();
export const BatteryPublicationFormPublishSchema =
  BatteryPublicationFormSchema.required({
    brand: true,
    model: true,
    slug: true,
    chemistry: true,
    cell_count: true,
    capacity_mah: true,
    continuous_discharge_c: true,
    burst_discharge_c: true,
    connector_type: true,
    battery_weight_grams: true,
  });

export const EscPublicationFormSchema = z.object(escShape).strict();
export const EscPublicationFormPublishSchema = EscPublicationFormSchema.required({
  brand: true,
  model: true,
  slug: true,
  esc_type: true,
  motor_output_count: true,
  continuous_current_amps: true,
  burst_current_amps: true,
  min_battery_cells: true,
  max_battery_cells: true,
  mount_pattern_mm: true,
  firmware: true,
  power_connector_type: true,
  esc_weight_grams: true,
})
  .refine(
    (value) => value.burst_current_amps >= value.continuous_current_amps,
    { path: ["burst_current_amps"], message: "Courant de pointe ESC invalide." },
  )
  .refine(
    (value) => value.max_battery_cells >= value.min_battery_cells,
    { path: ["max_battery_cells"], message: "Plage de cellules ESC invalide." },
  );

export const FlightControllerPublicationFormSchema = z
  .object(flightControllerShape)
  .strict();
export const FlightControllerPublicationFormPublishSchema =
  FlightControllerPublicationFormSchema.required({
    brand: true,
    model: true,
    slug: true,
    controller_type: true,
    mcu: true,
    gyro: true,
    uart_count: true,
    motor_output_count: true,
    min_battery_cells: true,
    max_battery_cells: true,
    mount_pattern_mm: true,
    firmware: true,
    has_osd: true,
    blackbox_storage_mb: true,
    has_barometer: true,
    fc_weight_grams: true,
  }).refine(
    (value) => value.max_battery_cells >= value.min_battery_cells,
    {
      path: ["max_battery_cells"],
      message: "Plage de cellules Flight Controller invalide.",
    },
  );

export type ParsedBatteryPublicationFormFields = z.infer<
  typeof BatteryPublicationFormSchema
>;
export type ParsedEscPublicationFormFields = z.infer<
  typeof EscPublicationFormSchema
>;
export type ParsedFlightControllerPublicationFormFields = z.infer<
  typeof FlightControllerPublicationFormSchema
>;
export type ParsedFramePublicationFormFields = z.infer<
  typeof FramePublicationFormSchema
>;
export type ParsedMotorPublicationFormFields = z.infer<
  typeof MotorPublicationFormSchema
>;
export type ParsedPropellerPublicationFormFields = z.infer<
  typeof PropellerPublicationFormSchema
>;
