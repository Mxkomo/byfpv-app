// Filtres utiles par catégorie (docs/filters-redesign-2026-11-02.md). Les
// clés d'URL reprennent celles des anciennes pages de sélection quand le
// sens est le même, pour que les liens existants restent valides.
import type { CatalogBattery } from "@/features/catalog/battery-catalog";
import type { CatalogBuzzer } from "@/features/catalog/buzzer-catalog";
import type { CatalogDigitalVtxSystem } from "@/features/catalog/digital-vtx-system-catalog";
import type { CatalogEsc } from "@/features/catalog/esc-catalog";
import type { CatalogFcEscStack } from "@/features/catalog/get-fc-esc-stacks";
import type { CatalogFlightController } from "@/features/catalog/flight-controller-catalog";
import type { CatalogFpvCamera } from "@/features/catalog/fpv-camera-catalog";
import type { CatalogFrame } from "@/features/catalog/frame-catalog";
import type { CatalogGpsModule } from "@/features/catalog/gps-module-catalog";
import type { CatalogMotor } from "@/features/catalog/motor-catalog";
import type { CatalogPropeller } from "@/features/catalog/propeller-catalog";
import type { CatalogRadioReceiver } from "@/features/catalog/radio-receiver-catalog";
import type { CatalogVideoAntenna } from "@/features/catalog/video-antenna-catalog";
import type { CatalogVideoTransmitter } from "@/features/catalog/video-transmitter-catalog";
import type { BuilderComponentRouteSlug } from "@/features/builder/builder-component-routes";
import type {
  ChoiceFilterDefinition,
  FilterDefinition,
  FilterEntryBase,
  FilterLabelContext,
  RangeFilterDefinition,
  ToggleFilterDefinition,
} from "./catalog-filter-engine";
import {
  antennaLengthBin,
  ANTENNA_LENGTH_BINS,
  batteryCellsInRange,
  normalizeConnector,
  normalizeFcConnection,
  normalizeFrequencyBands,
  normalizeGyros,
  normalizeMcu,
  normalizeMountPattern,
  normalizePolarizations,
  normalizePropellerMaterial,
  normalizeVideoResolution,
  normalizeVideoSystems,
  parseFrequencyBandValue,
} from "./facet-values";

export type CatalogFilterEntry<C> = FilterEntryBase & { component: C };

type Definition<C> = FilterDefinition<CatalogFilterEntry<C>>;
type Choice<C> = ChoiceFilterDefinition<CatalogFilterEntry<C>>;

const numberFormat = (value: number, { locale }: FilterLabelContext) =>
  new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(value);

const numeric = (first: string, second: string) => Number(first) - Number(second);

function numberWithUnit(unit: string) {
  return (value: string, context: FilterLabelContext) => `${numberFormat(Number(value), context)}${unit}`;
}

const formatBoolean = (value: string, { t }: FilterLabelContext) =>
  t(value === "true" ? "values.yes" : "values.no");
const compareBoolean = (first: string, second: string) => Number(second === "true") - Number(first === "true");

const formatFrequencyBand = (value: string, context: FilterLabelContext) => {
  const band = parseFrequencyBandValue(value);
  return band ? `${numberFormat(band.value, context)} ${band.unit}` : value;
};
const compareFrequencyBand = (first: string, second: string) => {
  const ghz = (value: string) => {
    const band = parseFrequencyBandValue(value);
    return band ? (band.unit === "MHz" ? band.value / 1000 : band.value) : Number.POSITIVE_INFINITY;
  };
  return ghz(first) - ghz(second);
};

function frequencyBandFilter<C>(getRaw: (component: C) => string | null): Choice<C> {
  return {
    kind: "choice",
    key: "frequency_band",
    labelKey: "frequency",
    getValues: ({ component }) => normalizeFrequencyBands(getRaw(component)),
    formatValue: formatFrequencyBand,
    compareValues: compareFrequencyBand,
    normalizeUrlValue: normalizeFrequencyBands,
  };
}

