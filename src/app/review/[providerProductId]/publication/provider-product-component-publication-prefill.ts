import type {
  ParsedProviderProductComponentPublicationFormFor,
} from "../../../../server/provider-product-component-publication-form";
import type {
  BatteryProviderProductPublicationDraft,
  DraftField,
  EscProviderProductPublicationDraft,
  FlightControllerProviderProductPublicationDraft,
  FpvCameraProviderProductPublicationDraft,
  FrameProviderProductPublicationDraft,
  PropellerProviderProductPublicationDraft,
} from "../../../../server/provider-publication-readiness";
import type {
  MotorProviderProductPublicationDraft,
} from "../../../../server/provider-publication-readiness/motor-publication-draft";

export const PUBLICATION_SLUG_HELP =
  "Le slug est l’identifiant lisible utilisé dans l’adresse publique du composant. Il doit être unique.";

export type FramePublicationPrefillValues = Readonly<{
  scalar: Readonly<{
    brand: string;
    model: string;
    slug: string;
    description: string;
    imageUrl: string;
    wheelbase_mm: string;
    max_prop_size_inches: string;
    frame_weight_grams: string;
    frame_format: string;
    duct_diameter_mm: string;
    frame_class: string;
  }>;
  repeated: Readonly<{
    motor_mount_patterns_mm: readonly string[];
    stack_mount_patterns_mm: readonly string[];
    camera_widths_mm: readonly string[];
  }>;
}>;

export type PropellerPublicationPrefillValues = Readonly<{
  brand: string;
  model: string;
  slug: string;
  description: string;
  imageUrl: string;
  diameter_inches: string;
  pitch_inches: string;
  blade_count: string;
  shaft_hole_mm: string;
  hub_thickness_mm: string;
  propeller_weight_grams: string;
  material: string;
  mount_type: string;
}>;

export type MotorPublicationPrefillValues = Readonly<{
  brand: string;
  model: string;
  slug: string;
  description: string;
  imageUrl: string;
  stator_width_mm: string;
  stator_height_mm: string;
  kv: string;
  mount_pattern_mm: string;
  propeller_mount_type: string;
  shaft_diameter_mm: string;
  motor_weight_grams: string;
  min_battery_cells: string;
  max_battery_cells: string;
}>;

export type BatteryPublicationPrefillValues = Readonly<{
  brand: string;
  model: string;
  slug: string;
  description: string;
  imageUrl: string;
  chemistry: string;
  cell_count: string;
  capacity_mah: string;
  continuous_discharge_c: string;
  burst_discharge_c: string;
  connector_type: string;
  battery_weight_grams: string;
}>;

export type FpvCameraPublicationPrefillValues = Readonly<{
  brand: string;
  model: string;
  slug: string;
  description: string;
  imageUrl: string;
  camera_type: string;
  video_system: string;
  sensor_type: string;
  aspect_ratio: string;
  video_resolution: string;
  frame_rate_fps: string;
  field_of_view_degrees: string;
  min_input_voltage_volts: string;
  max_input_voltage_volts: string;
  camera_format: string;
  camera_width_mm: string;
  low_light_supported: string;
  camera_weight_grams: string;
  video_ecosystem: string;
}>;

export type EscPublicationPrefillValues = Readonly<{
  brand: string;
  model: string;
  slug: string;
  description: string;
  imageUrl: string;
  esc_type: string;
  motor_output_count: string;
  continuous_current_amps: string;
  burst_current_amps: string;
  min_battery_cells: string;
  max_battery_cells: string;
  mount_pattern_mm: string;
  firmware: string;
  power_connector_type: string;
  esc_weight_grams: string;
}>;

export type FlightControllerPublicationPrefillValues = Readonly<{
  brand: string;
  model: string;
  slug: string;
  description: string;
  imageUrl: string;
  controller_type: string;
  mcu: string;
  gyro: string;
  uart_count: string;
  motor_output_count: string;
  min_battery_cells: string;
  max_battery_cells: string;
  mount_pattern_mm: string;
  firmware: string;
  has_osd: string;
  blackbox_storage_mb: string;
  has_barometer: string;
  fc_weight_grams: string;
  battery_connector: string;
}>;

