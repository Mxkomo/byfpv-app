import type { CatalogFrame } from "@/features/catalog/frame-catalog";
import type { CatalogMotor } from "@/features/catalog/motor-catalog";
import type { CatalogPropeller } from "@/features/catalog/propeller-catalog";
import type { CatalogBattery } from "@/features/catalog/battery-catalog";
import type { CatalogVideoTransmitter } from "@/features/catalog/video-transmitter-catalog";
import type { CatalogFpvCamera } from "@/features/catalog/fpv-camera-catalog";
import type { CatalogRadioReceiver } from "@/features/catalog/radio-receiver-catalog";
import type { CatalogVideoAntenna } from "@/features/catalog/video-antenna-catalog";
import type { CatalogDigitalVtxSystem } from "@/features/catalog/digital-vtx-system-catalog";
import type { CatalogGpsModule } from "@/features/catalog/gps-module-catalog";
import type { CatalogBuzzer } from "@/features/catalog/buzzer-catalog";
import type { CatalogFlightController } from "@/features/catalog/flight-controller-catalog";
import type { CatalogEsc } from "@/features/catalog/esc-catalog";
import type { BuilderComponentRouteSlug } from "@/features/builder/builder-component-routes";
import type {
  BuilderCatalogComponent,
  SelectionPageOption,
} from "../builder-selection-adapters";
import {
  buildFilterBarFilters,
  itemMatchesFilters,
  type FieldDefinition,
} from "./component-facet-filters";
import type { FilterBarFilter } from "./filter-bar";
import type { FilterBarValues } from "./filter-bar-state";

function formatStatorSize(widthMm: number, heightMm: number) {
  return `${Math.round(widthMm)}${String(Math.round(heightMm)).padStart(2, "0")}`;
}

const FRAME_FILTER_DEFINITIONS: FieldDefinition<CatalogFrame>[] = [
  {
    kind: "chip",
    key: "frame_format",
    labelKey: "frameFormat",
    getValues: (frame) =>
      frame.specifications.frame_format
        ? [frame.specifications.frame_format]
        : [],
  },
  {
    kind: "chip",
    key: "max_prop_size",
    labelKey: "maxPropSize",
    getValues: (frame) => [String(frame.specifications.max_prop_size_inches)],
    formatValueLabel: (value) => `${value}"`,
    sortValues: (a, b) => Number(a) - Number(b),
  },
  {
    kind: "chip",
    key: "stack_mount",
    labelKey: "stackMount",
    getValues: (frame) => frame.specifications.stack_mount_patterns_mm,
  },
];

const MOTOR_FILTER_DEFINITIONS: FieldDefinition<CatalogMotor>[] = [
  {
    kind: "range",
    key: "kv",
    labelKey: "kvRange",
    unit: "KV",
    getValue: (motor) => motor.specifications.kv,
  },
  {
    kind: "chip",
    key: "stator",
    labelKey: "stator",
    getValues: (motor) => [
      formatStatorSize(
        motor.specifications.stator_width_mm,
        motor.specifications.stator_height_mm,
      ),
    ],
    sortValues: (a, b) => Number(a) - Number(b),
  },
  {
    kind: "chip",
    key: "max_battery_cells",
    labelKey: "maxBatteryCells",
    getValues: (motor) => [String(motor.specifications.max_battery_cells)],
    formatValueLabel: (value) => `${value}S`,
    sortValues: (a, b) => Number(a) - Number(b),
  },
];

const PROPELLER_FILTER_DEFINITIONS: FieldDefinition<CatalogPropeller>[] = [
  {
    kind: "chip",
    key: "diameter",
    labelKey: "diameter",
    getValues: (propeller) => [
      String(propeller.specifications.diameter_inches),
    ],
    formatValueLabel: (value) => `${value}"`,
    sortValues: (a, b) => Number(a) - Number(b),
  },
  {
    kind: "chip",
    key: "blade_count",
    labelKey: "bladeCount",
    getValues: (propeller) => [String(propeller.specifications.blade_count)],
    sortValues: (a, b) => Number(a) - Number(b),
  },
  {
    kind: "chip",
    key: "material",
    labelKey: "material",
    getValues: (propeller) => [propeller.specifications.material],
  },
];

const BATTERY_FILTER_DEFINITIONS: FieldDefinition<CatalogBattery>[] = [
  {
    kind: "chip",
    key: "cell_count",
    labelKey: "cellCount",
    getValues: (battery) => [String(battery.specifications.cell_count)],
    formatValueLabel: (value) => `${value}S`,
    sortValues: (a, b) => Number(a) - Number(b),
  },
  {
    kind: "chip",
    key: "capacity",
    labelKey: "capacity",
    getValues: (battery) => [String(battery.specifications.capacity_mah)],
    formatValueLabel: (value) => `${value} mAh`,
    sortValues: (a, b) => Number(a) - Number(b),
  },
  {
    kind: "chip",
    key: "connector",
    labelKey: "connector",
    getValues: (battery) => [battery.specifications.connector_type],
  },
];