function batteryCellsFilter<C>(getRange: (component: C) => [number | null | undefined, number | null | undefined]): Choice<C> {
  return {
    kind: "choice",
    key: "cells",
    labelKey: "supportedCells",
    getValues: ({ component }) => batteryCellsInRange(...getRange(component)),
    formatValue: (value) => `${value}S`,
    compareValues: numeric,
  };
}

function mountPatternFilter<C>(key: string, labelKey: string, getRaw: (component: C) => readonly (string | null | undefined)[]): Choice<C> {
  return {
    kind: "choice",
    key,
    labelKey,
    getValues: ({ component }) => [...new Set(getRaw(component).flatMap(normalizeMountPattern))],
    normalizeUrlValue: (raw) => normalizeMountPattern(raw),
  };
}

/** Prix, marque, offre disponible : communs à toutes les catégories. */
function commonFilters<C extends { brand: string }>(): Definition<C>[] {
  const price: RangeFilterDefinition<CatalogFilterEntry<C>> = {
    kind: "range",
    key: "price",
    labelKey: "price",
    unit: "currency",
    step: 1,
    getValue: (entry) => (entry.priceCents === null ? null : entry.priceCents / 100),
  };
  const brand: Choice<C> = {
    kind: "choice",
    key: "brand",
    labelKey: "brand",
    getValues: ({ component }) => [component.brand],
    maxVisibleOptions: 6,
    collapsedByDefault: true,
  };
  const offer: ToggleFilterDefinition<CatalogFilterEntry<C>> = {
    kind: "toggle",
    key: "offer",
    labelKey: "withOffer",
    hintKey: "withOfferHint",
    test: (entry) => entry.hasOffer,
  };
  return [price, brand, offer];
}

const FRAME_FILTERS: Definition<CatalogFrame>[] = [
  {
    kind: "choice",
    key: "max_prop_size",
    labelKey: "maxPropSize",
    getValues: ({ component }) => [String(component.specifications.max_prop_size_inches)],
    formatValue: numberWithUnit("″"),
    compareValues: numeric,
  },
  {
    kind: "choice",
    key: "frame_format",
    labelKey: "frameFormat",
    getValues: ({ component }) => (component.specifications.frame_format ? [component.specifications.frame_format] : []),
  },
  mountPatternFilter<CatalogFrame>("stack_mount", "stackMount", (frame) => frame.specifications.stack_mount_patterns_mm),
  mountPatternFilter<CatalogFrame>("vtx_mount", "digitalVtxMount", (frame) => frame.specifications.digital_vtx_mount_patterns_mm ?? []),
  ...commonFilters<CatalogFrame>(),
];

const MOTOR_FILTERS: Definition<CatalogMotor>[] = [
  { kind: "range", key: "kv", labelKey: "kv", unit: "KV", step: 50, getValue: ({ component }) => component.specifications.kv },
  {
    kind: "choice",
    key: "stator",
    labelKey: "stator",
    getValues: ({ component }) => [
      `${Math.round(component.specifications.stator_width_mm)}${String(Math.round(component.specifications.stator_height_mm)).padStart(2, "0")}`,
    ],
    compareValues: numeric,
  },
  batteryCellsFilter<CatalogMotor>((motor) => [motor.specifications.min_battery_cells, motor.specifications.max_battery_cells]),
  mountPatternFilter<CatalogMotor>("mount_pattern", "motorMount", (motor) => [motor.specifications.mount_pattern_mm]),
  ...commonFilters<CatalogMotor>(),
];

const PROPELLER_FILTERS: Definition<CatalogPropeller>[] = [
  {
    kind: "choice",
    key: "diameter",
    labelKey: "diameter",
    getValues: ({ component }) => [String(component.specifications.diameter_inches)],
    formatValue: numberWithUnit("″"),
    compareValues: numeric,
  },
  {
    kind: "choice",
    key: "pitch",
    labelKey: "pitch",
    getValues: ({ component }) => (component.specifications.pitch_inches === null ? [] : [String(component.specifications.pitch_inches)]),
    formatValue: numberWithUnit("″"),
    compareValues: numeric,
  },
  {
    kind: "choice",
    key: "blade_count",
    labelKey: "bladeCount",
    getValues: ({ component }) => [String(component.specifications.blade_count)],
    compareValues: numeric,
  },
  {
    kind: "choice",
    key: "material",
    labelKey: "material",
    getValues: ({ component }) => normalizePropellerMaterial(component.specifications.material),
    normalizeUrlValue: normalizePropellerMaterial,
  },
  ...commonFilters<CatalogPropeller>(),
];

