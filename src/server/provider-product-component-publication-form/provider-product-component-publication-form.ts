import type { FrameSpecifications } from "../../features/catalog/frame-specifications";
import type { z } from "zod";
import {
  requireAvailableComponentPublicationCategoryDefinition,
  type AvailableComponentPublicationCategory,
} from "../component-publication-registry";
import {
  ProviderProductComponentPublicationFormError,
  type ProviderProductComponentPublicationFormErrorCode,
  type ProviderProductComponentPublicationFormIssue,
} from "./provider-product-component-publication-form-errors";
import {
  buildGenericPublicationFormSchemas,
  buildGenericPublicationOverrides,
  parseGenericPublicationFormFields,
} from "../generic-component-publication/generic-component-publication-form";
import { VIDEO_TRANSMITTER_PUBLICATION_CONFIG } from "../generic-component-publication-configs/video-transmitter-config";
import { VIDEO_ANTENNA_PUBLICATION_CONFIG } from "../generic-component-publication-configs/video-antenna-config";
import { DIGITAL_VTX_SYSTEM_PUBLICATION_CONFIG } from "../generic-component-publication-configs/digital-vtx-system-config";
import { RADIO_RECEIVER_PUBLICATION_CONFIG } from "../generic-component-publication-configs/radio-receiver-config";
import { GPS_MODULE_PUBLICATION_CONFIG } from "../generic-component-publication-configs/gps-module-config";
import { BUZZER_PUBLICATION_CONFIG } from "../generic-component-publication-configs/buzzer-config";
import {
  BatteryPublicationFormPublishSchema,
  BatteryPublicationFormSchema,
  EscPublicationFormPublishSchema,
  EscPublicationFormSchema,
  FlightControllerPublicationFormPublishSchema,
  FlightControllerPublicationFormSchema,
  FpvCameraPublicationFormPublishSchema,
  FpvCameraPublicationFormSchema,
  FramePublicationFormPublishSchema,
  FramePublicationFormSchema,
  MotorPublicationFormPublishSchema,
  MotorPublicationFormSchema,
  PropellerPublicationFormPublishSchema,
  PropellerPublicationFormSchema,
  ProviderProductComponentPublicationFormIntentSchema,
  type ParsedBatteryPublicationFormFields,
  type ParsedEscPublicationFormFields,
  type ParsedFlightControllerPublicationFormFields,
  type ParsedFpvCameraPublicationFormFields,
  type ParsedFramePublicationFormFields,
  type ParsedMotorPublicationFormFields,
  type ParsedPropellerPublicationFormFields,
} from "./provider-product-component-publication-form-schemas";
import type {
  ParsedProviderProductComponentPublicationForm,
  ParsedProviderProductComponentPublicationFormFor,
  ProviderProductComponentPublicationFormIntent,
} from "./provider-product-component-publication-form-types";

type ParseProviderProductComponentPublicationFormInput<
  K extends AvailableComponentPublicationCategory,
> = Readonly<{
  category: K;
  providerProductId: string;
  formData: FormData;
}>;

function safeIssues(
  issues: readonly z.core.$ZodIssue[],
): readonly ProviderProductComponentPublicationFormIssue[] {
  return issues.map((issue) => ({
    field: issue.path.length > 0 ? issue.path.join(".") : "form",
    code: issue.code,
    message: "Valeur de formulaire invalide.",
  }));
}

function formErrorFromZod(error: z.ZodError) {
  const issues = safeIssues(error.issues);
  const code: ProviderProductComponentPublicationFormErrorCode =
    error.issues.some(
      (issue) => issue.path[0] === "qualityWarningAcknowledgement",
    )
      ? "invalid-acknowledgement"
      : "invalid-form-data";

  return new ProviderProductComponentPublicationFormError(
    code,
    code === "invalid-acknowledgement"
      ? "Confirmation qualité invalide."
      : "Les valeurs du formulaire de publication sont invalides.",
    issues,
  );
}

function parseFields<TOutput>(
  schema: z.ZodType<TOutput>,
  value: unknown,
): TOutput {
  const parsed = schema.safeParse(value);

  if (!parsed.success) {
    throw formErrorFromZod(parsed.error);
  }

  return parsed.data;
}

function resolveCategory(value: unknown) {
  try {
    return requireAvailableComponentPublicationCategoryDefinition(value);
  } catch {
    throw new ProviderProductComponentPublicationFormError(
      "invalid-category",
      "Catégorie de publication invalide ou indisponible.",
    );
  }
}

function normalizeProviderProductId(value: unknown) {
  if (typeof value !== "string" || !value.trim()) {
    throw new ProviderProductComponentPublicationFormError(
      "invalid-provider-product-id",
      "Identifiant du produit fournisseur invalide.",
    );
  }

  return value.trim();
}

function parseIntent(
  formData: FormData,
): ProviderProductComponentPublicationFormIntent {
  const parsed = ProviderProductComponentPublicationFormIntentSchema.safeParse(
    formData.get("intent"),
  );

  if (!parsed.success) {
    throw new ProviderProductComponentPublicationFormError(
      "invalid-intent",
      "Intention de publication invalide.",
      [
        {
          field: "intent",
          code: "invalid-value",
          message: "Intention de publication invalide.",
        },
      ],
    );
  }

  return parsed.data;
}

function repeatedValues(formData: FormData, name: string) {
  const values = formData.getAll(name);
  return values.length > 0 ? values : undefined;
}

function commonRawFields(formData: FormData) {
  return {
    brand: formData.get("brand"),
    model: formData.get("model"),
    slug: formData.get("slug"),
    description: formData.get("description"),
    imageUrl: formData.get("imageUrl"),
  };
}

