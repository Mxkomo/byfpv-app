import type { AvailableComponentPublicationCategory } from "../component-publication-registry";
import {
  ProviderProductComponentPublicationFormError,
} from "../provider-product-component-publication-form";
import type {
  ProviderProductStructuredSpecSourceRepository,
} from "../provider-product-structured-spec-source";

export const STRUCTURED_SOURCE_REVISION_FORM_FIELD =
  "structuredSourceRevision" as const;

const SPECIFICATION_FIELDS = Object.freeze({
  battery: Object.freeze([
    "chemistry",
    "cell_count",
    "capacity_mah",
    "continuous_discharge_c",
    "burst_discharge_c",
    "connector_type",
    "battery_weight_grams",
  ]),
  "fpv-camera": Object.freeze([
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
  ]),
  "video-transmitter": Object.freeze([
    "transmitter_type",
    "video_system",
    "frequency_band",
    "channel_count",
    "min_battery_cells",
    "max_battery_cells",
    "power_source",
    "max_output_power_mw",
    "fc_connection",
    "uart_count_required",
    "antenna_connector",
    "pit_mode_supported",
    "microphone_supported",
    "vtx_weight_grams",
  ]),
  esc: Object.freeze([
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
  ]),
  "flight-controller": Object.freeze([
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
  ]),
  frame: Object.freeze([
    "wheelbase_mm",
    "max_prop_size_inches",
    "motor_mount_patterns_mm",
    "stack_mount_patterns_mm",
    "camera_widths_mm",
    "frame_weight_grams",
    "frame_format",
  ]),
  motor: Object.freeze([
    "stator_width_mm",
    "stator_height_mm",
    "kv",
    "mount_pattern_mm",
    "propeller_mount_type",
    "shaft_diameter_mm",
    "motor_weight_grams",
    "min_battery_cells",
    "max_battery_cells",
  ]),
  propeller: Object.freeze([
    "diameter_inches",
    "pitch_inches",
    "blade_count",
    "shaft_hole_mm",
    "hub_thickness_mm",
    "propeller_weight_grams",
    "material",
    "mount_type",
  ]),
  "video-antenna": Object.freeze([
    "antenna_type",
    "frequency_band",
    "polarization",
    "connector_type",
    "gain_dbi",
    "impedance_ohms",
    "vswr",
    "max_input_power_watts",
    "cable_length_mm",
    "antenna_length_mm",
    "mounting_style",
    "weather_resistant",
    "antenna_weight_grams",
  ]),
  "digital-vtx-system": Object.freeze([
    "system_brand",
    "system_generation",
    "includes_air_unit",
    "includes_goggles",
    "includes_antenna",
    "max_resolution",
    "latency_ms",
    "weight_grams",
    "mount_pattern_mm",
    "compatible_goggles",
  ]),
  "radio-receiver": Object.freeze([
    "receiver_type",
    "radio_protocol",
    "frequency_band",
    "fc_connection",
    "uart_count_required",
    "telemetry_supported",
    "diversity_type",
    "antenna_count",
    "min_input_voltage_volts",
    "max_input_voltage_volts",
    "failsafe_supported",
    "receiver_weight_grams",
  ]),
  "gps-module": Object.freeze([
    "module_type",
    "fc_connection",
    "uart_count_required",
    "supported_constellations",
    "update_rate_hz",
    "position_accuracy_meters",
    "cold_start_time_seconds",
    "hot_start_time_seconds",
    "min_input_voltage_volts",
    "max_input_voltage_volts",
    "compass_supported",
    "antenna_type",
    "gps_weight_grams",
  ]),
  buzzer: Object.freeze([
    "buzzer_type",
    "power_source",
    "min_battery_cells",
    "max_battery_cells",
    "control_interface",
    "self_powered",
    "backup_battery_capacity_mah",
    "backup_runtime_minutes",
    "sound_level_db",
    "lost_model_alarm_supported",
    "low_voltage_alarm_supported",
    "mounting_style",
    "buzzer_weight_grams",
  ]),
} as const);

function formError(
  message: string,
  code: string,
): ProviderProductComponentPublicationFormError {
  return new ProviderProductComponentPublicationFormError(
    "invalid-form-data",
    message,
    [
      {
        field: STRUCTURED_SOURCE_REVISION_FORM_FIELD,
        code,
        message,
      },
    ],
  );
}