const BATTERY_FILTERS: Definition<CatalogBattery>[] = [
  {
    kind: "choice",
    key: "cell_count",
    labelKey: "cellCount",
    getValues: ({ component }) => [String(component.specifications.cell_count)],
    formatValue: (value) => `${value}S`,
    compareValues: numeric,
  },
  {
    kind: "range",
    key: "capacity",
    labelKey: "capacity",
    unit: "mAh",
    step: 50,
    getValue: ({ component }) => component.specifications.capacity_mah,
  },
  {
    kind: "choice",
    key: "connector",
    labelKey: "connector",
    getValues: ({ component }) => normalizeConnector(component.specifications.connector_type),
  },
  ...commonFilters<CatalogBattery>(),
];

const ESC_FILTERS: Definition<CatalogEsc>[] = [
  {
    kind: "choice",
    key: "continuous_current",
    labelKey: "continuousCurrent",
    getValues: ({ component }) => [String(component.specifications.continuous_current_amps)],
    formatValue: (value, context) => `${numberFormat(Number(value), context)} A`,
    compareValues: numeric,
  },
  batteryCellsFilter<CatalogEsc>((esc) => [esc.specifications.min_battery_cells, esc.specifications.max_battery_cells]),
  mountPatternFilter<CatalogEsc>("mount_pattern", "mountPattern", (esc) => [esc.specifications.mount_pattern_mm]),
  {
    kind: "choice",
    key: "firmware",
    labelKey: "firmware",
    getValues: ({ component }) => [component.specifications.firmware],
  },
  ...commonFilters<CatalogEsc>(),
];

const FLIGHT_CONTROLLER_FILTERS: Definition<CatalogFlightController>[] = [
  {
    kind: "choice",
    key: "mcu",
    labelKey: "mcu",
    getValues: ({ component }) => normalizeMcu(component.specifications.mcu),
    normalizeUrlValue: normalizeMcu,
  },
  {
    kind: "choice",
    key: "gyro",
    labelKey: "gyro",
    getValues: ({ component }) => normalizeGyros(component.specifications.gyro),
    normalizeUrlValue: normalizeGyros,
  },
  mountPatternFilter<CatalogFlightController>("mount_pattern", "mountPattern", (fc) => [fc.specifications.mount_pattern_mm]),
  batteryCellsFilter<CatalogFlightController>((fc) => [fc.specifications.min_battery_cells, fc.specifications.max_battery_cells]),
  ...commonFilters<CatalogFlightController>(),
];

const RADIO_RECEIVER_FILTERS: Definition<CatalogRadioReceiver>[] = [
  {
    kind: "choice",
    key: "radio_protocol",
    labelKey: "protocol",
    getValues: ({ component }) => [component.specifications.radio_protocol],
  },
  frequencyBandFilter<CatalogRadioReceiver>((receiver) => receiver.specifications.frequency_band),
  ...commonFilters<CatalogRadioReceiver>(),
];