function formatOutputPower(rawMilliwatts: string) {
  const milliwatts = Number(rawMilliwatts);

  return milliwatts >= 1000 ? `${milliwatts / 1000}W` : `${milliwatts}mW`;
}

const VIDEO_TRANSMITTER_FILTER_DEFINITIONS: FieldDefinition<CatalogVideoTransmitter>[] =
  [
    {
      kind: "chip",
      key: "max_output_power",
      labelKey: "maxOutputPower",
      getValues: (vtx) => [String(vtx.specifications.max_output_power_mw)],
      formatValueLabel: formatOutputPower,
      sortValues: (a, b) => Number(a) - Number(b),
    },
    {
      kind: "chip",
      key: "antenna_connector",
      labelKey: "antennaConnector",
      getValues: (vtx) =>
        vtx.specifications.antenna_connector
          ? [vtx.specifications.antenna_connector]
          : [],
    },
  ];

const FPV_CAMERA_FILTER_DEFINITIONS: FieldDefinition<CatalogFpvCamera>[] = [
  {
    kind: "chip",
    key: "video_system",
    labelKey: "videoSystem",
    getValues: (camera) => [camera.specifications.video_system],
  },
  {
    kind: "chip",
    key: "video_resolution",
    labelKey: "resolution",
    getValues: (camera) => [camera.specifications.video_resolution],
  },
];

const RADIO_RECEIVER_FILTER_DEFINITIONS: FieldDefinition<CatalogRadioReceiver>[] =
  [
    {
      kind: "chip",
      key: "radio_protocol",
      labelKey: "protocol",
      getValues: (receiver) => [receiver.specifications.radio_protocol],
    },
    {
      kind: "chip",
      key: "frequency_band",
      labelKey: "frequency",
      getValues: (receiver) => [receiver.specifications.frequency_band],
    },
  ];

const VIDEO_ANTENNA_FILTER_DEFINITIONS: FieldDefinition<CatalogVideoAntenna>[] =
  [
    {
      kind: "chip",
      key: "frequency_band",
      labelKey: "frequency",
      getValues: (antenna) => [antenna.specifications.frequency_band],
    },
    {
      kind: "chip",
      key: "polarization",
      labelKey: "polarization",
      getValues: (antenna) => (antenna.specifications.polarization === null ? [] : [antenna.specifications.polarization]),
    },
    {
      kind: "chip",
      key: "connector",
      labelKey: "connector",
      getValues: (antenna) => [antenna.specifications.connector_type],
    },
  ];

function formatBooleanLabel(value: string) {
  return value === "true" ? "Oui" : "Non";
}

function sortBooleanValues(a: string, b: string) {
  if (a === b) {
    return 0;
  }

  return a === "true" ? -1 : 1;
}

const GPS_MODULE_FILTER_DEFINITIONS: FieldDefinition<CatalogGpsModule>[] = [
  {
    kind: "chip",
    key: "fc_connection",
    labelKey: "protocol",
    getValues: (gpsModule) => [gpsModule.specifications.fc_connection],
  },
  {
    kind: "chip",
    key: "compass_supported",
    labelKey: "compassSupported",
    getValues: (gpsModule) => [
      String(gpsModule.specifications.compass_supported),
    ],
    formatValueLabel: formatBooleanLabel,
    sortValues: sortBooleanValues,
  },
];

const BUZZER_FILTER_DEFINITIONS: FieldDefinition<CatalogBuzzer>[] = [
  {
    kind: "chip",
    key: "buzzer_type",
    labelKey: "type",
    getValues: (buzzer) => [buzzer.specifications.buzzer_type],
  },
  {
    kind: "chip",
    key: "power_source",
    labelKey: "powerSource",
    getValues: (buzzer) => [buzzer.specifications.power_source],
  },
];

const FLIGHT_CONTROLLER_FILTER_DEFINITIONS: FieldDefinition<CatalogFlightController>[] =
  [
    {
      kind: "chip",
      key: "mcu",
      labelKey: "mcu",
      getValues: (flightController) => [flightController.specifications.mcu],
    },
    {
      kind: "chip",
      key: "gyro",
      labelKey: "gyro",
      getValues: (flightController) => [flightController.specifications.gyro],
    },
    {
      kind: "chip",
      key: "mount_pattern",
      labelKey: "mountPattern",
      getValues: (flightController) => [
        flightController.specifications.mount_pattern_mm,
      ],
    },
  ];