const BATTERY_FORM_FIELDS = new Set([
  "intent",
  "confirmPublication",
  "brand",
  "model",
  "slug",
  "description",
  "imageUrl",
  "chemistry",
  "cell_count",
  "capacity_mah",
  "continuous_discharge_c",
  "burst_discharge_c",
  "connector_type",
  "battery_weight_grams",
  "qualityWarningAcknowledgement",
]);

const FPV_CAMERA_FORM_FIELDS = new Set([
  "intent",
  "confirmPublication",
  "brand",
  "model",
  "slug",
  "description",
  "imageUrl",
  "camera_type",
  "video_system",
  "sensor_type",
  "aspect_ratio",
  "video_resolution",
  "frame_rate_fps",
  "field_of_view_degrees",
  "min_input_voltage_volts",
  "max_input_voltage_volts",
  "camera_format",
  "camera_width_mm",
  "low_light_supported",
  "camera_weight_grams",
  "video_ecosystem",
  "qualityWarningAcknowledgement",
]);

const ESC_FORM_FIELDS = new Set([
  "intent",
  "confirmPublication",
  "brand",
  "model",
  "slug",
  "description",
  "imageUrl",
  "esc_type",
  "motor_output_count",
  "continuous_current_amps",
  "burst_current_amps",
  "min_battery_cells",
  "max_battery_cells",
  "mount_pattern_mm",
  "firmware",
  "power_connector_type",
  "esc_weight_grams",
  "qualityWarningAcknowledgement",
]);

const FLIGHT_CONTROLLER_FORM_FIELDS = new Set([
  "intent",
  "confirmPublication",
  "brand",
  "model",
  "slug",
  "description",
  "imageUrl",
  "controller_type",
  "mcu",
  "gyro",
  "uart_count",
  "motor_output_count",
  "min_battery_cells",
  "max_battery_cells",
  "mount_pattern_mm",
  "firmware",
  "has_osd",
  "blackbox_storage_mb",
  "has_barometer",
  "fc_weight_grams",
  "battery_connector",
  "qualityWarningAcknowledgement",
]);

function assertBatteryFormFields(formData: FormData) {
  const unsupportedField = [...formData.keys()].find(
    (field) => !BATTERY_FORM_FIELDS.has(field),
  );

  if (unsupportedField) {
    throw new ProviderProductComponentPublicationFormError(
      "invalid-form-data",
      "Les valeurs du formulaire de publication sont invalides.",
      [
        {
          field: unsupportedField,
          code: "unsupported-field",
          message: "Valeur de formulaire invalide.",
        },
      ],
    );
  }
}

function assertFpvCameraFormFields(formData: FormData) {
  const unsupportedField = [...formData.keys()].find(
    (field) => !FPV_CAMERA_FORM_FIELDS.has(field),
  );

  if (unsupportedField) {
    throw new ProviderProductComponentPublicationFormError(
      "invalid-form-data",
      "Les valeurs du formulaire de publication sont invalides.",
      [
        {
          field: unsupportedField,
          code: "unsupported-field",
          message: "Valeur de formulaire invalide.",
        },
      ],
    );
  }
}

function assertEscFormFields(formData: FormData) {
  const unsupportedField = [...formData.keys()].find(
    (field) => !ESC_FORM_FIELDS.has(field),
  );
  if (unsupportedField) {
    throw new ProviderProductComponentPublicationFormError(
      "invalid-form-data",
      "Les valeurs du formulaire de publication sont invalides.",
      [{
        field: unsupportedField,
        code: "unsupported-field",
        message: "Valeur de formulaire invalide.",
      }],
    );
  }
}

function assertFlightControllerFormFields(formData: FormData) {
  const unsupportedField = [...formData.keys()].find(
    (field) => !FLIGHT_CONTROLLER_FORM_FIELDS.has(field),
  );
  if (unsupportedField) {
    throw new ProviderProductComponentPublicationFormError(
      "invalid-form-data",
      "Les valeurs du formulaire de publication sont invalides.",
      [{
        field: unsupportedField,
        code: "unsupported-field",
        message: "Valeur de formulaire invalide.",
      }],
    );
  }
  const duplicatedField = [...FLIGHT_CONTROLLER_FORM_FIELDS].find(
    (field) =>
      field !== "qualityWarningAcknowledgement" &&
      formData.getAll(field).length > 1,
  );
  if (duplicatedField) {
    throw new ProviderProductComponentPublicationFormError(
      "invalid-form-data",
      "Les valeurs du formulaire de publication sont invalides.",
      [{
        field: duplicatedField,
        code: "duplicate-field",
        message: "Valeur de formulaire invalide.",
      }],
    );
  }
}

function batteryRawFields(formData: FormData) {
  assertBatteryFormFields(formData);

  return {
    ...commonRawFields(formData),
    chemistry: formData.get("chemistry"),
    cell_count: formData.get("cell_count"),
    capacity_mah: formData.get("capacity_mah"),
    continuous_discharge_c: formData.get("continuous_discharge_c"),
    burst_discharge_c: formData.get("burst_discharge_c"),
    connector_type: formData.get("connector_type"),
    battery_weight_grams: formData.get("battery_weight_grams"),
    qualityWarningAcknowledgement: formData.getAll(
      "qualityWarningAcknowledgement",
    ),
  };
}

