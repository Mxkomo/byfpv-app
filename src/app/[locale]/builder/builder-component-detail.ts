import type { SpecificationProvenance, SpecificationProvenanceEntry } from "@/features/catalog/specification-provenance";
import {
  getBuilderComponentRoute,
  isBuilderComponentRouteSlug,
  type BuilderComponentRouteSlug,
} from "../../../features/builder/builder-component-routes";
import { formatBuilderWeight } from "../../../features/builder/builder-result";
import type { CatalogBattery } from "../../../features/catalog/battery-catalog";
import type { CatalogBuzzer } from "../../../features/catalog/buzzer-catalog";
import type { CatalogDigitalVtxSystem } from "../../../features/catalog/digital-vtx-system-catalog";
import { getDigitalVtxSystemMountPatterns } from "../../../features/catalog/digital-vtx-system-specifications";
import type { CatalogEsc } from "../../../features/catalog/esc-catalog";
import type { CatalogFlightController } from "../../../features/catalog/flight-controller-catalog";
import type { CatalogFrame } from "../../../features/catalog/frame-catalog";
import type { CatalogFpvCamera } from "../../../features/catalog/fpv-camera-catalog";
import type { CatalogGpsModule } from "../../../features/catalog/gps-module-catalog";
import type { CatalogMotor } from "../../../features/catalog/motor-catalog";
import type { CatalogPropeller } from "../../../features/catalog/propeller-catalog";
import type { CatalogRadioReceiver } from "../../../features/catalog/radio-receiver-catalog";
import type { CatalogVideoAntenna } from "../../../features/catalog/video-antenna-catalog";
import type { CatalogVideoTransmitter } from "../../../features/catalog/video-transmitter-catalog";
import {
  getCatalogComponentForRoute,
  getSelectionPageState,
  type BuilderCatalogComponent,
  type SelectionPageOption,
} from "./builder-selection-adapters";
import type { BuilderSelectionIds } from "./builder-battery-selection";
import type { BuilderCatalogs } from "./load-builder-catalogs";
import type { CompatTranslator } from "../../../features/compatibility/resolve-compatibility-message";

export type BuilderComponentSpecificationRow = {
  key: string;
  labelKey: string;
  /** Valeur brute d'une spec booléenne : `value` porte alors "Oui"/"Non"
   * (repli français), à traduire à l'affichage (SpecValue.yes / no). */
  booleanValue?: boolean;
  /** The value is unknown and the row is still shown, as "Non communiqué"
   * (SpecValue.notSpecified) — for a field a reader expects to see, like an
   * antenna's polarization; other unknown fields are left out. */
  notSpecified?: true;
  /** When set, the rendered label is composed as "{group} — {label}" (see
   * Builder.specs.group), used for FC + ESC bundle rows that fold both
   * components' specs into one component's detail page. */
  groupKey?: "fc" | "esc";
  value: string;
  /** A value that is not plainly proved (specification-provenance.ts):
   * "unsourced" is shown as unverified, "erratum" with its proof. */
  provenance?: SpecificationProvenanceEntry;
};

export type BuilderComponentDetail = {
  categorySlug: BuilderComponentRouteSlug;
  /** Category to display: "fc-esc-stack" when the component is part of an
   * FC + ESC bundle, otherwise the same value as categorySlug. Lets callers
   * resolve a localized label without duplicating the bundle-membership
   * check (see Builder.categories translations). */
  displayCategorySlug: BuilderComponentRouteSlug | "fc-esc-stack";
  categoryLabel: string;
  selectionRoute: string;
  componentId: string;
  componentSlug: string;
  brand: string;
  model: string;
  description: string;
  imageUrl: string | null;
  priceCents: number | null;
  weightGrams: number | null;
  formattedWeight: string | null;
  specificationRows: BuilderComponentSpecificationRow[];
};