export function draftFieldInitialValue(
  field: DraftField<string | number | boolean | null>,
) {
  return field.status === "missing" || field.value === null
    ? ""
    : String(field.value);
}

export function draftFieldInitialValues(
  field: DraftField<readonly (string | number)[] | null>,
) {
  return field.status === "missing" || field.value === null || field.value.length === 0
    ? [""]
    : field.value.map(String);
}

export function normalizePublicationSlugSuggestion(value: string) {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

export function createPublicationSlugSuggestion({
  slug,
  brand,
  model,
}: Readonly<{
  slug: DraftField<string>;
  brand: DraftField<string>;
  model: DraftField<string>;
}>) {
  const draftSlug = draftFieldInitialValue(slug);

  if (draftSlug) {
    return draftSlug;
  }

  return normalizePublicationSlugSuggestion(
    [draftFieldInitialValue(brand), draftFieldInitialValue(model)]
      .filter(Boolean)
      .join(" "),
  );
}

export function draftFieldPrefillLabel(field: DraftField<unknown>) {
  switch (field.status) {
    case "confirmed":
      return "Valeur confirmée";
    case "suggested":
      return "Prérempli par le scan — à vérifier";
    case "missing":
      return "Aucune valeur issue du scan";
  }
}

export function resolveProviderProductPublicationFormPrefill<T>({
  currentPreview,
  lastSuccessfulPreview,
  scanPrefill,
}: Readonly<{
  currentPreview: T | null;
  lastSuccessfulPreview: T | null;
  scanPrefill: T;
}>) {
  return currentPreview ?? lastSuccessfulPreview ?? scanPrefill;
}

export function createFramePublicationDraftPrefill(
  draft: FrameProviderProductPublicationDraft,
): FramePublicationPrefillValues {
  return {
    scalar: {
      brand: draftFieldInitialValue(draft.identity.brand),
      model: draftFieldInitialValue(draft.identity.model),
      slug: createPublicationSlugSuggestion(draft.identity),
      description: draftFieldInitialValue(draft.identity.description),
      imageUrl: draftFieldInitialValue(draft.identity.imageUrl),
      wheelbase_mm: draftFieldInitialValue(
        draft.specifications.wheelbase_mm,
      ),
      max_prop_size_inches: draftFieldInitialValue(
        draft.specifications.max_prop_size_inches,
      ),
      frame_weight_grams: draftFieldInitialValue(
        draft.specifications.frame_weight_grams,
      ),
      frame_format: draftFieldInitialValue(
        draft.specifications.frame_format,
      ),
      duct_diameter_mm: draftFieldInitialValue(
        draft.specifications.duct_diameter_mm,
      ),
      frame_class: draftFieldInitialValue(draft.specifications.frame_class),
    },
    repeated: {
      motor_mount_patterns_mm: draftFieldInitialValues(
        draft.specifications.motor_mount_patterns_mm,
      ),
      stack_mount_patterns_mm: draftFieldInitialValues(
        draft.specifications.stack_mount_patterns_mm,
      ),
      camera_widths_mm: draftFieldInitialValues(
        draft.specifications.camera_widths_mm,
      ),
    },
  };
}

export function createBatteryPublicationDraftPrefill(
  draft: BatteryProviderProductPublicationDraft,
): BatteryPublicationPrefillValues {
  return {
    brand: draftFieldInitialValue(draft.identity.brand),
    model: draftFieldInitialValue(draft.identity.model),
    slug: createPublicationSlugSuggestion(draft.identity),
    description: draftFieldInitialValue(draft.identity.description),
    imageUrl: draftFieldInitialValue(draft.identity.imageUrl),
    chemistry: draftFieldInitialValue(draft.specifications.chemistry),
    cell_count: draftFieldInitialValue(draft.specifications.cell_count),
    capacity_mah: draftFieldInitialValue(draft.specifications.capacity_mah),
    continuous_discharge_c: draftFieldInitialValue(
      draft.specifications.continuous_discharge_c,
    ),
    burst_discharge_c: draftFieldInitialValue(
      draft.specifications.burst_discharge_c,
    ),
    connector_type: draftFieldInitialValue(
      draft.specifications.connector_type,
    ),
    battery_weight_grams: draftFieldInitialValue(
      draft.specifications.battery_weight_grams,
    ),
  };
}

export function createBatteryPublicationParsedFormPrefill(
  parsedForm:
    ParsedProviderProductComponentPublicationFormFor<"battery">,
): BatteryPublicationPrefillValues {
  const overrides = parsedForm.executionArguments.input.overrides;
  const specifications = overrides.specifications;

  return {
    brand: overrides.brand ?? "",
    model: overrides.model ?? "",
    slug: overrides.slug ?? "",
    description: overrides.description ?? "",
    imageUrl: overrides.imageUrl ?? "",
    chemistry: specifications?.chemistry ?? "",
    cell_count:
      specifications?.cell_count === undefined
        ? ""
        : String(specifications.cell_count),
    capacity_mah:
      specifications?.capacity_mah === undefined
        ? ""
        : String(specifications.capacity_mah),
    continuous_discharge_c:
      specifications?.continuous_discharge_c === undefined ||
      specifications.continuous_discharge_c === null
        ? ""
        : String(specifications.continuous_discharge_c),
    burst_discharge_c:
      specifications?.burst_discharge_c === undefined ||
      specifications.burst_discharge_c === null
        ? ""
        : String(specifications.burst_discharge_c),
    connector_type: specifications?.connector_type ?? "",
    battery_weight_grams:
      specifications?.battery_weight_grams === undefined
        ? ""
        : String(specifications.battery_weight_grams),
  };
}

export function createFpvCameraPublicationDraftPrefill(
  draft: FpvCameraProviderProductPublicationDraft,
): FpvCameraPublicationPrefillValues {
  return {
    brand: draftFieldInitialValue(draft.identity.brand),
    model: draftFieldInitialValue(draft.identity.model),
    slug: createPublicationSlugSuggestion(draft.identity),
    description: draftFieldInitialValue(draft.identity.description),
    imageUrl: draftFieldInitialValue(draft.identity.imageUrl),
    camera_type: draftFieldInitialValue(draft.specifications.camera_type),
    video_system: draftFieldInitialValue(draft.specifications.video_system),
    sensor_type: draftFieldInitialValue(draft.specifications.sensor_type),
    aspect_ratio: draftFieldInitialValue(draft.specifications.aspect_ratio),
    video_resolution: draftFieldInitialValue(
      draft.specifications.video_resolution,
    ),
    frame_rate_fps: draftFieldInitialValue(
      draft.specifications.frame_rate_fps,
    ),
    field_of_view_degrees: draftFieldInitialValue(
      draft.specifications.field_of_view_degrees,
    ),
    min_input_voltage_volts: draftFieldInitialValue(
      draft.specifications.min_input_voltage_volts,
    ),
    max_input_voltage_volts: draftFieldInitialValue(
      draft.specifications.max_input_voltage_volts,
    ),
    camera_format: draftFieldInitialValue(draft.specifications.camera_format),
    camera_width_mm: draftFieldInitialValue(
      draft.specifications.camera_width_mm,
    ),
    low_light_supported: draftFieldInitialValue(
      draft.specifications.low_light_supported,
    ),
    camera_weight_grams: draftFieldInitialValue(
      draft.specifications.camera_weight_grams,
    ),
    video_ecosystem: draftFieldInitialValue(draft.specifications.video_ecosystem),
  };
}

export function createFpvCameraPublicationParsedFormPrefill(
  parsedForm:
    ParsedProviderProductComponentPublicationFormFor<"fpv-camera">,
): FpvCameraPublicationPrefillValues {
  const overrides = parsedForm.executionArguments.input.overrides;
  const specifications = overrides.specifications;

  return {
    brand: overrides.brand ?? "",
    model: overrides.model ?? "",
    slug: overrides.slug ?? "",
    description: overrides.description ?? "",
    imageUrl: overrides.imageUrl ?? "",
    camera_type:
      specifications?.camera_type === undefined ||
      specifications.camera_type === null
        ? ""
        : specifications.camera_type,
    video_system: specifications?.video_system ?? "",
    sensor_type: specifications?.sensor_type ?? "",
    aspect_ratio: specifications?.aspect_ratio ?? "",
    video_resolution: specifications?.video_resolution ?? "",
    frame_rate_fps:
      specifications?.frame_rate_fps === undefined ||
      specifications.frame_rate_fps === null
        ? ""
        : String(specifications.frame_rate_fps),
    field_of_view_degrees:
      specifications?.field_of_view_degrees === undefined ||
      specifications.field_of_view_degrees === null
        ? ""
        : String(specifications.field_of_view_degrees),
    min_input_voltage_volts:
      specifications?.min_input_voltage_volts === undefined
        ? ""
        : String(specifications.min_input_voltage_volts),
    max_input_voltage_volts:
      specifications?.max_input_voltage_volts === undefined
        ? ""
        : String(specifications.max_input_voltage_volts),
    camera_format: specifications?.camera_format ?? "",
    camera_width_mm:
      specifications?.camera_width_mm === undefined ||
      specifications.camera_width_mm === null
        ? ""
        : String(specifications.camera_width_mm),
    low_light_supported:
      specifications?.low_light_supported === undefined ||
      specifications.low_light_supported === null
        ? ""
        : String(specifications.low_light_supported),
    camera_weight_grams:
      specifications?.camera_weight_grams === undefined ||
      specifications.camera_weight_grams === null
        ? ""
        : String(specifications.camera_weight_grams),
    video_ecosystem: specifications?.video_ecosystem ?? "",
  };
}

export function createEscPublicationDraftPrefill(
  draft: EscProviderProductPublicationDraft,
): EscPublicationPrefillValues {
  return {
    brand: draftFieldInitialValue(draft.identity.brand),
    model: draftFieldInitialValue(draft.identity.model),
    slug: createPublicationSlugSuggestion(draft.identity),
    description: draftFieldInitialValue(draft.identity.description),
    imageUrl: draftFieldInitialValue(draft.identity.imageUrl),
    esc_type: draftFieldInitialValue(draft.specifications.esc_type),
    motor_output_count: draftFieldInitialValue(
      draft.specifications.motor_output_count,
    ),
    continuous_current_amps: draftFieldInitialValue(
      draft.specifications.continuous_current_amps,
    ),
    burst_current_amps: draftFieldInitialValue(
      draft.specifications.burst_current_amps,
    ),
    min_battery_cells: draftFieldInitialValue(
      draft.specifications.min_battery_cells,
    ),
    max_battery_cells: draftFieldInitialValue(
      draft.specifications.max_battery_cells,
    ),
    mount_pattern_mm: draftFieldInitialValue(
      draft.specifications.mount_pattern_mm,
    ),
    firmware: draftFieldInitialValue(draft.specifications.firmware),
    power_connector_type: draftFieldInitialValue(
      draft.specifications.power_connector_type,
    ),
    esc_weight_grams: draftFieldInitialValue(
      draft.specifications.esc_weight_grams,
    ),
  };
}

export function createEscPublicationParsedFormPrefill(
  parsedForm: ParsedProviderProductComponentPublicationFormFor<"esc">,
): EscPublicationPrefillValues {
  const overrides = parsedForm.executionArguments.input.overrides;
  const specifications = overrides.specifications;
  const numeric = (value: number | undefined) =>
    value === undefined ? "" : String(value);

  return {
    brand: overrides.brand ?? "",
    model: overrides.model ?? "",
    slug: overrides.slug ?? "",
    description: overrides.description ?? "",
    imageUrl: overrides.imageUrl ?? "",
    esc_type: specifications?.esc_type ?? "",
    motor_output_count: numeric(specifications?.motor_output_count),
    continuous_current_amps: numeric(
      specifications?.continuous_current_amps,
    ),
    burst_current_amps: numeric(specifications?.burst_current_amps ?? undefined),
    min_battery_cells: numeric(specifications?.min_battery_cells),
    max_battery_cells: numeric(specifications?.max_battery_cells),
    mount_pattern_mm: specifications?.mount_pattern_mm ?? "",
    firmware: specifications?.firmware ?? "",
    power_connector_type: specifications?.power_connector_type ?? "",
    esc_weight_grams: numeric(specifications?.esc_weight_grams ?? undefined),
  };
}

export function createFlightControllerPublicationDraftPrefill(
  draft: FlightControllerProviderProductPublicationDraft,
): FlightControllerPublicationPrefillValues {
  return {
    brand: draftFieldInitialValue(draft.identity.brand),
    model: draftFieldInitialValue(draft.identity.model),
    slug: createPublicationSlugSuggestion(draft.identity),
    description: draftFieldInitialValue(draft.identity.description),
    imageUrl: draftFieldInitialValue(draft.identity.imageUrl),
    controller_type: draftFieldInitialValue(
      draft.specifications.controller_type,
    ),
    mcu: draftFieldInitialValue(draft.specifications.mcu),
    gyro: draftFieldInitialValue(draft.specifications.gyro),
    uart_count: draftFieldInitialValue(draft.specifications.uart_count),
    motor_output_count: draftFieldInitialValue(
      draft.specifications.motor_output_count,
    ),
    min_battery_cells: draftFieldInitialValue(
      draft.specifications.min_battery_cells,
    ),
    max_battery_cells: draftFieldInitialValue(
      draft.specifications.max_battery_cells,
    ),
    mount_pattern_mm: draftFieldInitialValue(
      draft.specifications.mount_pattern_mm,
    ),
    firmware: draftFieldInitialValue(draft.specifications.firmware),
    has_osd: draftFieldInitialValue(draft.specifications.has_osd),
    blackbox_storage_mb: draftFieldInitialValue(
      draft.specifications.blackbox_storage_mb,
    ),
    has_barometer: draftFieldInitialValue(
      draft.specifications.has_barometer,
    ),
    battery_connector: draftFieldInitialValue(
      draft.specifications.battery_connector,
    ),
    fc_weight_grams: draftFieldInitialValue(
      draft.specifications.fc_weight_grams,
    ),
  };
}

export function createFlightControllerPublicationParsedFormPrefill(
  parsedForm:
    ParsedProviderProductComponentPublicationFormFor<"flight-controller">,
): FlightControllerPublicationPrefillValues {
  const overrides = parsedForm.executionArguments.input.overrides;
  const specifications = overrides.specifications;
  const value = (candidate: string | number | boolean | undefined) =>
    candidate === undefined ? "" : String(candidate);

  return {
    brand: overrides.brand ?? "",
    model: overrides.model ?? "",
    slug: overrides.slug ?? "",
    description: overrides.description ?? "",
    imageUrl: overrides.imageUrl ?? "",
    controller_type: specifications?.controller_type ?? "",
    mcu: specifications?.mcu ?? "",
    gyro: specifications?.gyro ?? "",
    uart_count:
      specifications?.uart_count === undefined ||
      specifications.uart_count === null
        ? ""
        : String(specifications.uart_count),
    motor_output_count: value(specifications?.motor_output_count),
    min_battery_cells: value(specifications?.min_battery_cells),
    max_battery_cells: value(specifications?.max_battery_cells),
    mount_pattern_mm: specifications?.mount_pattern_mm ?? "",
    firmware: specifications?.firmware ?? "",
    has_osd: value(specifications?.has_osd),
    blackbox_storage_mb:
      specifications?.blackbox_storage_mb === undefined ||
      specifications.blackbox_storage_mb === null
        ? ""
        : String(specifications.blackbox_storage_mb),
    has_barometer: value(specifications?.has_barometer),
    fc_weight_grams: value(specifications?.fc_weight_grams),
    battery_connector: specifications?.battery_connector ?? "",
  };
}

export function createFramePublicationParsedFormPrefill(
  parsedForm:
    ParsedProviderProductComponentPublicationFormFor<"frame">,
): FramePublicationPrefillValues {
  const overrides = parsedForm.executionArguments.input.overrides;
  const specifications = overrides.specifications;

  return {
    scalar: {
      brand: overrides.brand ?? "",
      model: overrides.model ?? "",
      slug: overrides.slug ?? "",
      description: overrides.description ?? "",
      imageUrl: overrides.imageUrl ?? "",
      wheelbase_mm:
        specifications?.wheelbase_mm === undefined
          ? ""
          : String(specifications.wheelbase_mm),
      max_prop_size_inches:
        specifications?.max_prop_size_inches === undefined
          ? ""
          : String(specifications.max_prop_size_inches),
      frame_weight_grams:
        specifications?.frame_weight_grams === undefined ||
        specifications.frame_weight_grams === null
          ? ""
          : String(specifications.frame_weight_grams),
      frame_format: specifications?.frame_format ?? "",
      duct_diameter_mm:
        specifications?.duct_diameter_mm === undefined ||
        specifications.duct_diameter_mm === null
          ? ""
          : String(specifications.duct_diameter_mm),
      frame_class: specifications?.frame_class ?? "",
    },
    repeated: {
      motor_mount_patterns_mm:
        specifications?.motor_mount_patterns_mm?.map(String) ?? [""],
      stack_mount_patterns_mm:
        specifications?.stack_mount_patterns_mm?.map(String) ?? [""],
      camera_widths_mm:
        specifications?.camera_widths_mm?.map(String) ?? [""],
    },
  };
}

export function createMotorPublicationDraftPrefill(
  draft: MotorProviderProductPublicationDraft,
): MotorPublicationPrefillValues {
  return {
    brand: draftFieldInitialValue(draft.identity.brand),
    model: draftFieldInitialValue(draft.identity.model),
    slug: createPublicationSlugSuggestion(draft.identity),
    description: draftFieldInitialValue(draft.identity.description),
    imageUrl: draftFieldInitialValue(draft.identity.imageUrl),
    stator_width_mm: draftFieldInitialValue(
      draft.specifications.stator_width_mm,
    ),
    stator_height_mm: draftFieldInitialValue(
      draft.specifications.stator_height_mm,
    ),
    kv: draftFieldInitialValue(draft.specifications.kv),
    mount_pattern_mm: draftFieldInitialValue(
      draft.specifications.mount_pattern_mm,
    ),
    propeller_mount_type: draftFieldInitialValue(
      draft.specifications.propeller_mount_type,
    ),
    shaft_diameter_mm: draftFieldInitialValue(
      draft.specifications.shaft_diameter_mm,
    ),
    motor_weight_grams: draftFieldInitialValue(
      draft.specifications.motor_weight_grams,
    ),
    min_battery_cells: draftFieldInitialValue(
      draft.specifications.min_battery_cells,
    ),
    max_battery_cells: draftFieldInitialValue(
      draft.specifications.max_battery_cells,
    ),
  };
}

export function createMotorPublicationParsedFormPrefill(
  parsedForm:
    ParsedProviderProductComponentPublicationFormFor<"motor">,
): MotorPublicationPrefillValues {
  const overrides = parsedForm.executionArguments.input.overrides;
  const specifications = overrides.specifications;

  return {
    brand: overrides.brand ?? "",
    model: overrides.model ?? "",
    slug: overrides.slug ?? "",
    description: overrides.description ?? "",
    imageUrl: overrides.imageUrl ?? "",
    stator_width_mm:
      specifications?.stator_width_mm === undefined
        ? ""
        : String(specifications.stator_width_mm),
    stator_height_mm:
      specifications?.stator_height_mm === undefined
        ? ""
        : String(specifications.stator_height_mm),
    kv:
      specifications?.kv === undefined
        ? ""
        : String(specifications.kv),
    mount_pattern_mm: specifications?.mount_pattern_mm ?? "",
    propeller_mount_type:
      specifications?.propeller_mount_type ?? "",
    shaft_diameter_mm:
      specifications?.shaft_diameter_mm === undefined
        ? ""
        : String(specifications.shaft_diameter_mm),
    motor_weight_grams:
      specifications?.motor_weight_grams === undefined
        ? ""
        : String(specifications.motor_weight_grams),
    min_battery_cells:
      specifications?.min_battery_cells === undefined
        ? ""
        : String(specifications.min_battery_cells),
    max_battery_cells:
      specifications?.max_battery_cells === undefined
        ? ""
        : String(specifications.max_battery_cells),
  };
}

export function createPropellerPublicationDraftPrefill(
  draft: PropellerProviderProductPublicationDraft,
): PropellerPublicationPrefillValues {
  return {
    brand: draftFieldInitialValue(draft.identity.brand),
    model: draftFieldInitialValue(draft.identity.model),
    slug: createPublicationSlugSuggestion(draft.identity),
    description: draftFieldInitialValue(draft.identity.description),
    imageUrl: draftFieldInitialValue(draft.identity.imageUrl),
    diameter_inches: draftFieldInitialValue(
      draft.specifications.diameter_inches,
    ),
    pitch_inches: draftFieldInitialValue(
      draft.specifications.pitch_inches,
    ),
    blade_count: draftFieldInitialValue(
      draft.specifications.blade_count,
    ),
    shaft_hole_mm: draftFieldInitialValue(
      draft.specifications.shaft_hole_mm,
    ),
    hub_thickness_mm: draftFieldInitialValue(
      draft.specifications.hub_thickness_mm,
    ),
    propeller_weight_grams: draftFieldInitialValue(
      draft.specifications.propeller_weight_grams,
    ),
    material: draftFieldInitialValue(draft.specifications.material),
    mount_type: draftFieldInitialValue(draft.specifications.mount_type),
  };
}

export function createPropellerPublicationParsedFormPrefill(
  parsedForm:
    ParsedProviderProductComponentPublicationFormFor<"propeller">,
): PropellerPublicationPrefillValues {
  const overrides = parsedForm.executionArguments.input.overrides;
  const specifications = overrides.specifications;

  return {
    brand: overrides.brand ?? "",
    model: overrides.model ?? "",
    slug: overrides.slug ?? "",
    description: overrides.description ?? "",
    imageUrl: overrides.imageUrl ?? "",
    diameter_inches:
      specifications?.diameter_inches === undefined
        ? ""
        : String(specifications.diameter_inches),
    pitch_inches:
      specifications?.pitch_inches === undefined ||
      specifications.pitch_inches === null
        ? ""
        : String(specifications.pitch_inches),
    blade_count:
      specifications?.blade_count === undefined
        ? ""
        : String(specifications.blade_count),
    shaft_hole_mm:
      specifications?.shaft_hole_mm === undefined ||
      specifications.shaft_hole_mm === null
        ? ""
        : String(specifications.shaft_hole_mm),
    hub_thickness_mm:
      specifications?.hub_thickness_mm === undefined ||
      specifications.hub_thickness_mm === null
        ? ""
        : String(specifications.hub_thickness_mm),
    propeller_weight_grams:
      specifications?.propeller_weight_grams === undefined ||
      specifications.propeller_weight_grams === null
        ? ""
        : String(specifications.propeller_weight_grams),
    material: specifications?.material ?? "",
    mount_type: specifications?.mount_type ?? "",
  };
}
