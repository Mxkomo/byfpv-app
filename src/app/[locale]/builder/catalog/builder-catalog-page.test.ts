import { describe, expect, it, vi } from "vitest";
import { getBuilderCatalogEntryStatesSafely } from "./builder-catalog-page";
import { createBuilderCatalogEntries } from "../builder-catalog-browser";
import {
  createBuilderCatalogsFixture,
  createBuilderSelectionFixture,
} from "../builder-test-fixtures";
import { testFrenchCompatTranslator } from "../../../../features/compatibility/test-compat-translator";

const frame = {
  id: "frame-good",
  brand: "ByFPV Test",
  model: "Frame",
  slug: "frame-good",
  description: null,
  imageUrl: null,
  priceCents: 3999,
  specifications: {
    wheelbase_mm: 225,
    max_prop_size_inches: 5,
    motor_mount_patterns_mm: ["16x16"],
    stack_mount_patterns_mm: ["20x20"],
    camera_widths_mm: [19],
    frame_weight_grams: 120,
    frame_format: "Freestyle",
    digital_vtx_mount_patterns_mm: null,
  },
};

describe("getBuilderCatalogEntryStatesSafely", () => {
  it("renvoie les états du catalogue sans erreur pour un catalogue sain", () => {
    const catalogs = createBuilderCatalogsFixture({ frames: [frame] });
    const entries = createBuilderCatalogEntries(catalogs, {});

    const result = getBuilderCatalogEntryStatesSafely({
      entries,
      selection: createBuilderSelectionFixture(),
      catalogs,
      t: testFrenchCompatTranslator,
    });

    expect(result.hadError).toBe(false);
  });

  it("récupère sans planter si le calcul des états échoue", () => {
    const catalogs = createBuilderCatalogsFixture({ frames: [frame] });
    const entries = createBuilderCatalogEntries(catalogs, {});
    // Simule un catalogue périmé/corrompu dont l'accès à une propriété lève
    // une exception — même technique que dans les fixes précédents.
    Object.defineProperty(catalogs, "propellers", {
      get() {
        throw new Error("Catalogue inaccessible");
      },
    });
    const consoleErrorSpy = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});

    const result = getBuilderCatalogEntryStatesSafely({
      entries,
      selection: createBuilderSelectionFixture(),
      catalogs,
      t: testFrenchCompatTranslator,
    });

    expect(result.hadError).toBe(true);
    expect(result.states).toBeNull();
    expect(consoleErrorSpy).toHaveBeenCalledOnce();

    consoleErrorSpy.mockRestore();
  });
});