export type BuilderComponentDetailSelectionState = {
  option: SelectionPageOption | null;
  isSelected: boolean;
  isCompatible: boolean;
  isDisabled: boolean;
  messages: string[];
};

function decodePathSegment(value: string) {
  try {
    return decodeURIComponent(value);
  } catch {
    return null;
  }
}

export function createBuilderComponentDetailPath(
  categorySlug: string,
  componentSlug: string,
) {
  if (!isBuilderComponentRouteSlug(categorySlug) || componentSlug.trim() === "") {
    return null;
  }

  return `/builder/components/${categorySlug}/${encodeURIComponent(componentSlug)}`;
}

function formatBoolean(value: boolean) {
  return value ? "Oui" : "Non";
}

function formatList(values: Array<string | number>) {
  return values.join(", ");
}

function formatCellRange(minCellCount: number, maxCellCount: number) {
  return `${minCellCount}–${maxCellCount}S`;
}

function formatVoltageRange(minVolts: number, maxVolts: number) {
  return `${minVolts}–${maxVolts} V`;
}

function formatNullableVoltageRange(
  minVolts: number | null,
  maxVolts: number | null,
) {
  return minVolts === null || maxVolts === null
    ? null
    : formatVoltageRange(minVolts, maxVolts);
}

// null => ligne omise (comme toute autre valeur absente de ce module),
// plutôt qu'un "Non communiqué" en dur non traduit.
function formatDischargeRate(value: number | null) {
  return value === null ? null : `${value}C`;
}

function formatNullableCellRange(
  minCellCount: number | null,
  maxCellCount: number | null,
) {
  return minCellCount === null || maxCellCount === null
    ? null
    : formatCellRange(minCellCount, maxCellCount);
}

export function formatBuilderComponentSpecificationValue(
  value: string | number | boolean | Array<string | number> | null | undefined,
) {
  if (value === null || value === undefined || value === "") {
    return null;
  }

  return Array.isArray(value)
    ? formatList(value)
    : typeof value === "boolean"
      ? formatBoolean(value)
      : String(value);
}

function row(
  key: string,
  labelKey: string,
  value: string | number | boolean | Array<string | number> | null | undefined,
): BuilderComponentSpecificationRow | null {
  const formattedValue = formatBuilderComponentSpecificationValue(value);

  if (formattedValue === null || formattedValue === "") {
    return null;
  }

  return typeof value === "boolean"
    ? { key, labelKey, value: formattedValue, booleanValue: value }
    : { key, labelKey, value: formattedValue };
}

// A row shown even when the value is unknown ("Non communiqué").
function shownRow(key: string, labelKey: string, value: string | null): BuilderComponentSpecificationRow {
  return row(key, labelKey, value) ?? { key, labelKey, value: "", notSpecified: true };
}

// Row key → specification field, for the provenance badge.
const VIDEO_ANTENNA_ROW_FIELDS: Readonly<Record<string, string>> = {
  type: "antenna_type",
  "frequency-band": "frequency_band",
  polarization: "polarization",
  connector: "connector_type",
  gain: "gain_dbi",
  "antenna-length": "antenna_length_mm",
};

function withProvenance(
  provenance: SpecificationProvenance | undefined,
  fields: Readonly<Record<string, string>>,
  specificationRows: BuilderComponentSpecificationRow[],
) {
  if (!provenance) return specificationRows;
  return specificationRows.map((specificationRow) => {
    const entry = provenance[fields[specificationRow.key] ?? ""];
    return entry ? { ...specificationRow, provenance: entry } : specificationRow;
  });
}

function rows(
  values: Array<BuilderComponentSpecificationRow | null>,
): BuilderComponentSpecificationRow[] {
  return values.filter(
    (value): value is BuilderComponentSpecificationRow => value !== null,
  );
}

