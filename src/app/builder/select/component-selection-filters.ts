import type { CatalogFrame } from "@/features/catalog/frame-catalog";
import type { CatalogMotor } from "@/features/catalog/motor-catalog";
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
    label: "Format",
    getValues: (frame) =>
      frame.specifications.frame_format
        ? [frame.specifications.frame_format]
        : [],
  },
  {
    kind: "chip",
    key: "max_prop_size",
    label: "Taille hélice max",
    getValues: (frame) => [String(frame.specifications.max_prop_size_inches)],
    formatValueLabel: (value) => `${value}"`,
    sortValues: (a, b) => Number(a) - Number(b),
  },
  {
    kind: "chip",
    key: "stack_mount",
    label: "Montage stack",
    getValues: (frame) => frame.specifications.stack_mount_patterns_mm,
  },
];

const MOTOR_FILTER_DEFINITIONS: FieldDefinition<CatalogMotor>[] = [
  {
    kind: "range",
    key: "kv",
    label: "Plage KV",
    unit: "KV",
    getValue: (motor) => motor.specifications.kv,
  },
  {
    kind: "chip",
    key: "stator",
    label: "Stator",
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
    label: "Cellules max",
    getValues: (motor) => [String(motor.specifications.max_battery_cells)],
    formatValueLabel: (value) => `${value}S`,
    sortValues: (a, b) => Number(a) - Number(b),
  },
];

const EMPTY_FILTER_DEFINITIONS: FieldDefinition<BuilderCatalogComponent>[] = [];

// Chaque tableau n'est lu que pour la clé de registre correspondante
// (componentType === "frame" | "motor"), qui garantit le type concret réel
// de `component` — cast nécessaire car BuilderCatalogComponent est une union.
const SELECTION_FILTER_DEFINITIONS: Partial<
  Record<BuilderComponentRouteSlug, FieldDefinition<BuilderCatalogComponent>[]>
> = {
  frame:
    FRAME_FILTER_DEFINITIONS as unknown as FieldDefinition<BuilderCatalogComponent>[],
  motor:
    MOTOR_FILTER_DEFINITIONS as unknown as FieldDefinition<BuilderCatalogComponent>[],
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
): FilterBarFilter[] {
  return buildFilterBarFilters(
    definitions,
    options.map((option) => option.component),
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