function requiredExpectedRevision(formData: FormData): number {
  const values = formData.getAll(STRUCTURED_SOURCE_REVISION_FORM_FIELD);

  if (values.length !== 1 || typeof values[0] !== "string") {
    throw formError(
      "Enregistrez les données techniques avant de préparer la publication.",
      "missing-structured-source-revision",
    );
  }

  const normalized = values[0].trim();

  if (!/^\d+$/.test(normalized)) {
    throw formError(
      "La révision des données techniques est invalide.",
      "invalid-structured-source-revision",
    );
  }

  const revision = Number(normalized);

  if (!Number.isSafeInteger(revision) || revision < 1) {
    throw formError(
      "La révision des données techniques est invalide.",
      "invalid-structured-source-revision",
    );
  }

  return revision;
}


function specificationFields(
  category: AvailableComponentPublicationCategory,
): readonly string[] {
  switch (category) {
    case "battery":
      return SPECIFICATION_FIELDS.battery;
    case "fpv-camera":
      return SPECIFICATION_FIELDS["fpv-camera"];
    case "video-transmitter":
      return SPECIFICATION_FIELDS["video-transmitter"];
    case "esc":
      return SPECIFICATION_FIELDS.esc;
    case "flight-controller":
      return SPECIFICATION_FIELDS["flight-controller"];
    case "frame":
      return SPECIFICATION_FIELDS.frame;
    case "motor":
      return SPECIFICATION_FIELDS.motor;
    case "propeller":
      return SPECIFICATION_FIELDS.propeller;
    case "video-antenna":
      return SPECIFICATION_FIELDS["video-antenna"];
    case "digital-vtx-system":
      return SPECIFICATION_FIELDS["digital-vtx-system"];
    case "radio-receiver":
      return SPECIFICATION_FIELDS["radio-receiver"];
    case "gps-module":
      return SPECIFICATION_FIELDS["gps-module"];
    case "buzzer":
      return SPECIFICATION_FIELDS.buzzer;
    default:
      throw formError(
        "Cette catégorie ne prend pas encore en charge la source technique unique.",
        "unsupported-structured-source-category",
      );
  }
}

function cloneWithoutTechnicalFields({
  category,
  formData,
}: {
  category: AvailableComponentPublicationCategory;
  formData: FormData;
}) {
  const technicalFields = new Set<string>(specificationFields(category));
  const hydrated = new FormData();

  for (const [name, value] of formData.entries()) {
    if (
      name !== STRUCTURED_SOURCE_REVISION_FORM_FIELD &&
      !technicalFields.has(name)
    ) {
      hydrated.append(name, value);
    }
  }

  return hydrated;
}

function setScalar(formData: FormData, name: string, value: unknown) {
  if (value === null || value === undefined) {
    // Un champ catalogue nullable (ex. battery.continuous_discharge_c /
    // burst_discharge_c) confirmé explicitement vide doit rester un
    // override "vide" reconnu par le formulaire (chaîne vide), pas la
    // chaîne littérale "null" que produirait String(null) plus bas.
    formData.set(name, "");
    return;
  }

  if (typeof value === "boolean") {
    formData.set(name, value ? "true" : "false");
    return;
  }

  formData.set(name, String(value));
}

function setList(
  formData: FormData,
  name: string,
  values: readonly unknown[] | null,
) {
  formData.delete(name);

  // A nullable catalog list field (ex. frame.camera_widths_mm) confirmed
  // explicitly empty must still appear as a submitted-but-blank field, not
  // an absent one: repeatedValues() treats zero entries as "never
  // submitted" (leaves the override untouched), the same distinction
  // setScalar makes by writing "" instead of dropping the key entirely.
  if (values === null) {
    formData.append(name, "");
    return;
  }

  for (const value of values) {
    formData.append(name, String(value));
  }
}

function assertCurrentRevision({
  expectedRevision,
  actualRevision,
}: {
  expectedRevision: number;
  actualRevision: number;
}) {
  if (actualRevision !== expectedRevision) {
    throw formError(
      "Les données techniques ont changé. Recalculez l’aperçu avant de publier.",
      "stale-structured-source-revision",
    );
  }
}