export function getBuilderComponentWeightGrams(
  categorySlug: BuilderComponentRouteSlug,
  component: BuilderCatalogComponent,
) {
  switch (categorySlug) {
    case "frame":
      return (component as CatalogFrame).specifications.frame_weight_grams;
    case "propeller":
      return (component as CatalogPropeller).specifications.propeller_weight_grams;
    case "motor":
      return (component as CatalogMotor).specifications.motor_weight_grams;
    case "battery":
      return (component as CatalogBattery).specifications.battery_weight_grams;
    case "esc":
      return (component as CatalogEsc).specifications.esc_weight_grams;
    case "flight-controller":
      return (component as CatalogFlightController).specifications.fc_weight_grams;
    case "radio-receiver":
      return (component as CatalogRadioReceiver).specifications.receiver_weight_grams;
    case "video-transmitter":
      return (component as CatalogVideoTransmitter).specifications.vtx_weight_grams;
    case "gps-module":
      return (component as CatalogGpsModule).specifications.gps_weight_grams;
    case "buzzer":
      return (component as CatalogBuzzer).specifications.buzzer_weight_grams;
    case "fpv-camera":
      return (component as CatalogFpvCamera).specifications.camera_weight_grams;
    case "video-antenna":
      return (component as CatalogVideoAntenna).specifications.antenna_weight_grams;
    case "digital-vtx-system":
      return (component as CatalogDigitalVtxSystem).specifications.weight_grams;
  }
}