function fpvCameraRawFields(formData: FormData) {
  assertFpvCameraFormFields(formData);

  return {
    ...commonRawFields(formData),
    camera_type: formData.get("camera_type"),
    video_system: formData.get("video_system"),
    sensor_type: formData.get("sensor_type"),
    aspect_ratio: formData.get("aspect_ratio"),
    video_resolution: formData.get("video_resolution"),
    frame_rate_fps: formData.get("frame_rate_fps"),
    field_of_view_degrees: formData.get("field_of_view_degrees"),
    min_input_voltage_volts: formData.get("min_input_voltage_volts"),
    max_input_voltage_volts: formData.get("max_input_voltage_volts"),
    camera_format: formData.get("camera_format"),
    camera_width_mm: formData.get("camera_width_mm"),
    low_light_supported: formData.get("low_light_supported"),
    camera_weight_grams: formData.get("camera_weight_grams"),
    video_ecosystem: formData.get("video_ecosystem"),
    qualityWarningAcknowledgement: formData.getAll(
      "qualityWarningAcknowledgement",
    ),
  };
}

function escRawFields(formData: FormData) {
  assertEscFormFields(formData);
  return {
    ...commonRawFields(formData),
    esc_type: formData.get("esc_type"),
    motor_output_count: formData.get("motor_output_count"),
    continuous_current_amps: formData.get("continuous_current_amps"),
    burst_current_amps: formData.get("burst_current_amps"),
    min_battery_cells: formData.get("min_battery_cells"),
    max_battery_cells: formData.get("max_battery_cells"),
    mount_pattern_mm: formData.get("mount_pattern_mm"),
    firmware: formData.get("firmware"),
    power_connector_type: formData.get("power_connector_type"),
    esc_weight_grams: formData.get("esc_weight_grams"),
    qualityWarningAcknowledgement: formData.getAll(
      "qualityWarningAcknowledgement",
    ),
  };
}

function flightControllerRawFields(formData: FormData) {
  assertFlightControllerFormFields(formData);
  return {
    ...commonRawFields(formData),
    controller_type: formData.get("controller_type"),
    mcu: formData.get("mcu"),
    gyro: formData.get("gyro"),
    uart_count: formData.get("uart_count"),
    motor_output_count: formData.get("motor_output_count"),
    min_battery_cells: formData.get("min_battery_cells"),
    max_battery_cells: formData.get("max_battery_cells"),
    mount_pattern_mm: formData.get("mount_pattern_mm"),
    firmware: formData.get("firmware"),
    has_osd: formData.get("has_osd"),
    blackbox_storage_mb: formData.get("blackbox_storage_mb"),
    has_barometer: formData.get("has_barometer"),
    battery_connector: formData.get("battery_connector"),
    fc_weight_grams: formData.get("fc_weight_grams"),
    qualityWarningAcknowledgement: formData.getAll(
      "qualityWarningAcknowledgement",
    ),
  };
}

function frameRawFields(formData: FormData) {
  return {
    ...commonRawFields(formData),
    wheelbase_mm: formData.get("wheelbase_mm"),
    max_prop_size_inches: formData.get("max_prop_size_inches"),
    motor_mount_patterns_mm: repeatedValues(
      formData,
      "motor_mount_patterns_mm",
    ),
    stack_mount_patterns_mm: repeatedValues(
      formData,
      "stack_mount_patterns_mm",
    ),
    camera_widths_mm: repeatedValues(formData, "camera_widths_mm"),
    frame_weight_grams: formData.get("frame_weight_grams"),
    frame_format: formData.get("frame_format"),
    duct_diameter_mm: formData.get("duct_diameter_mm"),
    frame_class: formData.get("frame_class"),
    qualityWarningAcknowledgement: formData.getAll(
      "qualityWarningAcknowledgement",
    ),
  };
}

function motorRawFields(formData: FormData) {
  return {
    ...commonRawFields(formData),
    confirmIdentity: formData.get("confirmIdentity"),
    confirmSpecifications: formData.get("confirmSpecifications"),
    structuredSourceRevision: formData.get("structuredSourceRevision"),
    variantResolutionKey: formData.get("variantResolutionKey"),
    stator_width_mm: formData.get("stator_width_mm"),
    stator_height_mm: formData.get("stator_height_mm"),
    kv: formData.get("kv"),
    mount_pattern_mm: formData.get("mount_pattern_mm"),
    propeller_mount_type: formData.get("propeller_mount_type"),
    shaft_diameter_mm: formData.get("shaft_diameter_mm"),
    motor_weight_grams: formData.get("motor_weight_grams"),
    min_battery_cells: formData.get("min_battery_cells"),
    max_battery_cells: formData.get("max_battery_cells"),
    note: formData.get("note"),
    qualityWarningAcknowledgement: formData.getAll(
      "qualityWarningAcknowledgement",
    ),
  };
}

function propellerRawFields(formData: FormData) {
  return {
    ...commonRawFields(formData),
    diameter_inches: formData.get("diameter_inches"),
    pitch_inches: formData.get("pitch_inches"),
    blade_count: formData.get("blade_count"),
    shaft_hole_mm: formData.get("shaft_hole_mm"),
    hub_thickness_mm: formData.get("hub_thickness_mm"),
    propeller_weight_grams: formData.get("propeller_weight_grams"),
    material: formData.get("material"),
    mount_type: formData.get("mount_type"),
    qualityWarningAcknowledgement: formData.getAll(
      "qualityWarningAcknowledgement",
    ),
  };
}

