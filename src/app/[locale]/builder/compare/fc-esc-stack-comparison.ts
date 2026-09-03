import type { CatalogFcEscStack } from "../../../../features/catalog/get-fc-esc-stacks";
import { formatComponentPrice } from "../../../../features/builder/format-component-price";
import type { BuilderComponentComparisonRow } from "../builder-component-comparison";

export type FcEscStackComparisonItem = Readonly<{
  id: string;
  slug: string;
  brand: string;
  model: string;
  imageUrl: string | null;
  description: string | null;
  priceCents: number | null;
  totalWeightGrams: number;
  mountPatternMm: string;
  fcEscConnection: string;
  stackHeightMm: number | null;
  minBatteryCells: number | null;
  maxBatteryCells: number | null;
  hasCompatibleBatteryCellRange: boolean;
  flightController: {
    mcu: string;
    gyro: string;
    uartCount: number | null;
    motorOutputCount: number;
    firmware: string;
    hasOsd: boolean;
    blackboxStorageMb: number | null;
    hasBarometer: boolean;
    weightGrams: number;
  };
  esc: {
    escType: string;
    motorOutputCount: number;
    continuousCurrentAmps: number;
    burstCurrentAmps: number;
    firmware: string;
    powerConnectorType: string | null;
    weightGrams: number | null;
  };
}>;

type FcEscStackComparisonRowDefinition = Readonly<{
  key: string;
  label: string;
  getValue: (item: FcEscStackComparisonItem) => string;
}>;

const NOT_PROVIDED = "Non renseigné";

function areValuesDifferent(values: string[]) {
  return values.length > 0 && values.some((value) => value !== values[0]);
}

function formatBoolean(value: boolean) {
  return value ? "Oui" : "Non";
}

function formatBatteryCellRange(item: FcEscStackComparisonItem) {
  if (
    !item.hasCompatibleBatteryCellRange ||
    item.minBatteryCells === null ||
    item.maxBatteryCells === null
  ) {
    return "Plages FC/ESC incompatibles";
  }

  return `${item.minBatteryCells}S–${item.maxBatteryCells}S`;
}

export function mapFcEscStackComparisonItem(
  stack: CatalogFcEscStack,
): FcEscStackComparisonItem {
  const fc = stack.flightControllerSpecifications;
  const esc = stack.escSpecifications;
  const minBatteryCells = Math.max(
    fc.min_battery_cells,
    esc.min_battery_cells,
  );
  const maxBatteryCells = Math.min(
    fc.max_battery_cells,
    esc.max_battery_cells,
  );
  const hasCompatibleBatteryCellRange = minBatteryCells <= maxBatteryCells;

  return {
    id: stack.id,
    slug: stack.slug,
    brand: stack.brand,
    model: stack.model,
    imageUrl: stack.imageUrl,
    description: stack.description,
    priceCents: stack.priceCents,
    totalWeightGrams: stack.totalWeightGrams,
    mountPatternMm: stack.mountPatternMm,
    fcEscConnection: stack.fcEscConnection,
    stackHeightMm: stack.stackHeightMm,
    minBatteryCells: hasCompatibleBatteryCellRange ? minBatteryCells : null,
    maxBatteryCells: hasCompatibleBatteryCellRange ? maxBatteryCells : null,
    hasCompatibleBatteryCellRange,
    flightController: {
      mcu: fc.mcu,
      gyro: fc.gyro,
      uartCount: fc.uart_count,
      motorOutputCount: fc.motor_output_count,
      firmware: fc.firmware,
      hasOsd: fc.has_osd,
      blackboxStorageMb: fc.blackbox_storage_mb,
      hasBarometer: fc.has_barometer,
      weightGrams: fc.fc_weight_grams,
    },
    esc: {
      escType: esc.esc_type,
      motorOutputCount: esc.motor_output_count,
      continuousCurrentAmps: esc.continuous_current_amps,
      burstCurrentAmps: esc.burst_current_amps,
      firmware: esc.firmware,
      powerConnectorType: esc.power_connector_type,
      weightGrams: esc.esc_weight_grams,
    },
  };
}

export function getAvailableFcEscStackComparisonCandidates(
  stacks: CatalogFcEscStack[],
) {
  return stacks.filter(
    (stack) => stack.catalogStatus === "active" && stack.priceCents !== null,
  );
}