export function getBuilderComponentSpecificationRows(
  categorySlug: BuilderComponentRouteSlug,
  component: BuilderCatalogComponent,
) {
  switch (categorySlug) {
    case "frame": {
      const spec = (component as CatalogFrame).specifications;

      return rows([
        row("wheelbase", "wheelbase", `${spec.wheelbase_mm} mm`),
        row("max-prop-size", "maxPropDiameter", `${spec.max_prop_size_inches}″`),
        row("motor-mount", "motorMount", spec.motor_mount_patterns_mm),
        row("stack-mount", "stackMount", spec.stack_mount_patterns_mm),
        row(
          "camera-widths",
          "cameraWidths",
          spec.camera_widths_mm === null
            ? null
            : spec.camera_widths_mm.map((value) => `${value} mm`),
        ),
        row("format", "format", spec.frame_format),
        row(
          "weight",
          "weight",
          spec.frame_weight_grams === null ? null : `${spec.frame_weight_grams} g`,
        ),
      ]);
    }
    case "propeller": {
      const spec = (component as CatalogPropeller).specifications;

      return rows([
        row("diameter", "diameter", `${spec.diameter_inches}″`),
        row(
          "pitch",
          "pitch",
          spec.pitch_inches === null ? null : `${spec.pitch_inches}″`,
        ),
        row("blade-count", "bladeCountFull", spec.blade_count),
        row(
          "shaft-hole",
          "shaftHole",
          spec.shaft_hole_mm === null ? null : `${spec.shaft_hole_mm} mm`,
        ),
        row(
          "hub-thickness",
          "hubThickness",
          spec.hub_thickness_mm === null ? null : `${spec.hub_thickness_mm} mm`,
        ),
        row("material", "material", spec.material),
        row("mount-type", "mountType", spec.mount_type),
        row(
          "weight",
          "weight",
          spec.propeller_weight_grams === null
            ? null
            : `${spec.propeller_weight_grams} g`,
        ),
      ]);
    }
    case "motor": {
      const spec = (component as CatalogMotor).specifications;

      return rows([
        row("stator", "stator", `${spec.stator_width_mm}x${spec.stator_height_mm} mm`),
        row("kv", "kv", `${spec.kv} KV`),
        row("mount-pattern", "motorMount", `${spec.mount_pattern_mm} mm`),
        row("propeller-mount", "propellerMount", spec.propeller_mount_type),
        row("shaft-diameter", "shaftDiameter", `${spec.shaft_diameter_mm} mm`),
        row("battery-range", "batteryRange", formatCellRange(spec.min_battery_cells, spec.max_battery_cells)),
        row("weight", "weight", `${spec.motor_weight_grams} g`),
      ]);
    }
    case "battery": {
      const spec = (component as CatalogBattery).specifications;

      return rows([
        row("chemistry", "chemistry", spec.chemistry),
        row("cell-count", "cellCount", `${spec.cell_count}S`),
        row("capacity", "capacity", `${spec.capacity_mah} mAh`),
        row("continuous-discharge", "dischargeContinuous", formatDischargeRate(spec.continuous_discharge_c)),
        row("burst-discharge", "dischargeBurst", formatDischargeRate(spec.burst_discharge_c)),
        row("connector", "connector", spec.connector_type),
        row("weight", "weight", `${spec.battery_weight_grams} g`),
      ]);
    }
    case "esc": {
      const spec = (component as CatalogEsc).specifications;

      return rows([
        row("type", "type", spec.esc_type),
        row("motor-outputs", "motorOutputs", spec.motor_output_count),
        row("continuous-current", "continuousCurrent", `${spec.continuous_current_amps} A`),
        // Null burst (not published): the row is left out.
        row(
          "burst-current",
          "burstCurrent",
          spec.burst_current_amps === null ? null : `${spec.burst_current_amps} A`,
        ),
        row("battery-range", "batteryRange", formatCellRange(spec.min_battery_cells, spec.max_battery_cells)),
        row("mount-pattern", "mount", `${spec.mount_pattern_mm} mm`),
        row("firmware", "firmware", spec.firmware),
        row("power-connector", "powerConnector", spec.power_connector_type),
        row("weight", "weight", `${spec.esc_weight_grams} g`),
      ]);
    }
    case "flight-controller": {
      const spec = (component as CatalogFlightController).specifications;

      return rows([
        row("type", "type", spec.controller_type),
        row("mcu", "mcu", spec.mcu),
        row("gyro", "gyro", spec.gyro),
        row("uart-count", "uart", spec.uart_count),
        row("motor-outputs", "motorOutputs", spec.motor_output_count),
        row("battery-range", "batteryRange", formatCellRange(spec.min_battery_cells, spec.max_battery_cells)),
        row("mount-pattern", "mount", `${spec.mount_pattern_mm} mm`),
        row("firmware", "firmware", spec.firmware),
        row("osd", "osd", spec.has_osd),
        row(
          "blackbox",
          "blackboxStorage",
          spec.blackbox_storage_mb === null
            ? null
            : `${spec.blackbox_storage_mb} MB`,
        ),
        row("barometer", "barometer", spec.has_barometer),
        row("weight", "weight", `${spec.fc_weight_grams} g`),
      ]);
    }
    case "radio-receiver": {
      const spec = (component as CatalogRadioReceiver).specifications;

      return rows([
        row("type", "type", spec.receiver_type),
        row("protocol", "radioProtocol", spec.radio_protocol),
        row("frequency-band", "frequencyBand", spec.frequency_band),
        row("fc-connection", "fcConnection", spec.fc_connection),
        row("uart-required", "uartRequired", spec.uart_count_required),
        row("telemetry", "telemetry", spec.telemetry_supported),
        row("diversity", "diversity", spec.diversity_type),
        row("antenna-count", "antennaCount", spec.antenna_count),
        row("voltage-range", "voltageRange", formatVoltageRange(spec.min_input_voltage_volts, spec.max_input_voltage_volts)),
        row("failsafe", "failsafe", spec.failsafe_supported),
        row("weight", "weight", `${spec.receiver_weight_grams} g`),
      ]);
    }
    case "video-transmitter": {
      const spec = (component as CatalogVideoTransmitter).specifications;

      return rows([
        row("type", "type", spec.transmitter_type),
        row("video-system", "videoSystemFull", spec.video_system),
        row("frequency-band", "frequencyBand", spec.frequency_band),
        row("channel-count", "channelCount", spec.channel_count),
        row("battery-range", "cellRange", formatNullableCellRange(spec.min_battery_cells, spec.max_battery_cells)),
        row("max-power", "maxPowerFull", `${spec.max_output_power_mw} mW`),
        row("fc-connection", "fcConnection", spec.fc_connection),
        row("uart-required", "uartRequired", spec.uart_count_required),
        row("antenna-connector", "antennaConnector", spec.antenna_connector),
        row("pit-mode", "pitMode", spec.pit_mode_supported),
        row("microphone", "microphone", spec.microphone_supported),
        row(
          "weight",
          "weight",
          spec.vtx_weight_grams === null ? null : `${spec.vtx_weight_grams} g`,
        ),
      ]);
    }
    case "gps-module": {
      const spec = (component as CatalogGpsModule).specifications;

      return rows([
        row("type", "type", spec.module_type),
        row("fc-connection", "fcConnection", spec.fc_connection),
        row("uart-required", "uartRequired", `${spec.uart_count_required} UART`),
        row("constellations", "constellations", spec.supported_constellations),
        row(
          "update-rate",
          "updateRate",
          spec.update_rate_hz === null ? null : `${spec.update_rate_hz} Hz`,
        ),
        row(
          "accuracy",
          "accuracy",
          spec.position_accuracy_meters === null
            ? null
            : `${spec.position_accuracy_meters} m`,
        ),
        row(
          "cold-start",
          "coldStart",
          spec.cold_start_time_seconds === null
            ? null
            : `${spec.cold_start_time_seconds} s`,
        ),
        row(
          "hot-start",
          "hotStart",
          spec.hot_start_time_seconds === null
            ? null
            : `${spec.hot_start_time_seconds} s`,
        ),
        row(
          "voltage-range",
          "voltageRange",
          formatNullableVoltageRange(
            spec.min_input_voltage_volts,
            spec.max_input_voltage_volts,
          ),
        ),
        row("compass", "compass", spec.compass_supported),
        row("antenna-type", "antennaType", spec.antenna_type),
        row(
          "weight",
          "weight",
          spec.gps_weight_grams === null ? null : `${spec.gps_weight_grams} g`,
        ),
      ]);
    }
    case "buzzer": {
      const spec = (component as CatalogBuzzer).specifications;

      return rows([
        row("type", "type", spec.buzzer_type),
        row("power-source", "powerSource", spec.power_source),
        row(
          "cell-range",
          "cellRange",
          formatNullableCellRange(
            spec.min_battery_cells,
            spec.max_battery_cells,
          ),
        ),
        row("control-interface", "controlInterface", spec.control_interface),
        row("self-powered", "selfPowered", spec.self_powered),
        row(
          "backup-capacity",
          "backupCapacity",
          spec.backup_battery_capacity_mah === null
            ? null
            : `${spec.backup_battery_capacity_mah} mAh`,
        ),
        row(
          "backup-runtime",
          "backupRuntime",
          spec.backup_runtime_minutes === null
            ? null
            : `${spec.backup_runtime_minutes} min`,
        ),
        row(
          "sound-level",
          "soundLevel",
          spec.sound_level_db === null ? null : `${spec.sound_level_db} dB`,
        ),
        row("lost-model-alarm", "lostModelAlarm", spec.lost_model_alarm_supported),
        row("low-voltage-alarm", "lowVoltageAlarm", spec.low_voltage_alarm_supported),
        row("mounting-style", "mount", spec.mounting_style),
        row(
          "weight",
          "weight",
          spec.buzzer_weight_grams === null
            ? null
            : `${spec.buzzer_weight_grams} g`,
        ),
      ]);
    }
    case "fpv-camera": {
      const spec = (component as CatalogFpvCamera).specifications;

      return rows([
        row("type", "type", spec.camera_type),
        row("video-system", "videoSystemFull", spec.video_system),
        row("sensor", "sensor", spec.sensor_type),
        row("aspect-ratio", "aspectRatio", spec.aspect_ratio),
        row("resolution", "resolution", spec.video_resolution),
        row(
          "frame-rate",
          "frameRate",
          spec.frame_rate_fps === null ? null : `${spec.frame_rate_fps} fps`,
        ),
        row(
          "fov",
          "fov",
          spec.field_of_view_degrees === null
            ? null
            : `${spec.field_of_view_degrees}°`,
        ),
        row("voltage-range", "voltageRange", formatVoltageRange(spec.min_input_voltage_volts, spec.max_input_voltage_volts)),
        row("format", "format", spec.camera_format),
        row(
          "width",
          "cameraWidth",
          spec.camera_width_mm === null ? null : `${spec.camera_width_mm} mm`,
        ),
        row("low-light", "lowLight", spec.low_light_supported),
        row(
          "weight",
          "weight",
          spec.camera_weight_grams === null
            ? null
            : `${spec.camera_weight_grams} g`,
        ),
      ]);
    }
    case "video-antenna": {
      const antenna = component as CatalogVideoAntenna;
      const spec = antenna.specifications;

      return withProvenance(antenna.specificationProvenance, VIDEO_ANTENNA_ROW_FIELDS, rows([
        row("type", "type", spec.antenna_type),
        row("frequency-band", "frequencyBand", spec.frequency_band),
        shownRow("polarization", "polarization", spec.polarization),
        row("connector", "connector", spec.connector_type),
        row("gain", "gain", spec.gain_dbi === null ? null : `${spec.gain_dbi} dBi`),
        row(
          "impedance",
          "impedance",
          spec.impedance_ohms === null ? null : `${spec.impedance_ohms} Ω`,
        ),
        row("vswr", "vswr", spec.vswr),
        row(
          "max-power",
          "maxInputPower",
          spec.max_input_power_watts === null
            ? null
            : `${spec.max_input_power_watts} W`,
        ),
        row(
          "cable-length",
          "cableLength",
          spec.cable_length_mm === null ? null : `${spec.cable_length_mm} mm`,
        ),
        row(
          "antenna-length",
          "antennaLength",
          spec.antenna_length_mm === null ? null : `${spec.antenna_length_mm} mm`,
        ),
        row("mounting-style", "mount", spec.mounting_style),
        row("weather-resistant", "weatherResistant", spec.weather_resistant),
        row("weight", "weight", spec.antenna_weight_grams === null ? null : `${spec.antenna_weight_grams} g`),
      ]));
    }
    case "digital-vtx-system": {
      const spec = (component as CatalogDigitalVtxSystem).specifications;

      return rows([
        row("system-brand", "systemBrand", spec.system_brand),
        row("system-generation", "systemGeneration", spec.system_generation),
        row("includes-air-unit", "includesAirUnit", spec.includes_air_unit),
        row("includes-goggles", "includesGoggles", spec.includes_goggles),
        row("includes-antenna", "includesAntenna", spec.includes_antenna),
        row("max-resolution", "maxResolution", spec.max_resolution),
        row(
          "latency",
          "latency",
          spec.latency_ms === null ? null : `${spec.latency_ms} ms`,
        ),
        row(
          "mount-pattern",
          "mount",
          getDigitalVtxSystemMountPatterns(spec)?.map((pattern) => `${pattern} mm`) ?? null,
        ),
        row("compatible-goggles", "compatibleGoggles", spec.compatible_goggles),
        row(
          "weight",
          "weight",
          spec.weight_grams === null ? null : `${spec.weight_grams} g`,
        ),
      ]);
    }
  }
}