function batteryOverrides(fields: ParsedBatteryPublicationFormFields) {
  const specifications: NonNullable<
    ParsedProviderProductComponentPublicationFormFor<"battery">[
      "executionArguments"
    ]["input"]["overrides"]["specifications"]
  > = {};
  const overrides: ParsedProviderProductComponentPublicationFormFor<"battery">[
    "executionArguments"
  ]["input"]["overrides"] = {
    description: fields.description,
    imageUrl: fields.imageUrl,
  };

  if (fields.brand !== undefined) overrides.brand = fields.brand;
  if (fields.model !== undefined) overrides.model = fields.model;
  if (fields.slug !== undefined) overrides.slug = fields.slug;
  if (fields.chemistry !== undefined) {
    specifications.chemistry = fields.chemistry;
  }
  if (fields.cell_count !== undefined) {
    specifications.cell_count = fields.cell_count;
  }
  if (fields.capacity_mah !== undefined) {
    specifications.capacity_mah = fields.capacity_mah;
  }
  if (fields.continuous_discharge_c !== undefined) {
    specifications.continuous_discharge_c =
      fields.continuous_discharge_c;
  }
  if (fields.burst_discharge_c !== undefined) {
    specifications.burst_discharge_c = fields.burst_discharge_c;
  }
  if (fields.connector_type !== undefined) {
    specifications.connector_type = fields.connector_type;
  }
  if (fields.battery_weight_grams !== undefined) {
    specifications.battery_weight_grams = fields.battery_weight_grams;
  }
  if (Object.keys(specifications).length > 0) {
    overrides.specifications = specifications;
  }

  return overrides;
}

function fpvCameraOverrides(fields: ParsedFpvCameraPublicationFormFields) {
  const specifications: NonNullable<
    ParsedProviderProductComponentPublicationFormFor<"fpv-camera">[
      "executionArguments"
    ]["input"]["overrides"]["specifications"]
  > = {};
  const overrides: ParsedProviderProductComponentPublicationFormFor<"fpv-camera">[
    "executionArguments"
  ]["input"]["overrides"] = {
    description: fields.description,
    imageUrl: fields.imageUrl,
  };

  if (fields.brand !== undefined) overrides.brand = fields.brand;
  if (fields.model !== undefined) overrides.model = fields.model;
  if (fields.slug !== undefined) overrides.slug = fields.slug;
  if (fields.camera_type !== undefined) {
    specifications.camera_type = fields.camera_type;
  }
  if (fields.video_system !== undefined) {
    specifications.video_system = fields.video_system;
  }
  if (fields.sensor_type !== undefined) {
    specifications.sensor_type = fields.sensor_type;
  }
  if (fields.aspect_ratio !== undefined) {
    specifications.aspect_ratio = fields.aspect_ratio;
  }
  if (fields.video_resolution !== undefined) {
    specifications.video_resolution = fields.video_resolution;
  }
  if (fields.frame_rate_fps !== undefined) {
    specifications.frame_rate_fps = fields.frame_rate_fps;
  }
  if (fields.field_of_view_degrees !== undefined) {
    specifications.field_of_view_degrees = fields.field_of_view_degrees;
  }
  if (fields.min_input_voltage_volts !== undefined) {
    specifications.min_input_voltage_volts = fields.min_input_voltage_volts;
  }
  if (fields.max_input_voltage_volts !== undefined) {
    specifications.max_input_voltage_volts = fields.max_input_voltage_volts;
  }
  if (fields.camera_format !== undefined) {
    specifications.camera_format = fields.camera_format;
  }
  if (fields.camera_width_mm !== undefined) {
    specifications.camera_width_mm = fields.camera_width_mm;
  }
  if (fields.low_light_supported !== undefined) {
    specifications.low_light_supported = fields.low_light_supported;
  }
  if (fields.camera_weight_grams !== undefined) {
    specifications.camera_weight_grams = fields.camera_weight_grams;
  }
  if (fields.video_ecosystem !== undefined) {
    specifications.video_ecosystem = fields.video_ecosystem;
  }
  if (Object.keys(specifications).length > 0) {
    overrides.specifications = specifications;
  }

  return overrides;
}

function escOverrides(fields: ParsedEscPublicationFormFields) {
  const specifications: NonNullable<
    ParsedProviderProductComponentPublicationFormFor<"esc">[
      "executionArguments"
    ]["input"]["overrides"]["specifications"]
  > = {};
  const overrides: ParsedProviderProductComponentPublicationFormFor<"esc">[
    "executionArguments"
  ]["input"]["overrides"] = {
    description: fields.description,
    imageUrl: fields.imageUrl,
  };

  if (fields.brand !== undefined) overrides.brand = fields.brand;
  if (fields.model !== undefined) overrides.model = fields.model;
  if (fields.slug !== undefined) overrides.slug = fields.slug;
  if (fields.esc_type !== undefined) specifications.esc_type = fields.esc_type;
  if (fields.motor_output_count !== undefined) {
    specifications.motor_output_count = fields.motor_output_count;
  }
  if (fields.continuous_current_amps !== undefined) {
    specifications.continuous_current_amps = fields.continuous_current_amps;
  }
  if (fields.burst_current_amps !== undefined) {
    specifications.burst_current_amps = fields.burst_current_amps;
  }
  if (fields.min_battery_cells !== undefined) {
    specifications.min_battery_cells = fields.min_battery_cells;
  }
  if (fields.max_battery_cells !== undefined) {
    specifications.max_battery_cells = fields.max_battery_cells;
  }
  if (fields.mount_pattern_mm !== undefined) {
    specifications.mount_pattern_mm = fields.mount_pattern_mm;
  }
  if (fields.firmware !== undefined) specifications.firmware = fields.firmware;
  if (fields.power_connector_type !== undefined) {
    specifications.power_connector_type = fields.power_connector_type;
  }
  if (fields.esc_weight_grams !== undefined) {
    specifications.esc_weight_grams = fields.esc_weight_grams;
  }
  if (Object.keys(specifications).length) overrides.specifications = specifications;
  return overrides;
}