const VIDEO_TRANSMITTER_FILTERS: Definition<CatalogVideoTransmitter>[] = [
  {
    kind: "choice",
    key: "max_output_power",
    labelKey: "maxOutputPower",
    getValues: ({ component }) => [String(component.specifications.max_output_power_mw)],
    formatValue: (value, context) =>
      Number(value) >= 1000 ? `${numberFormat(Number(value) / 1000, context)} W` : `${value} mW`,
    compareValues: numeric,
  },
  {
    kind: "choice",
    key: "antenna_connector",
    labelKey: "antennaConnector",
    getValues: ({ component }) => normalizeConnector(component.specifications.antenna_connector),
  },
  {
    kind: "choice",
    key: "video_system",
    labelKey: "videoSystem",
    getValues: ({ component }) => normalizeVideoSystems(component.specifications.video_system),
    normalizeUrlValue: normalizeVideoSystems,
  },
  batteryCellsFilter<CatalogVideoTransmitter>((vtx) => [vtx.specifications.min_battery_cells, vtx.specifications.max_battery_cells]),
  ...commonFilters<CatalogVideoTransmitter>(),
];

const FPV_CAMERA_FILTERS: Definition<CatalogFpvCamera>[] = [
  {
    kind: "choice",
    key: "video_system",
    labelKey: "videoSystem",
    getValues: ({ component }) => normalizeVideoSystems(component.specifications.video_system),
    normalizeUrlValue: normalizeVideoSystems,
  },
  {
    kind: "choice",
    key: "video_resolution",
    labelKey: "resolution",
    getValues: ({ component }) => normalizeVideoResolution(component.specifications.video_resolution),
    normalizeUrlValue: normalizeVideoResolution,
  },
  ...commonFilters<CatalogFpvCamera>(),
];

const VIDEO_ANTENNA_FILTERS: Definition<CatalogVideoAntenna>[] = [
  frequencyBandFilter<CatalogVideoAntenna>((antenna) => antenna.specifications.frequency_band),
  {
    kind: "choice",
    key: "connector",
    labelKey: "connector",
    getValues: ({ component }) => normalizeConnector(component.specifications.connector_type),
  },
  {
    kind: "choice",
    key: "polarization",
    labelKey: "polarization",
    getValues: ({ component }) => normalizePolarizations(component.specifications.polarization),
    formatValue: (value, { t }) => (value === "Linear" ? t("values.linear") : value),
    normalizeUrlValue: normalizePolarizations,
  },
  {
    kind: "choice",
    key: "length",
    labelKey: "antennaLength",
    getValues: ({ component }) => antennaLengthBin(component.specifications.antenna_length_mm),
    formatValue: (value, { t }) =>
      t(`values.antennaLength.${value}`, {
        short: ANTENNA_LENGTH_BINS[0].maxMm,
        medium: ANTENNA_LENGTH_BINS[1].maxMm,
      }),
    compareValues: (first, second) =>
      ANTENNA_LENGTH_BINS.findIndex((bin) => bin.value === first) -
      ANTENNA_LENGTH_BINS.findIndex((bin) => bin.value === second),
    collapsedByDefault: true,
  },
  ...commonFilters<CatalogVideoAntenna>(),
];

const GPS_MODULE_FILTERS: Definition<CatalogGpsModule>[] = [
  {
    kind: "choice",
    key: "fc_connection",
    labelKey: "protocol",
    getValues: ({ component }) => normalizeFcConnection(component.specifications.fc_connection),
    normalizeUrlValue: normalizeFcConnection,
  },
  {
    kind: "choice",
    key: "compass_supported",
    labelKey: "compassSupported",
    getValues: ({ component }) => [String(component.specifications.compass_supported)],
    formatValue: formatBoolean,
    compareValues: compareBoolean,
  },
  ...commonFilters<CatalogGpsModule>(),
];

const BUZZER_FILTERS: Definition<CatalogBuzzer>[] = [
  {
    kind: "choice",
    key: "buzzer_type",
    labelKey: "type",
    getValues: ({ component }) => [component.specifications.buzzer_type],
  },
  {
    kind: "choice",
    key: "power_source",
    labelKey: "powerSource",
    getValues: ({ component }) => [component.specifications.power_source],
  },
  ...commonFilters<CatalogBuzzer>(),
];

