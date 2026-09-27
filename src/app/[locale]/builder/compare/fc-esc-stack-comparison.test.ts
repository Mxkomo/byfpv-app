import { describe, expect, it } from "vitest";
import type { CatalogFcEscStack } from "../../../../features/catalog/get-fc-esc-stacks";
import {
  testEnglishCompatTranslator,
  testFrenchCompatTranslator,
} from "../../../../features/compatibility/test-compat-translator";
import {
  createFcEscStackComparisonRows,
  getAvailableFcEscStackComparisonCandidates,
  mapFcEscStackComparisonItem,
} from "./fc-esc-stack-comparison";

const coreStack: CatalogFcEscStack = {
  id: "44444444-4444-4444-8444-444444444444",
  brand: "ByFPV Test Lab",
  model: "Core F7 55A Stack",
  slug: "byfpv-test-lab-core-f7-55a-stack",
  description: "Stack 30.5x30.5 de référence.",
  imageUrl: null,
  mountPatternMm: "30.5x30.5",
  fcEscConnection: "board-to-board",
  stackHeightMm: 14,
  totalWeightGrams: 25,
  priceCents: 9_490,
  market: "FR",
  catalogStatus: "active",
  flightControllerSpecifications: {
    controller_type: "Standalone FC",
    mcu: "F7",
    gyro: "ICM42688P",
    uart_count: 5,
    motor_output_count: 4,
    min_battery_cells: 3,
    max_battery_cells: 6,
    mount_pattern_mm: "30.5x30.5",
    firmware: "Betaflight",
    has_osd: true,
    blackbox_storage_mb: 16,
    has_barometer: false,
    fc_weight_grams: 8,
  },
  escSpecifications: {
    esc_type: "4-in-1",
    motor_output_count: 4,
    continuous_current_amps: 55,
    burst_current_amps: 65,
    min_battery_cells: 3,
    max_battery_cells: 6,
    mount_pattern_mm: "30.5x30.5",
    firmware: "AM32",
    power_connector_type: "XT60",
    esc_weight_grams: 17,
  },
};

const miniStack: CatalogFcEscStack = {
  ...coreStack,
  id: "55555555-5555-4555-8555-555555555555",
  model: "Mini F7 45A Stack",
  slug: "byfpv-test-lab-mini-f7-45a-stack",
  mountPatternMm: "20x20",
  stackHeightMm: 12,
  totalWeightGrams: 22,
  priceCents: 7_990,
  flightControllerSpecifications: {
    ...coreStack.flightControllerSpecifications,
    mount_pattern_mm: "20x20",
  },
  escSpecifications: {
    ...coreStack.escSpecifications,
    continuous_current_amps: 45,
    burst_current_amps: 55,
    mount_pattern_mm: "20x20",
    esc_weight_grams: 14,
  },
};

function valuesByLabel(items: CatalogFcEscStack[]) {
  return new Map(
    createFcEscStackComparisonRows(
      items.map(mapFcEscStackComparisonItem),
      testFrenchCompatTranslator, "fr",
    ).map((row) => [row.label, row]),
  );
}