function flightControllerOverrides(
  fields: ParsedFlightControllerPublicationFormFields,
) {
  const specifications: NonNullable<
    ParsedProviderProductComponentPublicationFormFor<"flight-controller">[
      "executionArguments"
    ]["input"]["overrides"]["specifications"]
  > = {};
  const overrides: ParsedProviderProductComponentPublicationFormFor<
    "flight-controller"
  >["executionArguments"]["input"]["overrides"] = {
    description: fields.description,
    imageUrl: fields.imageUrl,
  };

  if (fields.brand !== undefined) overrides.brand = fields.brand;
  if (fields.model !== undefined) overrides.model = fields.model;
  if (fields.slug !== undefined) overrides.slug = fields.slug;
  if (fields.controller_type !== undefined) {
    specifications.controller_type = fields.controller_type;
  }
  if (fields.mcu !== undefined) specifications.mcu = fields.mcu;
  if (fields.gyro !== undefined) specifications.gyro = fields.gyro;
  if (fields.uart_count !== undefined) {
    specifications.uart_count = fields.uart_count;
  }
  if (fields.motor_output_count !== undefined) {
    specifications.motor_output_count = fields.motor_output_count;
  }
  if (fields.min_battery_cells !== undefined) {
    specifications.min_battery_cells = fields.min_battery_cells;
  }
  if (fields.max_battery_cells !== undefined) {
    specifications.max_battery_cells = fields.max_battery_cells;
  }
  if (fields.mount_pattern_mm !== undefined) {
    specifications.mount_pattern_mm = fields.mount_pattern_mm;
  }
  if (fields.firmware !== undefined) {
    specifications.firmware = fields.firmware;
  }
  if (fields.has_osd !== undefined) specifications.has_osd = fields.has_osd;
  if (fields.blackbox_storage_mb !== undefined) {
    specifications.blackbox_storage_mb = fields.blackbox_storage_mb;
  }
  if (fields.has_barometer !== undefined) {
    specifications.has_barometer = fields.has_barometer;
  }
  if (fields.battery_connector !== undefined) {
    specifications.battery_connector = fields.battery_connector;
  }
  if (fields.fc_weight_grams !== undefined) {
    specifications.fc_weight_grams = fields.fc_weight_grams;
  }
  if (Object.keys(specifications).length) {
    overrides.specifications = specifications;
  }
  return overrides;
}

function frameOverrides(fields: ParsedFramePublicationFormFields) {
  const specifications: NonNullable<
    ParsedProviderProductComponentPublicationFormFor<"frame">[
      "executionArguments"
    ]["input"]["overrides"]["specifications"]
  > = {};
  const overrides: ParsedProviderProductComponentPublicationFormFor<"frame">[
    "executionArguments"
  ]["input"]["overrides"] = {
    description: fields.description,
    imageUrl: fields.imageUrl,
  };

  if (fields.brand !== undefined) overrides.brand = fields.brand;
  if (fields.model !== undefined) overrides.model = fields.model;
  if (fields.slug !== undefined) overrides.slug = fields.slug;
  if (fields.wheelbase_mm !== undefined) {
    specifications.wheelbase_mm = fields.wheelbase_mm;
  }
  if (fields.max_prop_size_inches !== undefined) {
    specifications.max_prop_size_inches = fields.max_prop_size_inches;
  }
  if (fields.motor_mount_patterns_mm !== undefined) {
    specifications.motor_mount_patterns_mm = fields.motor_mount_patterns_mm;
  }
  if (fields.stack_mount_patterns_mm !== undefined) {
    specifications.stack_mount_patterns_mm = fields.stack_mount_patterns_mm;
  }
  if (fields.camera_widths_mm !== undefined) {
    specifications.camera_widths_mm = fields.camera_widths_mm;
  }
  if (fields.frame_weight_grams !== undefined) {
    specifications.frame_weight_grams = fields.frame_weight_grams;
  }
  if (fields.frame_format !== undefined) {
    specifications.frame_format = fields.frame_format;
  }
  if (fields.duct_diameter_mm !== undefined) {
    specifications.duct_diameter_mm = fields.duct_diameter_mm;
  }
  if (fields.frame_class !== undefined) {
    // Already piped through the catalog enum by the form schema; the text
    // helper only widens its type to string.
    specifications.frame_class = fields.frame_class as FrameSpecifications["frame_class"];
  }
  if (Object.keys(specifications).length > 0) {
    overrides.specifications = specifications;
  }

  return overrides;
}

function motorOverrides(fields: ParsedMotorPublicationFormFields) {
  const specifications: NonNullable<
    ParsedProviderProductComponentPublicationFormFor<"motor">[
      "executionArguments"
    ]["input"]["overrides"]["specifications"]
  > = {};
  const overrides: ParsedProviderProductComponentPublicationFormFor<"motor">[
    "executionArguments"
  ]["input"]["overrides"] = {
    description: fields.description,
    imageUrl: fields.imageUrl,
  };

  if (fields.brand !== undefined) overrides.brand = fields.brand;
  if (fields.model !== undefined) overrides.model = fields.model;
  if (fields.slug !== undefined) overrides.slug = fields.slug;
  if (fields.stator_width_mm !== undefined) {
    specifications.stator_width_mm = fields.stator_width_mm;
  }
  if (fields.stator_height_mm !== undefined) {
    specifications.stator_height_mm = fields.stator_height_mm;
  }
  if (fields.kv !== undefined) specifications.kv = fields.kv;
  if (fields.mount_pattern_mm !== undefined) {
    specifications.mount_pattern_mm = fields.mount_pattern_mm;
  }
  if (fields.propeller_mount_type !== undefined) {
    specifications.propeller_mount_type = fields.propeller_mount_type;
  }
  if (fields.shaft_diameter_mm !== undefined) {
    specifications.shaft_diameter_mm = fields.shaft_diameter_mm;
  }
  if (fields.motor_weight_grams !== undefined) {
    specifications.motor_weight_grams = fields.motor_weight_grams;
  }
  if (fields.min_battery_cells !== undefined) {
    specifications.min_battery_cells = fields.min_battery_cells;
  }
  if (fields.max_battery_cells !== undefined) {
    specifications.max_battery_cells = fields.max_battery_cells;
  }
  if (Object.keys(specifications).length > 0) {
    overrides.specifications = specifications;
  }

  return overrides;
}

