import type { CatalogFcEscStack } from "@/features/catalog/get-fc-esc-stacks";
import type { FieldDefinition } from "../component-facet-filters";

export const STACK_FILTER_DEFINITIONS: FieldDefinition<CatalogFcEscStack>[] = [
  {
    kind: "chip",
    key: "mount_pattern",
    label: "Montage",
    getValues: (stack) => [stack.mountPatternMm],
  },
  {
    kind: "chip",
    key: "max_battery_cells",
    label: "Cellules",
    getValues: (stack) => [String(stack.escSpecifications.max_battery_cells)],
    formatValueLabel: (value) => `${value}S`,
    sortValues: (a, b) => Number(a) - Number(b),
  },
];