export async function hydrateProviderProductComponentPublicationFormFromStructuredSource({
  category,
  providerProductId,
  formData,
  repository,
}: Readonly<{
  category: AvailableComponentPublicationCategory;
  providerProductId: string;
  formData: FormData;
  repository: ProviderProductStructuredSpecSourceRepository;
}>): Promise<Readonly<{ formData: FormData; revision: number }>> {
  const expectedRevision = requiredExpectedRevision(formData);
  const hydrated = cloneWithoutTechnicalFields({ category, formData });

  switch (category) {
    case "battery": {
      const source = await repository.getSource(providerProductId, "battery");

      if (!source) {
        throw formError(
          "Enregistrez les données techniques de la batterie avant publication.",
          "missing-structured-source",
        );
      }

      assertCurrentRevision({
        expectedRevision,
        actualRevision: source.revision,
      });

      for (const field of SPECIFICATION_FIELDS.battery) {
        setScalar(
          hydrated,
          field,
          source.specs[field as keyof typeof source.specs],
        );
      }

      return Object.freeze({ formData: hydrated, revision: source.revision });
    }
    case "fpv-camera": {
      const source = await repository.getSource(
        providerProductId,
        "fpv-camera",
      );

      if (!source) {
        throw formError(
          "Enregistrez les données techniques de la caméra FPV avant publication.",
          "missing-structured-source",
        );
      }

      assertCurrentRevision({
        expectedRevision,
        actualRevision: source.revision,
      });

      for (const field of SPECIFICATION_FIELDS["fpv-camera"]) {
        setScalar(
          hydrated,
          field,
          source.specs[field as keyof typeof source.specs],
        );
      }

      return Object.freeze({ formData: hydrated, revision: source.revision });
    }
    case "video-transmitter": {
      const source = await repository.getSource(
        providerProductId,
        "video-transmitter",
      );

      if (!source) {
        throw formError(
          "Enregistrez les données techniques de l’émetteur vidéo avant publication.",
          "missing-structured-source",
        );
      }

      assertCurrentRevision({
        expectedRevision,
        actualRevision: source.revision,
      });

      for (const field of SPECIFICATION_FIELDS["video-transmitter"]) {
        setScalar(
          hydrated,
          field,
          source.specs[field as keyof typeof source.specs],
        );
      }

      return Object.freeze({ formData: hydrated, revision: source.revision });
    }
    case "video-antenna": {
      const source = await repository.getSource(
        providerProductId,
        "video-antenna",
      );

      if (!source) {
        throw formError(
          "Enregistrez les données techniques de l’antenne vidéo avant publication.",
          "missing-structured-source",
        );
      }

      assertCurrentRevision({
        expectedRevision,
        actualRevision: source.revision,
      });

      for (const field of SPECIFICATION_FIELDS["video-antenna"]) {
        setScalar(
          hydrated,
          field,
          source.specs[field as keyof typeof source.specs],
        );
      }

      return Object.freeze({ formData: hydrated, revision: source.revision });
    }
    case "digital-vtx-system": {
      const source = await repository.getSource(
        providerProductId,
        "digital-vtx-system",
      );

      if (!source) {
        throw formError(
          "Enregistrez les données techniques du système vidéo numérique avant publication.",
          "missing-structured-source",
        );
      }

      assertCurrentRevision({
        expectedRevision,
        actualRevision: source.revision,
      });

      for (const field of SPECIFICATION_FIELDS["digital-vtx-system"]) {
        setScalar(
          hydrated,
          field,
          source.specs[field as keyof typeof source.specs],
        );
      }

      return Object.freeze({ formData: hydrated, revision: source.revision });
    }
    case "radio-receiver": {
      const source = await repository.getSource(
        providerProductId,
        "radio-receiver",
      );

      if (!source) {
        throw formError(
          "Enregistrez les données techniques du récepteur radio avant publication.",
          "missing-structured-source",
        );
      }

      assertCurrentRevision({
        expectedRevision,
        actualRevision: source.revision,
      });

      for (const field of SPECIFICATION_FIELDS["radio-receiver"]) {
        setScalar(
          hydrated,
          field,
          source.specs[field as keyof typeof source.specs],
        );
      }

      return Object.freeze({ formData: hydrated, revision: source.revision });
    }
    case "gps-module": {
      const source = await repository.getSource(
        providerProductId,
        "gps-module",
      );

      if (!source) {
        throw formError(
          "Enregistrez les données techniques du module GPS avant publication.",
          "missing-structured-source",
        );
      }

      assertCurrentRevision({
        expectedRevision,
        actualRevision: source.revision,
      });

      for (const field of SPECIFICATION_FIELDS["gps-module"]) {
        setScalar(
          hydrated,
          field,
          source.specs[field as keyof typeof source.specs],
        );
      }

      return Object.freeze({ formData: hydrated, revision: source.revision });
    }
    case "buzzer": {
      const source = await repository.getSource(providerProductId, "buzzer");

      if (!source) {
        throw formError(
          "Enregistrez les données techniques du buzzer avant publication.",
          "missing-structured-source",
        );
      }

      assertCurrentRevision({
        expectedRevision,
        actualRevision: source.revision,
      });

      for (const field of SPECIFICATION_FIELDS.buzzer) {
        setScalar(
          hydrated,
          field,
          source.specs[field as keyof typeof source.specs],
        );
      }

      return Object.freeze({ formData: hydrated, revision: source.revision });
    }
    case "esc": {
      const source = await repository.getSource(providerProductId, "esc");

      if (!source) {
        throw formError(
          "Enregistrez les données techniques de l’ESC avant publication.",
          "missing-structured-source",
        );
      }

      assertCurrentRevision({
        expectedRevision,
        actualRevision: source.revision,
      });

      for (const field of SPECIFICATION_FIELDS.esc) {
        setScalar(
          hydrated,
          field,
          source.specs[field as keyof typeof source.specs],
        );
      }

      return Object.freeze({ formData: hydrated, revision: source.revision });
    }
    case "flight-controller": {
      const source = await repository.getSource(
        providerProductId,
        "flight-controller",
      );

      if (!source) {
        throw formError(
          "Enregistrez les données techniques du contrôleur de vol avant publication.",
          "missing-structured-source",
        );
      }

      assertCurrentRevision({
        expectedRevision,
        actualRevision: source.revision,
      });

      for (const field of SPECIFICATION_FIELDS["flight-controller"]) {
        setScalar(
          hydrated,
          field,
          source.specs[field as keyof typeof source.specs],
        );
      }

      return Object.freeze({ formData: hydrated, revision: source.revision });
    }
    case "frame": {
      const source = await repository.getSource(providerProductId, "frame");

      if (!source) {
        throw formError(
          "Enregistrez les données techniques de la frame avant publication.",
          "missing-structured-source",
        );
      }

      assertCurrentRevision({
        expectedRevision,
        actualRevision: source.revision,
      });

      setScalar(hydrated, "wheelbase_mm", source.specs.wheelbase_mm);
      setScalar(
        hydrated,
        "max_prop_size_inches",
        source.specs.max_prop_size_inches,
      );
      setList(
        hydrated,
        "motor_mount_patterns_mm",
        source.specs.motor_mount_patterns_mm,
      );
      setList(
        hydrated,
        "stack_mount_patterns_mm",
        source.specs.stack_mount_patterns_mm,
      );
      setList(hydrated, "camera_widths_mm", source.specs.camera_widths_mm);
      setScalar(
        hydrated,
        "frame_weight_grams",
        source.specs.frame_weight_grams,
      );
      setScalar(hydrated, "frame_format", source.specs.frame_format);

      return Object.freeze({ formData: hydrated, revision: source.revision });
    }
    case "motor": {
      const source = await repository.getSource(providerProductId, "motor");

      if (!source) {
        throw formError(
          "Enregistrez les données techniques du moteur avant publication.",
          "missing-structured-source",
        );
      }

      if (formData.get("confirmSpecifications") === "on") {
        assertCurrentRevision({
          expectedRevision,
          actualRevision: source.revision,
        });
      }

      for (const field of SPECIFICATION_FIELDS.motor) {
        setScalar(
          hydrated,
          field,
          source.specs[field as keyof typeof source.specs],
        );
      }
      hydrated.set(
        STRUCTURED_SOURCE_REVISION_FORM_FIELD,
        String(source.revision),
      );

      return Object.freeze({ formData: hydrated, revision: source.revision });
    }
    case "propeller": {
      const source = await repository.getSource(providerProductId, "propeller");

      if (!source) {
        throw formError(
          "Enregistrez les données techniques de l’hélice avant publication.",
          "missing-structured-source",
        );
      }

      assertCurrentRevision({
        expectedRevision,
        actualRevision: source.revision,
      });

      for (const field of SPECIFICATION_FIELDS.propeller) {
        setScalar(
          hydrated,
          field,
          source.specs[field as keyof typeof source.specs],
        );
      }

      return Object.freeze({ formData: hydrated, revision: source.revision });
    }
    default:
      throw formError(
        "Cette catégorie ne prend pas encore en charge la source technique unique.",
        "unsupported-structured-source-category",
      );
  }
}
