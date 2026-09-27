import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { CatalogFcEscStack } from "../../../../features/catalog/get-fc-esc-stacks";
import { testFrenchCompatTranslator } from "../../../../features/compatibility/test-compat-translator";
import { resolveBuilderComponentComparison } from "../builder-component-comparison";
import {
  createBuilderCatalogsFixture,
  createBuilderSelectionFixture,
} from "../builder-test-fixtures";
import { ComparisonTable, getStateByComponentIdSafely } from "./builder-component-comparison-page";

vi.mock("next-intl", async (importOriginal) => {
  const actual = await importOriginal<typeof import("next-intl")>();
  const messages = (
    await import("../../../../../messages/fr.json")
  ).default as Record<string, unknown>;

  function resolve(path: string) {
    return path
      .split(".")
      .reduce<unknown>(
        (acc, part) =>
          acc && typeof acc === "object"
            ? (acc as Record<string, unknown>)[part]
            : undefined,
        messages,
      );
  }

  return {
    ...actual,
    useLocale: () => "fr",
    useTranslations: (namespace?: string) =>
      (key: string, params?: Record<string, unknown>) => {
        const value = resolve(namespace ? `${namespace}.${key}` : key);

        if (typeof value !== "string") {
          return key;
        }

        return params
          ? Object.entries(params).reduce(
              (text, [paramKey, paramValue]) =>
                text.replaceAll(`{${paramKey}}`, String(paramValue)),
              value,
            )
          : value;
      },
  };
});

function stackFixture(
  overrides: Partial<CatalogFcEscStack> = {},
): CatalogFcEscStack {
  return {
    id: "44444444-4444-4444-8444-444444444444",
    brand: "ByFPV Test Lab",
    model: "Core F7 55A Stack",
    slug: "byfpv-test-lab-core-f7-55a-stack",
    description: null,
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
    ...overrides,
  };
}

describe("tableau natif du comparateur FC + ESC Stack", () => {
  it("rend les sections bundle, FC et ESC avec les formats français", () => {
    const core = stackFixture();
    const mini = stackFixture({
      id: "55555555-5555-4555-8555-555555555555",
      model: "Mini F7 45A Stack",
      slug: "byfpv-test-lab-mini-f7-45a-stack",
      mountPatternMm: "20x20",
      stackHeightMm: null,
      totalWeightGrams: 22,
      priceCents: null,
      flightControllerSpecifications: {
        ...core.flightControllerSpecifications,
        mount_pattern_mm: "20x20",
        has_osd: false,
      },
      escSpecifications: {
        ...core.escSpecifications,
        continuous_current_amps: 45,
        burst_current_amps: 55,
        mount_pattern_mm: "20x20",
        esc_weight_grams: 14,
      },
    });
    const catalogs = createBuilderCatalogsFixture({
      fcEscStacks: [core, mini],
    });
    const resolution = resolveBuilderComponentComparison(
      {
        category: "fc-esc-stack",
        componentSlugs: [core.slug, mini.slug],
      },
      catalogs,
      testFrenchCompatTranslator, "fr",
    );
    const html = renderToStaticMarkup(
      <ComparisonTable details={resolution.details} />,
    );

    expect(html).toContain("Connexion FC ↔ ESC");
    expect(html).toContain("FC — MCU");
    expect(html).toContain("FC — OSD");
    expect(html).toContain("ESC — Courant continu");
    expect(html).toContain("ESC — Connecteur d’alimentation");
    expect(html).toContain("94,90");
    expect(html).toContain("55 A");
    expect(html).toContain("45 A");
    expect(html).toContain("Oui");
    expect(html).toContain("Non");
    expect(html).toContain("Non renseigné");
    expect(html).toContain("overflow-x-auto");
    expect(html).toContain("var(--byfpv-surface)");
  });
});

describe("getStateByComponentIdSafely", () => {
  it("renvoie les états de comparaison sans erreur pour une comparaison de stacks saine", () => {
    const core = stackFixture();
    const mini = stackFixture({
      id: "55555555-5555-4555-8555-555555555555",
      model: "Mini F4 35A Stack",
      slug: "byfpv-test-lab-mini-f4-35a-stack",
    });
    const catalogs = createBuilderCatalogsFixture({ fcEscStacks: [core, mini] });
    const resolution = resolveBuilderComponentComparison(
      { category: "fc-esc-stack", componentSlugs: [core.slug, mini.slug] },
      catalogs,
      testFrenchCompatTranslator, "fr",
    );

    const result = getStateByComponentIdSafely({
      details: resolution.details,
      category: resolution.category,
      selection: createBuilderSelectionFixture(),
      catalogs,
      t: testFrenchCompatTranslator,
    });

    expect(result.hadError).toBe(false);
  });

  it("récupère sans planter si le calcul des états de comparaison échoue", () => {
    const core = stackFixture();
    const mini = stackFixture({
      id: "55555555-5555-4555-8555-555555555555",
      model: "Mini F4 35A Stack",
      slug: "byfpv-test-lab-mini-f4-35a-stack",
    });
    const catalogs = createBuilderCatalogsFixture({ fcEscStacks: [core, mini] });
    const resolution = resolveBuilderComponentComparison(
      { category: "fc-esc-stack", componentSlugs: [core.slug, mini.slug] },
      catalogs,
      testFrenchCompatTranslator, "fr",
    );
    // Simule un catalogue périmé/corrompu dont l'accès à une propriété lève
    // une exception — même technique que dans les fixes précédents.
    Object.defineProperty(catalogs, "frames", {
      get() {
        throw new Error("Catalogue inaccessible");
      },
    });
    const consoleErrorSpy = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});

    const result = getStateByComponentIdSafely({
      details: resolution.details,
      category: resolution.category,
      selection: createBuilderSelectionFixture(),
      catalogs,
      t: testFrenchCompatTranslator,
    });

    expect(result.hadError).toBe(true);
    expect(result.stateByComponentId).toBeNull();
    expect(consoleErrorSpy).toHaveBeenCalledOnce();

    consoleErrorSpy.mockRestore();
  });
});