describe("read model du comparateur FC + ESC Stack", () => {
  it("mappe sans projection synthétique toutes les données du bundle, du FC et de l’ESC", () => {
    const item = mapFcEscStackComparisonItem(coreStack);

    expect(item).toEqual({
      id: coreStack.id,
      slug: coreStack.slug,
      brand: "ByFPV Test Lab",
      model: "Core F7 55A Stack",
      imageUrl: null,
      description: "Stack 30.5x30.5 de référence.",
      priceCents: 9_490,
      totalWeightGrams: 25,
      mountPatternMm: "30.5x30.5",
      fcEscConnection: "board-to-board",
      stackHeightMm: 14,
      minBatteryCells: 3,
      maxBatteryCells: 6,
      hasCompatibleBatteryCellRange: true,
      flightController: {
        mcu: "F7",
        gyro: "ICM42688P",
        uartCount: 5,
        motorOutputCount: 4,
        firmware: "Betaflight",
        hasOsd: true,
        blackboxStorageMb: 16,
        hasBarometer: false,
        weightGrams: 8,
      },
      esc: {
        escType: "4-in-1",
        motorOutputCount: 4,
        continuousCurrentAmps: 55,
        burstCurrentAmps: 65,
        firmware: "AM32",
        powerConnectorType: "XT60",
        weightGrams: 17,
      },
    });
  });

  it("calcule l’intersection réelle des plages de cellules", () => {
    const item = mapFcEscStackComparisonItem({
      ...coreStack,
      flightControllerSpecifications: {
        ...coreStack.flightControllerSpecifications,
        min_battery_cells: 2,
        max_battery_cells: 5,
      },
      escSpecifications: {
        ...coreStack.escSpecifications,
        min_battery_cells: 4,
        max_battery_cells: 6,
      },
    });

    expect(item.minBatteryCells).toBe(4);
    expect(item.maxBatteryCells).toBe(5);
    expect(item.hasCompatibleBatteryCellRange).toBe(true);
  });

  it("expose explicitement une intersection FC/ESC vide", () => {
    const item = mapFcEscStackComparisonItem({
      ...coreStack,
      flightControllerSpecifications: {
        ...coreStack.flightControllerSpecifications,
        min_battery_cells: 3,
        max_battery_cells: 4,
      },
      escSpecifications: {
        ...coreStack.escSpecifications,
        min_battery_cells: 5,
        max_battery_cells: 6,
      },
    });
    const rows = createFcEscStackComparisonRows(
      [item],
      testFrenchCompatTranslator, "fr",
    );

    expect(item.minBatteryCells).toBeNull();
    expect(item.maxBatteryCells).toBeNull();
    expect(item.hasCompatibleBatteryCellRange).toBe(false);
    expect(
      rows.find((row) => row.label === "Plage de cellules")?.values,
    ).toEqual(["Plages FC/ESC incompatibles"]);
  });

  it("affiche les valeurs optionnelles absentes sans masquer les autres données", () => {
    const rows = valuesByLabel([
      { ...coreStack, priceCents: null, stackHeightMm: null },
    ]);

    expect(rows.get("Prix")?.values).toEqual(["Non renseigné"]);
    expect(rows.get("Hauteur de stack")?.values).toEqual(["Non renseigné"]);
    expect(rows.get("Poids total")?.values).toEqual(["25 g"]);
  });

  it("produit toutes les lignes, unités, booléens et différences attendus", () => {
    const rows = valuesByLabel([coreStack, miniStack]);
    const labels = [...rows.keys()];

    expect(labels).toEqual([
      "Marque",
      "Modèle",
      "Prix",
      "Poids total",
      "Montage",
      "Connexion FC ↔ ESC",
      "Hauteur de stack",
      "Plage de cellules",
      "FC — MCU",
      "FC — Gyroscope",
      "FC — UART",
      "FC — Sorties moteurs",
      "FC — Firmware",
      "FC — OSD",
      "FC — Mémoire Blackbox",
      "FC — Baromètre",
      "FC — Poids",
      "ESC — Type d’ESC",
      "ESC — Sorties moteurs",
      "ESC — Courant continu",
      "ESC — Courant burst",
      "ESC — Firmware",
      "ESC — Connecteur d’alimentation",
      "ESC — Poids",
    ]);
    expect(rows.get("Prix")?.values[0]).toMatch(/94,90/);
    expect(rows.get("Montage")?.values).toEqual(["30.5x30.5", "20x20"]);
    expect(rows.get("Poids total")?.values).toEqual(["25 g", "22 g"]);
    expect(rows.get("ESC — Courant continu")?.values).toEqual(["55 A", "45 A"]);
    expect(rows.get("FC — OSD")?.values).toEqual(["Oui", "Oui"]);
    expect(rows.get("FC — Baromètre")?.values).toEqual(["Non", "Non"]);
    expect(rows.get("Montage")?.isDifferent).toBe(true);
  });

  it("resolves row labels and fallback values in English when given an English translator", () => {
    const rows = createFcEscStackComparisonRows(
      [
        mapFcEscStackComparisonItem({
          ...coreStack,
          priceCents: null,
          mountPatternMm: "20x20",
        }),
      ],
      testEnglishCompatTranslator, "fr",
    );
    const byLabel = new Map(rows.map((row) => [row.label, row]));

    expect(byLabel.has("Price")).toBe(true);
    expect(byLabel.get("Price")?.values).toEqual(["Not specified"]);
    expect(byLabel.get("Mount")?.values).toEqual(["20x20"]);
    expect(byLabel.get("FC — OSD")?.values).toEqual(["Yes"]);
    expect(byLabel.get("FC — Barometer")?.values).toEqual(["No"]);
  });

  it("ne propose que les stacks actives dotées d’une offre publique", () => {
    const candidates = getAvailableFcEscStackComparisonCandidates([
      coreStack,
      { ...miniStack, catalogStatus: "withdrawn" },
      { ...miniStack, id: "sans-offre", priceCents: null },
    ]);

    expect(candidates.map((stack) => stack.id)).toEqual([coreStack.id]);
  });
});