function propellerOverrides(fields: ParsedPropellerPublicationFormFields) {
  const specifications: NonNullable<
    ParsedProviderProductComponentPublicationFormFor<"propeller">[
      "executionArguments"
    ]["input"]["overrides"]["specifications"]
  > = {};
  const overrides: ParsedProviderProductComponentPublicationFormFor<"propeller">[
    "executionArguments"
  ]["input"]["overrides"] = {
    description: fields.description,
    imageUrl: fields.imageUrl,
  };

  if (fields.brand !== undefined) overrides.brand = fields.brand;
  if (fields.model !== undefined) overrides.model = fields.model;
  if (fields.slug !== undefined) overrides.slug = fields.slug;
  if (fields.diameter_inches !== undefined) {
    specifications.diameter_inches = fields.diameter_inches;
  }
  if (fields.pitch_inches !== undefined) {
    specifications.pitch_inches = fields.pitch_inches;
  }
  if (fields.blade_count !== undefined) {
    specifications.blade_count = fields.blade_count;
  }
  if (fields.shaft_hole_mm !== undefined) {
    specifications.shaft_hole_mm = fields.shaft_hole_mm;
  }
  if (fields.hub_thickness_mm !== undefined) {
    specifications.hub_thickness_mm = fields.hub_thickness_mm;
  }
  if (fields.propeller_weight_grams !== undefined) {
    specifications.propeller_weight_grams = fields.propeller_weight_grams;
  }
  if (fields.material !== undefined) specifications.material = fields.material;
  if (fields.mount_type !== undefined) {
    specifications.mount_type = fields.mount_type;
  }
  if (Object.keys(specifications).length > 0) {
    overrides.specifications = specifications;
  }

  return overrides;
}

function parseBatteryForm({
  providerProductId,
  formData,
  intent,
  confirmed,
}: {
  providerProductId: string;
  formData: FormData;
  intent: ProviderProductComponentPublicationFormIntent;
  confirmed: boolean;
}): ParsedProviderProductComponentPublicationFormFor<"battery"> {
  const fields = parseFields(
    intent === "publish"
      ? BatteryPublicationFormPublishSchema
      : BatteryPublicationFormSchema,
    batteryRawFields(formData),
  );

  return {
    category: "battery",
    intent,
    confirmed,
    executionArguments: {
      input: {
        providerProductId,
        overrides: batteryOverrides(fields),
        acknowledgedQualityWarnings:
          fields.qualityWarningAcknowledgement,
      },
    },
  };
}

function parseFpvCameraForm({
  providerProductId,
  formData,
  intent,
  confirmed,
}: {
  providerProductId: string;
  formData: FormData;
  intent: ProviderProductComponentPublicationFormIntent;
  confirmed: boolean;
}): ParsedProviderProductComponentPublicationFormFor<"fpv-camera"> {
  const fields = parseFields(
    intent === "publish"
      ? FpvCameraPublicationFormPublishSchema
      : FpvCameraPublicationFormSchema,
    fpvCameraRawFields(formData),
  );

  return {
    category: "fpv-camera",
    intent,
    confirmed,
    executionArguments: {
      input: {
        providerProductId,
        overrides: fpvCameraOverrides(fields),
        acknowledgedQualityWarnings:
          fields.qualityWarningAcknowledgement,
      },
    },
  };
}

const videoTransmitterFormSchemas = buildGenericPublicationFormSchemas(
  VIDEO_TRANSMITTER_PUBLICATION_CONFIG,
);

function parseVideoTransmitterForm({
  providerProductId,
  formData,
  intent,
  confirmed,
}: {
  providerProductId: string;
  formData: FormData;
  intent: ProviderProductComponentPublicationFormIntent;
  confirmed: boolean;
}): ParsedProviderProductComponentPublicationFormFor<"video-transmitter"> {
  const fields = parseGenericPublicationFormFields(
    VIDEO_TRANSMITTER_PUBLICATION_CONFIG,
    videoTransmitterFormSchemas,
    formData,
    intent,
  );

  return {
    category: "video-transmitter",
    intent,
    confirmed,
    executionArguments: {
      input: {
        providerProductId,
        overrides: buildGenericPublicationOverrides(
          VIDEO_TRANSMITTER_PUBLICATION_CONFIG,
          fields,
        ),
        acknowledgedQualityWarnings: fields.qualityWarningAcknowledgement,
      },
    },
  };
}

const videoAntennaFormSchemas = buildGenericPublicationFormSchemas(
  VIDEO_ANTENNA_PUBLICATION_CONFIG,
);

function parseVideoAntennaForm({
  providerProductId,
  formData,
  intent,
  confirmed,
}: {
  providerProductId: string;
  formData: FormData;
  intent: ProviderProductComponentPublicationFormIntent;
  confirmed: boolean;
}): ParsedProviderProductComponentPublicationFormFor<"video-antenna"> {
  const fields = parseGenericPublicationFormFields(
    VIDEO_ANTENNA_PUBLICATION_CONFIG,
    videoAntennaFormSchemas,
    formData,
    intent,
  );

  return {
    category: "video-antenna",
    intent,
    confirmed,
    executionArguments: {
      input: {
        providerProductId,
        overrides: buildGenericPublicationOverrides(
          VIDEO_ANTENNA_PUBLICATION_CONFIG,
          fields,
        ),
        acknowledgedQualityWarnings: fields.qualityWarningAcknowledgement,
      },
    },
  };
}

