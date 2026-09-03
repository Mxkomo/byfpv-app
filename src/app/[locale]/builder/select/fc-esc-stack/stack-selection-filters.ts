import type { CatalogFcEscStack } from "@/features/catalog/get-fc-esc-stacks";
import type { FieldDefinition } from "../component-facet-filters";

export const STACK_FILTER_DEFINITIONS: FieldDefinition<CatalogFcEscStack>[] = [
  {
    kind: "chip",
    key: "mount_pattern",
    labelKey: "mountPattern",
    getValues: (stack) => [stack.mountPatternMm],
  },
  {
    kind: "chip",
    key: "max_battery_cells",
    labelKey: "cellCount",
    getValues: (stack) => [String(stack.escSpecifications.max_battery_cells)],
    formatValueLabel: (value) => `${value}S`,
    sortValues: (a, b) => Number(a) - Number(b),
  },
];