export function resolveBuilderComponentDetail(
  categorySlug: string,
  componentSlug: string,
  catalogs: BuilderCatalogs,
): BuilderComponentDetail | null {
  if (!isBuilderComponentRouteSlug(categorySlug) || componentSlug.trim() === "") {
    return null;
  }

  const route = getBuilderComponentRoute(categorySlug);

  if (!route) {
    return null;
  }

  const components =
    categorySlug === "esc"
      ? catalogs.escs
      : categorySlug === "flight-controller"
        ? catalogs.flightControllers
        : getCatalogComponentForRoute(categorySlug, catalogs);
  const exactComponent = components.find((item) => item.slug === componentSlug);
  const decodedComponentSlug = decodePathSegment(componentSlug);
  const component =
    exactComponent ??
    (decodedComponentSlug && decodedComponentSlug !== componentSlug
      ? components.find((item) => item.slug === decodedComponentSlug)
      : undefined);

  if (!component) {
    return null;
  }

  const bundleMembership =
    categorySlug === "esc" || categorySlug === "flight-controller"
      ? (component as CatalogEsc | CatalogFlightController).bundleMembership
      : undefined;
  const weightGrams =
    bundleMembership?.totalWeightGrams ??
    getBuilderComponentWeightGrams(categorySlug, component);
  let specificationRows =
    getBuilderComponentSpecificationRows(categorySlug, component);

  if (bundleMembership) {
    const flightController =
      categorySlug === "flight-controller"
        ? (component as CatalogFlightController)
        : catalogs.flightControllers.find(
            (candidate) => candidate.id === bundleMembership.counterpartId,
          );
    const esc =
      categorySlug === "esc"
        ? (component as CatalogEsc)
        : catalogs.escs.find(
            (candidate) => candidate.id === bundleMembership.counterpartId,
          );

    if (flightController && esc) {
      specificationRows = [
        {
          key: "bundle-total-weight",
          labelKey: "stackTotalWeight",
          value: formatBuilderWeight(bundleMembership.totalWeightGrams),
        },
        ...getBuilderComponentSpecificationRows(
          "flight-controller",
          flightController,
        ).map((item) => ({
          ...item,
          key: `fc-${item.key}`,
          groupKey: "fc" as const,
        })),
        ...getBuilderComponentSpecificationRows("esc", esc).map((item) => ({
          ...item,
          key: `esc-${item.key}`,
          groupKey: "esc" as const,
        })),
      ];
    }
  }

  return {
    categorySlug,
    displayCategorySlug: bundleMembership ? "fc-esc-stack" : categorySlug,
    categoryLabel: bundleMembership ? "Stack FC + ESC" : route.title,
    selectionRoute: route.path,
    componentId: component.id,
    componentSlug: component.slug,
    brand: component.brand,
    model: component.model,
    description: component.description ?? "",
    imageUrl: component.imageUrl,
    priceCents: component.priceCents,
    weightGrams,
    formattedWeight:
      weightGrams === null || weightGrams === undefined
        ? null
        : formatBuilderWeight(weightGrams),
    specificationRows,
  };
}

export function getBuilderComponentDetailSelectionState({
  detail,
  selection,
  catalogs,
  t,
}: {
  detail: BuilderComponentDetail;
  selection: BuilderSelectionIds;
  catalogs: BuilderCatalogs;
  t: CompatTranslator;
}): BuilderComponentDetailSelectionState {
  if (detail.categorySlug === "digital-vtx-system") {
    // No builder selection slot for digital-vtx-system — see
    // SelectableComponentRouteSlug.
    return { option: null, isSelected: false, isCompatible: false, isDisabled: true, messages: [] };
  }

  const pageState = getSelectionPageState({
    slug: detail.categorySlug,
    selection,
    catalogs,
    t,
  });
  const option =
    pageState.options.find((candidate) => candidate.component.id === detail.componentId) ??
    null;
  const messages =
    option && !option.isCompatible
      ? option.incompatibilityMessages
      : pageState.message
        ? [pageState.message]
        : [];

  return {
    option,
    isSelected: Boolean(option?.isSelected),
    isCompatible: Boolean(option?.isCompatible),
    isDisabled: Boolean(option?.isDisabled ?? true),
    messages,
  };
}