const digitalVtxSystemFormSchemas = buildGenericPublicationFormSchemas(
  DIGITAL_VTX_SYSTEM_PUBLICATION_CONFIG,
);

function parseDigitalVtxSystemForm({
  providerProductId,
  formData,
  intent,
  confirmed,
}: {
  providerProductId: string;
  formData: FormData;
  intent: ProviderProductComponentPublicationFormIntent;
  confirmed: boolean;
}): ParsedProviderProductComponentPublicationFormFor<"digital-vtx-system"> {
  const fields = parseGenericPublicationFormFields(
    DIGITAL_VTX_SYSTEM_PUBLICATION_CONFIG,
    digitalVtxSystemFormSchemas,
    formData,
    intent,
  );

  return {
    category: "digital-vtx-system",
    intent,
    confirmed,
    executionArguments: {
      input: {
        providerProductId,
        overrides: buildGenericPublicationOverrides(
          DIGITAL_VTX_SYSTEM_PUBLICATION_CONFIG,
          fields,
        ),
        acknowledgedQualityWarnings: fields.qualityWarningAcknowledgement,
      },
    },
  };
}

const radioReceiverFormSchemas = buildGenericPublicationFormSchemas(
  RADIO_RECEIVER_PUBLICATION_CONFIG,
);

function parseRadioReceiverForm({
  providerProductId,
  formData,
  intent,
  confirmed,
}: {
  providerProductId: string;
  formData: FormData;
  intent: ProviderProductComponentPublicationFormIntent;
  confirmed: boolean;
}): ParsedProviderProductComponentPublicationFormFor<"radio-receiver"> {
  const fields = parseGenericPublicationFormFields(
    RADIO_RECEIVER_PUBLICATION_CONFIG,
    radioReceiverFormSchemas,
    formData,
    intent,
  );

  return {
    category: "radio-receiver",
    intent,
    confirmed,
    executionArguments: {
      input: {
        providerProductId,
        overrides: buildGenericPublicationOverrides(
          RADIO_RECEIVER_PUBLICATION_CONFIG,
          fields,
        ),
        acknowledgedQualityWarnings: fields.qualityWarningAcknowledgement,
      },
    },
  };
}

const gpsModuleFormSchemas = buildGenericPublicationFormSchemas(
  GPS_MODULE_PUBLICATION_CONFIG,
);

function parseGpsModuleForm({
  providerProductId,
  formData,
  intent,
  confirmed,
}: {
  providerProductId: string;
  formData: FormData;
  intent: ProviderProductComponentPublicationFormIntent;
  confirmed: boolean;
}): ParsedProviderProductComponentPublicationFormFor<"gps-module"> {
  const fields = parseGenericPublicationFormFields(
    GPS_MODULE_PUBLICATION_CONFIG,
    gpsModuleFormSchemas,
    formData,
    intent,
  );

  return {
    category: "gps-module",
    intent,
    confirmed,
    executionArguments: {
      input: {
        providerProductId,
        overrides: buildGenericPublicationOverrides(
          GPS_MODULE_PUBLICATION_CONFIG,
          fields,
        ),
        acknowledgedQualityWarnings: fields.qualityWarningAcknowledgement,
      },
    },
  };
}

const buzzerFormSchemas = buildGenericPublicationFormSchemas(
  BUZZER_PUBLICATION_CONFIG,
);

function parseBuzzerForm({
  providerProductId,
  formData,
  intent,
  confirmed,
}: {
  providerProductId: string;
  formData: FormData;
  intent: ProviderProductComponentPublicationFormIntent;
  confirmed: boolean;
}): ParsedProviderProductComponentPublicationFormFor<"buzzer"> {
  const fields = parseGenericPublicationFormFields(
    BUZZER_PUBLICATION_CONFIG,
    buzzerFormSchemas,
    formData,
    intent,
  );

  return {
    category: "buzzer",
    intent,
    confirmed,
    executionArguments: {
      input: {
        providerProductId,
        overrides: buildGenericPublicationOverrides(
          BUZZER_PUBLICATION_CONFIG,
          fields,
        ),
        acknowledgedQualityWarnings: fields.qualityWarningAcknowledgement,
      },
    },
  };
}

function parseEscForm({
  providerProductId,
  formData,
  intent,
  confirmed,
}: {
  providerProductId: string;
  formData: FormData;
  intent: ProviderProductComponentPublicationFormIntent;
  confirmed: boolean;
}): ParsedProviderProductComponentPublicationFormFor<"esc"> {
  const fields = parseFields(
    intent === "publish"
      ? EscPublicationFormPublishSchema
      : EscPublicationFormSchema,
    escRawFields(formData),
  );
  return {
    category: "esc",
    intent,
    confirmed,
    executionArguments: {
      input: {
        providerProductId,
        overrides: escOverrides(fields),
        acknowledgedQualityWarnings: fields.qualityWarningAcknowledgement,
      },
    },
  };
}

function parseFlightControllerForm({
  providerProductId,
  formData,
  intent,
  confirmed,
}: {
  providerProductId: string;
  formData: FormData;
  intent: ProviderProductComponentPublicationFormIntent;
  confirmed: boolean;
}): ParsedProviderProductComponentPublicationFormFor<"flight-controller"> {
  const fields = parseFields(
    intent === "publish"
      ? FlightControllerPublicationFormPublishSchema
      : FlightControllerPublicationFormSchema,
    flightControllerRawFields(formData),
  );
  return {
    category: "flight-controller",
    intent,
    confirmed,
    executionArguments: {
      input: {
        providerProductId,
        overrides: flightControllerOverrides(fields),
        acknowledgedQualityWarnings: fields.qualityWarningAcknowledgement,
      },
    },
  };
}