const DIGITAL_VTX_SYSTEM_FILTERS: Definition<CatalogDigitalVtxSystem>[] = [
  {
    kind: "choice",
    key: "system_brand",
    labelKey: "systemBrand",
    getValues: ({ component }) => [component.specifications.system_brand],
  },
  {
    kind: "choice",
    key: "max_resolution",
    labelKey: "resolution",
    getValues: ({ component }) => [component.specifications.max_resolution],
  },
  {
    kind: "choice",
    key: "includes_goggles",
    labelKey: "includesGoggles",
    getValues: ({ component }) => [String(component.specifications.includes_goggles)],
    formatValue: formatBoolean,
    compareValues: compareBoolean,
  },
  {
    kind: "range",
    key: "latency_ms",
    labelKey: "latency",
    unit: "ms",
    step: 1,
    getValue: ({ component }) => component.specifications.latency_ms,
  },
  ...commonFilters<CatalogDigitalVtxSystem>(),
];

export const FC_ESC_STACK_FILTERS: Definition<CatalogFcEscStack>[] = [
  mountPatternFilter<CatalogFcEscStack>("mount_pattern", "mountPattern", (stack) => [stack.mountPatternMm]),
  batteryCellsFilter<CatalogFcEscStack>((stack) => [stack.escSpecifications.min_battery_cells, stack.escSpecifications.max_battery_cells]),
  {
    kind: "choice",
    key: "continuous_current",
    labelKey: "continuousCurrent",
    getValues: ({ component }) => [String(component.escSpecifications.continuous_current_amps)],
    formatValue: (value, context) => `${numberFormat(Number(value), context)} A`,
    compareValues: numeric,
  },
  {
    kind: "choice",
    key: "mcu",
    labelKey: "mcu",
    getValues: ({ component }) => normalizeMcu(component.flightControllerSpecifications.mcu),
    normalizeUrlValue: normalizeMcu,
  },
  ...commonFilters<CatalogFcEscStack>(),
];

type AnyCatalogComponent = FilterEntryBase["component"];

/** Ancienne clé d'URL -> clé actuelle, par catégorie. */
export const LEGACY_FILTER_URL_KEYS: Partial<Record<BuilderComponentRouteSlug | "fc-esc-stack", Record<string, string>>> = {
  motor: { max_battery_cells: "cells" },
  "fc-esc-stack": { max_battery_cells: "cells" },
};

const DEFINITIONS: Record<BuilderComponentRouteSlug, Definition<AnyCatalogComponent>[]> = {
  // Chaque tableau n'est lu que pour sa catégorie, dont les fiches ont le
  // type concret attendu : cast nécessaire, le registre étant hétérogène.
  frame: FRAME_FILTERS as unknown as Definition<AnyCatalogComponent>[],
  motor: MOTOR_FILTERS as unknown as Definition<AnyCatalogComponent>[],
  propeller: PROPELLER_FILTERS as unknown as Definition<AnyCatalogComponent>[],
  battery: BATTERY_FILTERS as unknown as Definition<AnyCatalogComponent>[],
  esc: ESC_FILTERS as unknown as Definition<AnyCatalogComponent>[],
  "flight-controller": FLIGHT_CONTROLLER_FILTERS as unknown as Definition<AnyCatalogComponent>[],
  "radio-receiver": RADIO_RECEIVER_FILTERS as unknown as Definition<AnyCatalogComponent>[],
  "video-transmitter": VIDEO_TRANSMITTER_FILTERS as unknown as Definition<AnyCatalogComponent>[],
  "fpv-camera": FPV_CAMERA_FILTERS as unknown as Definition<AnyCatalogComponent>[],
  "video-antenna": VIDEO_ANTENNA_FILTERS as unknown as Definition<AnyCatalogComponent>[],
  "gps-module": GPS_MODULE_FILTERS as unknown as Definition<AnyCatalogComponent>[],
  buzzer: BUZZER_FILTERS as unknown as Definition<AnyCatalogComponent>[],
  "digital-vtx-system": DIGITAL_VTX_SYSTEM_FILTERS as unknown as Definition<AnyCatalogComponent>[],
};

export function getCategoryFilterDefinitions(category: BuilderComponentRouteSlug) {
  return DEFINITIONS[category] ?? [];
}