const FC_ESC_STACK_COMPARISON_ROWS: FcEscStackComparisonRowDefinition[] = [
  { key: "brand", label: "Marque", getValue: (item) => item.brand },
  { key: "model", label: "Modèle", getValue: (item) => item.model },
  {
    key: "price",
    label: "Prix",
    getValue: (item) =>
      item.priceCents === null
        ? NOT_PROVIDED
        : formatComponentPrice(item.priceCents),
  },
  {
    key: "total-weight",
    label: "Poids total",
    getValue: (item) => `${item.totalWeightGrams} g`,
  },
  {
    key: "mount-pattern",
    label: "Montage",
    getValue: (item) => item.mountPatternMm || NOT_PROVIDED,
  },
  {
    key: "fc-esc-connection",
    label: "Connexion FC ↔ ESC",
    getValue: (item) => item.fcEscConnection || NOT_PROVIDED,
  },
  {
    key: "stack-height",
    label: "Hauteur de stack",
    getValue: (item) =>
      item.stackHeightMm === null ? NOT_PROVIDED : `${item.stackHeightMm} mm`,
  },
  {
    key: "battery-cell-range",
    label: "Plage de cellules",
    getValue: formatBatteryCellRange,
  },
  {
    key: "fc-mcu",
    label: "FC — MCU",
    getValue: (item) => item.flightController.mcu || NOT_PROVIDED,
  },
  {
    key: "fc-gyro",
    label: "FC — Gyroscope",
    getValue: (item) => item.flightController.gyro || NOT_PROVIDED,
  },
  {
    key: "fc-uart",
    label: "FC — UART",
    getValue: (item) =>
      item.flightController.uartCount === null
        ? NOT_PROVIDED
        : String(item.flightController.uartCount),
  },
  {
    key: "fc-motor-outputs",
    label: "FC — Sorties moteurs",
    getValue: (item) => String(item.flightController.motorOutputCount),
  },
  {
    key: "fc-firmware",
    label: "FC — Firmware",
    getValue: (item) => item.flightController.firmware || NOT_PROVIDED,
  },
  {
    key: "fc-osd",
    label: "FC — OSD",
    getValue: (item) => formatBoolean(item.flightController.hasOsd),
  },
  {
    key: "fc-blackbox",
    label: "FC — Mémoire Blackbox",
    getValue: (item) =>
      item.flightController.blackboxStorageMb === null
        ? NOT_PROVIDED
        : `${item.flightController.blackboxStorageMb} MB`,
  },
  {
    key: "fc-barometer",
    label: "FC — Baromètre",
    getValue: (item) => formatBoolean(item.flightController.hasBarometer),
  },
  {
    key: "fc-weight",
    label: "FC — Poids",
    getValue: (item) => `${item.flightController.weightGrams} g`,
  },
  {
    key: "esc-type",
    label: "ESC — Type d’ESC",
    getValue: (item) => item.esc.escType || NOT_PROVIDED,
  },
  {
    key: "esc-motor-outputs",
    label: "ESC — Sorties moteurs",
    getValue: (item) => String(item.esc.motorOutputCount),
  },
  {
    key: "esc-continuous-current",
    label: "ESC — Courant continu",
    getValue: (item) => `${item.esc.continuousCurrentAmps} A`,
  },
  {
    key: "esc-burst-current",
    label: "ESC — Courant burst",
    getValue: (item) => `${item.esc.burstCurrentAmps} A`,
  },
  {
    key: "esc-firmware",
    label: "ESC — Firmware",
    getValue: (item) => item.esc.firmware || NOT_PROVIDED,
  },
  {
    key: "esc-power-connector",
    label: "ESC — Connecteur d’alimentation",
    getValue: (item) => item.esc.powerConnectorType || NOT_PROVIDED,
  },
  {
    key: "esc-weight",
    label: "ESC — Poids",
    getValue: (item) =>
      item.esc.weightGrams === null ? NOT_PROVIDED : `${item.esc.weightGrams} g`,
  },
];

export function createFcEscStackComparisonRows(
  items: FcEscStackComparisonItem[],
): BuilderComponentComparisonRow[] {
  return FC_ESC_STACK_COMPARISON_ROWS.map((definition) => {
    const values = items.map(definition.getValue);

    return {
      key: definition.key,
      label: definition.label,
      values,
      isDifferent: areValuesDifferent(values),
    };
  });
}