const ESC_FILTER_DEFINITIONS: FieldDefinition<CatalogEsc>[] = [
  {
    kind: "chip",
    key: "continuous_current",
    labelKey: "continuousCurrent",
    getValues: (esc) => [String(esc.specifications.continuous_current_amps)],
    formatValueLabel: (value) => `${value}A`,
    sortValues: (a, b) => Number(a) - Number(b),
  },
  {
    kind: "chip",
    key: "mount_pattern",
    labelKey: "mountPattern",
    getValues: (esc) => [esc.specifications.mount_pattern_mm],
  },
  {
    kind: "chip",
    key: "firmware",
    labelKey: "firmware",
    getValues: (esc) => [esc.specifications.firmware],
  },
];

const DIGITAL_VTX_SYSTEM_FILTER_DEFINITIONS: FieldDefinition<CatalogDigitalVtxSystem>[] =
  [
    {
      kind: "chip",
      key: "system_brand",
      labelKey: "systemBrand",
      getValues: (system) => [system.specifications.system_brand],
    },
    {
      kind: "chip",
      key: "max_resolution",
      labelKey: "resolution",
      getValues: (system) => [system.specifications.max_resolution],
    },
    {
      kind: "chip",
      key: "includes_goggles",
      labelKey: "includesGoggles",
      getValues: (system) => [
        String(system.specifications.includes_goggles),
      ],
      formatValueLabel: formatBooleanLabel,
      sortValues: sortBooleanValues,
    },
    {
      kind: "range",
      key: "latency_ms",
      labelKey: "latency",
      unit: "ms",
      getValue: (system) => system.specifications.latency_ms,
    },
  ];

const EMPTY_FILTER_DEFINITIONS: FieldDefinition<BuilderCatalogComponent>[] = [];

// Chaque tableau n'est lu que pour la clé de registre correspondante
// (componentType garantit le type concret), qui garantit le type concret
// réel de `component` — cast nécessaire car BuilderCatalogComponent est une
// union.
const SELECTION_FILTER_DEFINITIONS: Partial<
  Record<BuilderComponentRouteSlug, FieldDefinition<BuilderCatalogComponent>[]>
> = {
  frame:
    FRAME_FILTER_DEFINITIONS as unknown as FieldDefinition<BuilderCatalogComponent>[],
  motor:
    MOTOR_FILTER_DEFINITIONS as unknown as FieldDefinition<BuilderCatalogComponent>[],
  propeller:
    PROPELLER_FILTER_DEFINITIONS as unknown as FieldDefinition<BuilderCatalogComponent>[],
  battery:
    BATTERY_FILTER_DEFINITIONS as unknown as FieldDefinition<BuilderCatalogComponent>[],
  "video-transmitter":
    VIDEO_TRANSMITTER_FILTER_DEFINITIONS as unknown as FieldDefinition<BuilderCatalogComponent>[],
  "fpv-camera":
    FPV_CAMERA_FILTER_DEFINITIONS as unknown as FieldDefinition<BuilderCatalogComponent>[],
  "radio-receiver":
    RADIO_RECEIVER_FILTER_DEFINITIONS as unknown as FieldDefinition<BuilderCatalogComponent>[],
  "video-antenna":
    VIDEO_ANTENNA_FILTER_DEFINITIONS as unknown as FieldDefinition<BuilderCatalogComponent>[],
  "digital-vtx-system":
    DIGITAL_VTX_SYSTEM_FILTER_DEFINITIONS as unknown as FieldDefinition<BuilderCatalogComponent>[],
  "gps-module":
    GPS_MODULE_FILTER_DEFINITIONS as unknown as FieldDefinition<BuilderCatalogComponent>[],
  buzzer:
    BUZZER_FILTER_DEFINITIONS as unknown as FieldDefinition<BuilderCatalogComponent>[],
  "flight-controller":
    FLIGHT_CONTROLLER_FILTER_DEFINITIONS as unknown as FieldDefinition<BuilderCatalogComponent>[],
  esc: ESC_FILTER_DEFINITIONS as unknown as FieldDefinition<BuilderCatalogComponent>[],
};

export function getSelectionFilterDefinitions(
  componentType: BuilderComponentRouteSlug,
): FieldDefinition<BuilderCatalogComponent>[] {
  return (
    SELECTION_FILTER_DEFINITIONS[componentType] ?? EMPTY_FILTER_DEFINITIONS
  );
}

export function buildSelectionFilterBarFilters(
  definitions: FieldDefinition<BuilderCatalogComponent>[],
  options: SelectionPageOption[],
  translateLabel?: (labelKey: string) => string,
  unknownValueLabel?: string,
): FilterBarFilter[] {
  return buildFilterBarFilters(
    definitions,
    options.map((option) => option.component),
    translateLabel,
    unknownValueLabel,
  );
}

export function filterSelectionOptionsByFilterValues(
  options: SelectionPageOption[],
  definitions: FieldDefinition<BuilderCatalogComponent>[],
  values: FilterBarValues,
): SelectionPageOption[] {
  if (definitions.length === 0) {
    return options;
  }

  return options.filter((option) =>
    itemMatchesFilters(option.component, definitions, values),
  );
}
