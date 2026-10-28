import type { CatalogFcEscStack } from "../../../../features/catalog/get-fc-esc-stacks";
import { formatComponentPrice } from "../../../../features/builder/format-component-price";
import type { BuilderComponentComparisonRow } from "../builder-component-comparison";
import type { CompatTranslator } from "../../../../features/compatibility/resolve-compatibility-message";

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
    burstCurrentAmps: number | null;
    firmware: string;
    powerConnectorType: string | null;
    weightGrams: number | null;
  };
}>;

type FcEscStackComparisonRowDefinition = Readonly<{
  key: string;
  getValue: (
    item: FcEscStackComparisonItem,
    t: CompatTranslator,
    locale: string,
  ) => string;
}>;

function areValuesDifferent(values: string[]) {
  return values.length > 0 && values.some((value) => value !== values[0]);
}

function formatBoolean(value: boolean, t: CompatTranslator) {
  return value ? t("Builder.filters.yes") : t("Builder.filters.no");
}

function formatBatteryCellRange(
  item: FcEscStackComparisonItem,
  t: CompatTranslator,
) {
  if (
    !item.hasCompatibleBatteryCellRange ||
    item.minBatteryCells === null ||
    item.maxBatteryCells === null
  ) {
    return t("Builder.compare.incompatibleCellRanges");
  }

  return `${item.minBatteryCells}S–${item.maxBatteryCells}S`;
}

export function mapFcEscStackComparisonItem(
  stack: CatalogFcEscStack,
): FcEscStackComparisonItem {
  const fc = stack.flightControllerSpecifications;
  const esc = stack.escSpecifications;
  const minBatteryCells = Math.max(fc.min_battery_cells, esc.min_battery_cells);
  const maxBatteryCells = Math.min(fc.max_battery_cells, esc.max_battery_cells);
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
  { key: "brand", getValue: (item) => item.brand },
  { key: "model", getValue: (item) => item.model },
  {
    key: "price",
    getValue: (item, t, locale) =>
      item.priceCents === null
        ? t("Builder.filters.unknownValue")
        : formatComponentPrice(item.priceCents, locale),
  },
  {
    key: "total-weight",
    getValue: (item) => `${item.totalWeightGrams} g`,
  },
  {
    key: "mount-pattern",
    getValue: (item, t) =>
      item.mountPatternMm || t("Builder.filters.unknownValue"),
  },
  {
    key: "fc-esc-connection",
    getValue: (item, t) =>
      item.fcEscConnection || t("Builder.filters.unknownValue"),
  },
  {
    key: "stack-height",
    getValue: (item, t) =>
      item.stackHeightMm === null
        ? t("Builder.filters.unknownValue")
        : `${item.stackHeightMm} mm`,
  },
  {
    key: "battery-cell-range",
    getValue: formatBatteryCellRange,
  },
  {
    key: "fc-mcu",
    getValue: (item, t) =>
      item.flightController.mcu || t("Builder.filters.unknownValue"),
  },
  {
    key: "fc-gyro",
    getValue: (item, t) =>
      item.flightController.gyro || t("Builder.filters.unknownValue"),
  },
  {
    key: "fc-uart",
    getValue: (item, t) =>
      item.flightController.uartCount === null
        ? t("Builder.filters.unknownValue")
        : String(item.flightController.uartCount),
  },
  {
    key: "fc-motor-outputs",
    getValue: (item) => String(item.flightController.motorOutputCount),
  },
  {
    key: "fc-firmware",
    getValue: (item, t) =>
      item.flightController.firmware || t("Builder.filters.unknownValue"),
  },
  {
    key: "fc-osd",
    getValue: (item, t) => formatBoolean(item.flightController.hasOsd, t),
  },
  {
    key: "fc-blackbox",
    getValue: (item, t) =>
      item.flightController.blackboxStorageMb === null
        ? t("Builder.filters.unknownValue")
        : `${item.flightController.blackboxStorageMb} MB`,
  },
  {
    key: "fc-barometer",
    getValue: (item, t) => formatBoolean(item.flightController.hasBarometer, t),
  },
  {
    key: "fc-weight",
    getValue: (item) => `${item.flightController.weightGrams} g`,
  },
  {
    key: "esc-type",
    getValue: (item, t) =>
      item.esc.escType || t("Builder.filters.unknownValue"),
  },
  {
    key: "esc-motor-outputs",
    getValue: (item) => String(item.esc.motorOutputCount),
  },
  {
    key: "esc-continuous-current",
    getValue: (item) => `${item.esc.continuousCurrentAmps} A`,
  },
  {
    key: "esc-burst-current",
    getValue: (item) =>
      item.esc.burstCurrentAmps === null ? "—" : `${item.esc.burstCurrentAmps} A`,
  },
  {
    key: "esc-firmware",
    getValue: (item, t) =>
      item.esc.firmware || t("Builder.filters.unknownValue"),
  },
  {
    key: "esc-power-connector",
    getValue: (item, t) =>
      item.esc.powerConnectorType || t("Builder.filters.unknownValue"),
  },
  {
    key: "esc-weight",
    getValue: (item, t) =>
      item.esc.weightGrams === null
        ? t("Builder.filters.unknownValue")
        : `${item.esc.weightGrams} g`,
  },
];

const FC_ESC_STACK_COMPARISON_ROW_LABEL_KEYS: Record<string, string> = {
  brand: "brand",
  model: "model",
  price: "price",
  "total-weight": "totalWeight",
  "mount-pattern": "mountPattern",
  "fc-esc-connection": "fcEscConnection",
  "stack-height": "stackHeight",
  "battery-cell-range": "batteryCellRange",
  "fc-mcu": "fcMcu",
  "fc-gyro": "fcGyro",
  "fc-uart": "fcUart",
  "fc-motor-outputs": "fcMotorOutputs",
  "fc-firmware": "fcFirmware",
  "fc-osd": "fcOsd",
  "fc-blackbox": "fcBlackbox",
  "fc-barometer": "fcBarometer",
  "fc-weight": "fcWeight",
  "esc-type": "escType",
  "esc-motor-outputs": "escMotorOutputs",
  "esc-continuous-current": "escContinuousCurrent",
  "esc-burst-current": "escBurstCurrent",
  "esc-firmware": "escFirmware",
  "esc-power-connector": "escPowerConnector",
  "esc-weight": "escWeight",
};

export function createFcEscStackComparisonRows(
  items: FcEscStackComparisonItem[],
  t: CompatTranslator,
  locale: string,
): BuilderComponentComparisonRow[] {
  return FC_ESC_STACK_COMPARISON_ROWS.map((definition) => {
    const values = items.map((item) => definition.getValue(item, t, locale));

    return {
      key: definition.key,
      label: t(
        `Builder.compare.stackRows.${FC_ESC_STACK_COMPARISON_ROW_LABEL_KEYS[definition.key]}`,
      ),
      values,
      isDifferent: areValuesDifferent(values),
    };
  });
}