function parseFrameForm({
  providerProductId,
  formData,
  intent,
  confirmed,
}: {
  providerProductId: string;
  formData: FormData;
  intent: ProviderProductComponentPublicationFormIntent;
  confirmed: boolean;
}): ParsedProviderProductComponentPublicationFormFor<"frame"> {
  const fields = parseFields(
    intent === "publish"
      ? FramePublicationFormPublishSchema
      : FramePublicationFormSchema,
    frameRawFields(formData),
  );

  return {
    category: "frame",
    intent,
    confirmed,
    executionArguments: {
      input: {
        providerProductId,
        overrides: frameOverrides(fields),
        acknowledgedQualityWarnings:
          fields.qualityWarningAcknowledgement,
      },
    },
  };
}

function parseMotorForm({
  providerProductId,
  formData,
  intent,
  confirmed,
}: {
  providerProductId: string;
  formData: FormData;
  intent: ProviderProductComponentPublicationFormIntent;
  confirmed: boolean;
}): ParsedProviderProductComponentPublicationFormFor<"motor"> {
  const fields = parseFields(
    intent === "publish"
      ? MotorPublicationFormPublishSchema
      : MotorPublicationFormSchema,
    motorRawFields(formData),
  );

  return {
    category: "motor",
    intent,
    confirmed,
    executionArguments: {
      input: {
        providerProductId,
        overrides: motorOverrides(fields),
        acknowledgedQualityWarnings:
          fields.qualityWarningAcknowledgement,
        humanConfirmations: {
          identity: fields.confirmIdentity,
          specifications: fields.confirmSpecifications,
          technicalReference: {
            structuredSourceRevision: fields.structuredSourceRevision ?? 0,
            variantResolutionKey: fields.variantResolutionKey ?? "",
          },
        },
        note: fields.note,
      },
    },
  };
}

function parsePropellerForm({
  providerProductId,
  formData,
  intent,
  confirmed,
}: {
  providerProductId: string;
  formData: FormData;
  intent: ProviderProductComponentPublicationFormIntent;
  confirmed: boolean;
}): ParsedProviderProductComponentPublicationFormFor<"propeller"> {
  const fields = parseFields(
    intent === "publish"
      ? PropellerPublicationFormPublishSchema
      : PropellerPublicationFormSchema,
    propellerRawFields(formData),
  );

  return {
    category: "propeller",
    intent,
    confirmed,
    executionArguments: {
      input: {
        providerProductId,
        overrides: propellerOverrides(fields),
        acknowledgedQualityWarningCodes:
          fields.qualityWarningAcknowledgement,
      },
    },
  };
}

export function parseProviderProductComponentPublicationForm<
  const K extends AvailableComponentPublicationCategory,
>(
  input: ParseProviderProductComponentPublicationFormInput<K>,
): ParsedProviderProductComponentPublicationFormFor<K>;
export function parseProviderProductComponentPublicationForm({
  category,
  providerProductId,
  formData,
}: {
  category: unknown;
  providerProductId: unknown;
  formData: FormData;
}): ParsedProviderProductComponentPublicationForm {
  const definition = resolveCategory(category);
  const normalizedProviderProductId =
    normalizeProviderProductId(providerProductId);
  const intent = parseIntent(formData);
  const confirmed = formData.get("confirmPublication") === "on";

  switch (definition.category) {
    case "battery":
      return parseBatteryForm({
        providerProductId: normalizedProviderProductId,
        formData,
        intent,
        confirmed,
      });
    case "video-transmitter":
      return parseVideoTransmitterForm({
        providerProductId: normalizedProviderProductId,
        formData,
        intent,
        confirmed,
      });
    case "video-antenna":
      return parseVideoAntennaForm({
        providerProductId: normalizedProviderProductId,
        formData,
        intent,
        confirmed,
      });
    case "digital-vtx-system":
      return parseDigitalVtxSystemForm({
        providerProductId: normalizedProviderProductId,
        formData,
        intent,
        confirmed,
      });
    case "radio-receiver":
      return parseRadioReceiverForm({
        providerProductId: normalizedProviderProductId,
        formData,
        intent,
        confirmed,
      });
    case "gps-module":
      return parseGpsModuleForm({
        providerProductId: normalizedProviderProductId,
        formData,
        intent,
        confirmed,
      });
    case "buzzer":
      return parseBuzzerForm({
        providerProductId: normalizedProviderProductId,
        formData,
        intent,
        confirmed,
      });
    case "fpv-camera":
      return parseFpvCameraForm({
        providerProductId: normalizedProviderProductId,
        formData,
        intent,
        confirmed,
      });
    case "esc":
      return parseEscForm({
        providerProductId: normalizedProviderProductId,
        formData,
        intent,
        confirmed,
      });
    case "flight-controller":
      return parseFlightControllerForm({
        providerProductId: normalizedProviderProductId,
        formData,
        intent,
        confirmed,
      });
    case "frame":
      return parseFrameForm({
        providerProductId: normalizedProviderProductId,
        formData,
        intent,
        confirmed,
      });
    case "motor":
      return parseMotorForm({
        providerProductId: normalizedProviderProductId,
        formData,
        intent,
        confirmed,
      });
    case "propeller":
      return parsePropellerForm({
        providerProductId: normalizedProviderProductId,
        formData,
        intent,
        confirmed,
      });
  }
}
