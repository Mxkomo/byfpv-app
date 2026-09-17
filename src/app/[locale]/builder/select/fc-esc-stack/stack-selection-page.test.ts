import { describe, expect, it, vi } from "vitest";
import { evaluateFcEscStackCompatibilitySafely } from "./stack-selection-page";
import { createBuilderCatalogsFixture, createBuilderSelectionFixture } from "../../builder-test-fixtures";
import { testFrenchCompatTranslator } from "../../../../../features/compatibility/test-compat-translator";
import type { CatalogFcEscStack } from "../../../../../features/catalog/get-fc-esc-stacks";

const stack: CatalogFcEscStack = {
  id: "10000000-0000-4000-8000-000000000001",
  brand: "ByFPV Test Lab",
  model: "Core F7 55A Stack",
  slug: "byfpv-test-lab-core-f7-55a-stack",
  description: null,
  imageUrl: null,
  mountPatternMm: "30.5x30.5",
  fcEscConnection: "board-to-board",
  stackHeightMm: 14,
  totalWeightGrams: 25,
  priceCents: 9490,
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

describe("evaluateFcEscStackCompatibilitySafely", () => {
  it("renvoie la compatibilité sans erreur pour un catalogue sain", () => {
    const result = evaluateFcEscStackCompatibilitySafely({
      stack,
      selection: createBuilderSelectionFixture(),
      catalogs: createBuilderCatalogsFixture(),
      t: testFrenchCompatTranslator,
    });

    expect(result.hadError).toBe(false);
  });

  it("isole une stack corrompue : renvoie l'erreur pour celle-ci sans affecter le calcul d'une autre stack saine", () => {
    // Simule un catalogue périmé/corrompu dont l'accès à une propriété lève
    // une exception — même technique que dans les fixes précédents. Le
    // catalogue cassé n'est utilisé que pour l'appel "corrompu" ; l'appel
    // "sain" juste après utilise un catalogue intact, exactement comme React
    // ne devrait démonter que la carte de stack en échec dans un `.map()`
    // de plusieurs stacks — pas ses voisines.
    const brokenCatalogs = createBuilderCatalogsFixture();
    Object.defineProperty(brokenCatalogs, "frames", {
      get() {
        throw new Error("Catalogue inaccessible");
      },
    });
    const consoleErrorSpy = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});

    const corruptResult = evaluateFcEscStackCompatibilitySafely({
      stack,
      selection: createBuilderSelectionFixture(),
      catalogs: brokenCatalogs,
      t: testFrenchCompatTranslator,
    });
    const healthyResult = evaluateFcEscStackCompatibilitySafely({
      stack,
      selection: createBuilderSelectionFixture(),
      catalogs: createBuilderCatalogsFixture(),
      t: testFrenchCompatTranslator,
    });

    expect(corruptResult.hadError).toBe(true);
    expect(corruptResult.compatibility).toBeNull();
    expect(healthyResult.hadError).toBe(false);
    expect(healthyResult.compatibility).not.toBeNull();
    expect(consoleErrorSpy).toHaveBeenCalledWith(
      expect.stringContaining(stack.id),
      expect.any(Error),
    );

    consoleErrorSpy.mockRestore();
  });
});
