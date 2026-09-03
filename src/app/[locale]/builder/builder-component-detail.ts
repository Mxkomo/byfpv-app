import {
  getBuilderComponentRoute,
  isBuilderComponentRouteSlug,
  type BuilderComponentRouteSlug,
} from "../../../features/builder/builder-component-routes";
import { formatBuilderWeight } from "../../../features/builder/builder-result";
import type { CatalogBattery } from "../../../features/catalog/battery-catalog";
import type { CatalogBuzzer } from "../../../features/catalog/buzzer-catalog";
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

export type BuilderComponentSpecificationRow = {
  key: string;
  label: string;
  value: string;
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

function formatDischargeRate(value: number | null) {
  return value === null ? "Non communiqué" : `${value}C`;
}

function formatNullableCellRange(
  minCellCount: number | null,
  maxCellCount: number | null,
) {
  return minCellCount === null || maxCellCount === null
    ? "Non communiqué"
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
  label: string,
  value: string | number | boolean | Array<string | number> | null | undefined,
): BuilderComponentSpecificationRow | null {
  const formattedValue = formatBuilderComponentSpecificationValue(value);

  return formattedValue === null || formattedValue === ""
    ? null
    : { key, label, value: formattedValue };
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
        row("wheelbase", "Empattement", `${spec.wheelbase_mm} mm`),
        row("max-prop-size", "Diamètre d’hélice maximal", `${spec.max_prop_size_inches}″`),
        row("motor-mount", "Montage moteur", spec.motor_mount_patterns_mm),
        row("stack-mount", "Montage stack", spec.stack_mount_patterns_mm),
        row(
          "camera-widths",
          "Largeurs caméra",
          spec.camera_widths_mm === null
            ? null
            : spec.camera_widths_mm.map((value) => `${value} mm`),
        ),
        row("format", "Format", spec.frame_format),
        row(
          "weight",
          "Poids",
          spec.frame_weight_grams === null ? null : `${spec.frame_weight_grams} g`,
        ),
      ]);
    }
    case "propeller": {
      const spec = (component as CatalogPropeller).specifications;

      return rows([
        row("diameter", "Diamètre", `${spec.diameter_inches}″`),
        row(
          "pitch",
          "Pas",
          spec.pitch_inches === null ? null : `${spec.pitch_inches}″`,
        ),
        row("blade-count", "Nombre de pales", spec.blade_count),
        row(
          "shaft-hole",
          "Trou d’axe",
          spec.shaft_hole_mm === null ? null : `${spec.shaft_hole_mm} mm`,
        ),
        row(
          "hub-thickness",
          "Épaisseur du moyeu",
          spec.hub_thickness_mm === null ? null : `${spec.hub_thickness_mm} mm`,
        ),
        row("material", "Matériau", spec.material),
        row("mount-type", "Type de montage", spec.mount_type),
        row(
          "weight",
          "Poids",
          spec.propeller_weight_grams === null
            ? null
            : `${spec.propeller_weight_grams} g`,
        ),
      ]);
    }
    case "motor": {
      const spec = (component as CatalogMotor).specifications;

      return rows([
        row("stator", "Stator", `${spec.stator_width_mm}x${spec.stator_height_mm} mm`),
        row("kv", "KV", `${spec.kv} KV`),
        row("mount-pattern", "Montage moteur", `${spec.mount_pattern_mm} mm`),
        row("propeller-mount", "Montage hélice", spec.propeller_mount_type),
        row("shaft-diameter", "Diamètre d’axe", `${spec.shaft_diameter_mm} mm`),
        row("battery-range", "Plage batterie", formatCellRange(spec.min_battery_cells, spec.max_battery_cells)),
        row("weight", "Poids", `${spec.motor_weight_grams} g`),
      ]);
    }
    case "battery": {
      const spec = (component as CatalogBattery).specifications;

      return rows([
        row("chemistry", "Chimie", spec.chemistry),
        row("cell-count", "Cellules", `${spec.cell_count}S`),
        row("capacity", "Capacité", `${spec.capacity_mah} mAh`),
        row("continuous-discharge", "Décharge continue", formatDischargeRate(spec.continuous_discharge_c)),
        row("burst-discharge", "Décharge burst", formatDischargeRate(spec.burst_discharge_c)),
        row("connector", "Connecteur", spec.connector_type),
        row("weight", "Poids", `${spec.battery_weight_grams} g`),
      ]);
    }
    case "esc": {
      const spec = (component as CatalogEsc).specifications;

      return rows([
        row("type", "Type", spec.esc_type),
        row("motor-outputs", "Sorties moteur", spec.motor_output_count),
        row("continuous-current", "Courant continu", `${spec.continuous_current_amps} A`),
        row("burst-current", "Courant burst", `${spec.burst_current_amps} A`),
        row("battery-range", "Plage batterie", formatCellRange(spec.min_battery_cells, spec.max_battery_cells)),
        row("mount-pattern", "Montage", `${spec.mount_pattern_mm} mm`),
        row("firmware", "Firmware", spec.firmware),
        row("power-connector", "Connecteur d’alimentation", spec.power_connector_type),
        row("weight", "Poids", `${spec.esc_weight_grams} g`),
      ]);
    }
    case "flight-controller": {
      const spec = (component as CatalogFlightController).specifications;

      return rows([
        row("type", "Type", spec.controller_type),
        row("mcu", "MCU", spec.mcu),
        row("gyro", "Gyro", spec.gyro),
        row("uart-count", "UART", spec.uart_count),
        row("motor-outputs", "Sorties moteur", spec.motor_output_count),
        row("battery-range", "Plage batterie", formatCellRange(spec.min_battery_cells, spec.max_battery_cells)),
        row("mount-pattern", "Montage", `${spec.mount_pattern_mm} mm`),
        row("firmware", "Firmware", spec.firmware),
        row("osd", "OSD", spec.has_osd),
        row(
          "blackbox",
          "Stockage blackbox",
          spec.blackbox_storage_mb === null
            ? null
            : `${spec.blackbox_storage_mb} MB`,
        ),
        row("barometer", "Baromètre", spec.has_barometer),
        row("weight", "Poids", `${spec.fc_weight_grams} g`),
      ]);
    }
    case "radio-receiver": {
      const spec = (component as CatalogRadioReceiver).specifications;

      return rows([
        row("type", "Type", spec.receiver_type),
        row("protocol", "Protocole radio", spec.radio_protocol),
        row("frequency-band", "Bande de fréquence", spec.frequency_band),
        row("fc-connection", "Connexion FC", spec.fc_connection),
        row("uart-required", "UART requis", spec.uart_count_required),
        row("telemetry", "Télémétrie", spec.telemetry_supported),
        row("diversity", "Diversité", spec.diversity_type),
        row("antenna-count", "Nombre d’antennes", spec.antenna_count),
        row("voltage-range", "Plage de tension", formatVoltageRange(spec.min_input_voltage_volts, spec.max_input_voltage_volts)),
        row("failsafe", "Failsafe", spec.failsafe_supported),
        row("weight", "Poids", `${spec.receiver_weight_grams} g`),
      ]);
    }
    case "video-transmitter": {
      const spec = (component as CatalogVideoTransmitter).specifications;

      return rows([
        row("type", "Type", spec.transmitter_type),
        row("video-system", "Système vidéo", spec.video_system),
        row("frequency-band", "Bande de fréquence", spec.frequency_band),
        row("channel-count", "Canaux", spec.channel_count),
        row("battery-range", "Plage batterie", formatNullableCellRange(spec.min_battery_cells, spec.max_battery_cells)),
        row("max-power", "Puissance maximale", `${spec.max_output_power_mw} mW`),
        row("fc-connection", "Connexion FC", spec.fc_connection),
        row("uart-required", "UART requis", spec.uart_count_required),
        row("antenna-connector", "Connecteur antenne", spec.antenna_connector),
        row("pit-mode", "Pit mode", spec.pit_mode_supported),
        row("microphone", "Microphone", spec.microphone_supported),
        row(
          "weight",
          "Poids",
          spec.vtx_weight_grams === null ? null : `${spec.vtx_weight_grams} g`,
        ),
      ]);
    }
    case "gps-module": {
      const spec = (component as CatalogGpsModule).specifications;

      return rows([
        row("type", "Type", spec.module_type),
        row("fc-connection", "Connexion FC", spec.fc_connection),
        row("uart-required", "UART requis", `${spec.uart_count_required} UART`),
        row("constellations", "Constellations", spec.supported_constellations),
        row(
          "update-rate",
          "Fréquence de mise à jour",
          spec.update_rate_hz === null ? null : `${spec.update_rate_hz} Hz`,
        ),
        row(
          "accuracy",
          "Précision",
          spec.position_accuracy_meters === null
            ? null
            : `${spec.position_accuracy_meters} m`,
        ),
        row(
          "cold-start",
          "Démarrage à froid",
          spec.cold_start_time_seconds === null
            ? null
            : `${spec.cold_start_time_seconds} s`,
        ),
        row(
          "hot-start",
          "Démarrage à chaud",
          spec.hot_start_time_seconds === null
            ? null
            : `${spec.hot_start_time_seconds} s`,
        ),
        row(
          "voltage-range",
          "Plage de tension",
          formatNullableVoltageRange(
            spec.min_input_voltage_volts,
            spec.max_input_voltage_volts,
          ),
        ),
        row("compass", "Compas", spec.compass_supported),
        row("antenna-type", "Type d’antenne", spec.antenna_type),
        row(
          "weight",
          "Poids",
          spec.gps_weight_grams === null ? null : `${spec.gps_weight_grams} g`,
        ),
      ]);
    }
    case "buzzer": {
      const spec = (component as CatalogBuzzer).specifications;

      return rows([
        row("type", "Type", spec.buzzer_type),
        row("power-source", "Alimentation", spec.power_source),
        row(
          "cell-range",
          "Plage de cellules",
          formatNullableCellRange(
            spec.min_battery_cells,
            spec.max_battery_cells,
          ),
        ),
        row("control-interface", "Interface de commande", spec.control_interface),
        row("self-powered", "Alimentation autonome", spec.self_powered),
        row(
          "backup-capacity",
          "Capacité de secours",
          spec.backup_battery_capacity_mah === null
            ? null
            : `${spec.backup_battery_capacity_mah} mAh`,
        ),
        row(
          "backup-runtime",
          "Autonomie de secours",
          spec.backup_runtime_minutes === null
            ? null
            : `${spec.backup_runtime_minutes} min`,
        ),
        row(
          "sound-level",
          "Niveau sonore",
          spec.sound_level_db === null ? null : `${spec.sound_level_db} dB`,
        ),
        row("lost-model-alarm", "Alarme de modèle perdu", spec.lost_model_alarm_supported),
        row("low-voltage-alarm", "Alarme de tension basse", spec.low_voltage_alarm_supported),
        row("mounting-style", "Montage", spec.mounting_style),
        row(
          "weight",
          "Poids",
          spec.buzzer_weight_grams === null
            ? null
            : `${spec.buzzer_weight_grams} g`,
        ),
      ]);
    }
    case "fpv-camera": {
      const spec = (component as CatalogFpvCamera).specifications;

      return rows([
        row("type", "Type", spec.camera_type),
        row("video-system", "Système vidéo", spec.video_system),
        row("sensor", "Capteur", spec.sensor_type),
        row("aspect-ratio", "Ratio", spec.aspect_ratio),
        row("resolution", "Résolution", spec.video_resolution),
        row(
          "frame-rate",
          "Fréquence d’image",
          spec.frame_rate_fps === null ? null : `${spec.frame_rate_fps} fps`,
        ),
        row(
          "fov",
          "Champ de vision",
          spec.field_of_view_degrees === null
            ? null
            : `${spec.field_of_view_degrees}°`,
        ),
        row("voltage-range", "Plage de tension", formatVoltageRange(spec.min_input_voltage_volts, spec.max_input_voltage_volts)),
        row("format", "Format", spec.camera_format),
        row(
          "width",
          "Largeur",
          spec.camera_width_mm === null ? null : `${spec.camera_width_mm} mm`,
        ),
        row("low-light", "Basse lumière", spec.low_light_supported),
        row(
          "weight",
          "Poids",
          spec.camera_weight_grams === null
            ? null
            : `${spec.camera_weight_grams} g`,
        ),
      ]);
    }
    case "video-antenna": {
      const spec = (component as CatalogVideoAntenna).specifications;

      return rows([
        row("type", "Type", spec.antenna_type),
        row("frequency-band", "Bande de fréquence", spec.frequency_band),
        row("polarization", "Polarisation", spec.polarization),
        row("connector", "Connecteur", spec.connector_type),
        row("gain", "Gain", `${spec.gain_dbi} dBi`),
        row(
          "impedance",
          "Impédance",
          spec.impedance_ohms === null ? null : `${spec.impedance_ohms} Ω`,
        ),
        row("vswr", "VSWR", spec.vswr),
        row("max-power", "Puissance admissible", `${spec.max_input_power_watts} W`),
        row("cable-length", "Longueur de câble", `${spec.cable_length_mm} mm`),
        row("antenna-length", "Longueur de l’antenne", `${spec.antenna_length_mm} mm`),
        row("mounting-style", "Montage", spec.mounting_style),
        row("weather-resistant", "Résistance aux intempéries", spec.weather_resistant),
        row("weight", "Poids", `${spec.antenna_weight_grams} g`),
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
          label: "Stack — Poids total",
          value: formatBuilderWeight(bundleMembership.totalWeightGrams),
        },
        ...getBuilderComponentSpecificationRows(
          "flight-controller",
          flightController,
        ).map((item) => ({
          ...item,
          key: `fc-${item.key}`,
          label: `FC — ${item.label}`,
        })),
        ...getBuilderComponentSpecificationRows("esc", esc).map((item) => ({
          ...item,
          key: `esc-${item.key}`,
          label: `ESC — ${item.label}`,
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
}: {
  detail: BuilderComponentDetail;
  selection: BuilderSelectionIds;
  catalogs: BuilderCatalogs;
}): BuilderComponentDetailSelectionState {
  const pageState = getSelectionPageState({
    slug: detail.categorySlug,
    selection,
    catalogs,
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
