import { describe, expect, it, vi } from "vitest";
import { getBuilderComponentDetailSelectionStateSafely } from "./component-compatibility-panel";
import {
  resolveBuilderComponentDetail,
  type BuilderComponentDetail,
} from "../../../builder-component-detail";
import {
  createBuilderCatalogsFixture,
  createBuilderSelectionFixture,
} from "../../../builder-test-fixtures";
import { testFrenchCompatTranslator } from "../../../../../../features/compatibility/test-compat-translator";
import type { CatalogFrame } from "../../../../../../features/catalog/frame-catalog";

const frame: CatalogFrame = {
  id: "frame-good",
  brand: "ByFPV Demo",
  model: "Frame",
  slug: "frame-good",
  description: "Demo frame",
  imageUrl: null,
  priceCents: 3999,
  specifications: {
    wheelbase_mm: 225,
    max_prop_size_inches: 5,
    motor_mount_patterns_mm: ["16x16", "19x19"],
    stack_mount_patterns_mm: ["20x20"],
    camera_widths_mm: [19],
    frame_weight_grams: 118,
    frame_format: "Freestyle",
    digital_vtx_mount_patterns_mm: null,
  },
};

describe("getBuilderComponentDetailSelectionStateSafely", () => {
  it("renvoie l'état de compatibilité sans erreur pour une fiche composant saine", () => {
    const catalogs = createBuilderCatalogsFixture({ frames: [frame] });
    const detail = resolveBuilderComponentDetail("frame", frame.slug, catalogs);
    expect(detail).not.toBeNull();

    const result = getBuilderComponentDetailSelectionStateSafely({
      detail: detail!,
      selection: createBuilderSelectionFixture(),
      catalogs,
      t: testFrenchCompatTranslator,
    });

    expect(result.hadError).toBe(false);
  });

  it("récupère sans planter si la catégorie de la fiche est périmée/inconnue", () => {
    // Reproduit une vraie exception (pas simulée) : getSelectionPageState
    // lève réellement `if (!route) throw` (builder-selection-adapters.ts)
    // pour un categorySlug qui ne correspond plus à aucune route — même
    // technique que component-selection-page.test.tsx, pour le même throw
    // préexistant, atteint ici via la fiche produit plutôt que l'URL de
    // sélection.
    const catalogs = createBuilderCatalogsFixture({ frames: [frame] });
    const detail = resolveBuilderComponentDetail("frame", frame.slug, catalogs);
    expect(detail).not.toBeNull();
    const staleDetail: BuilderComponentDetail = {
      ...detail!,
      categorySlug:
        "route-inconnue" as unknown as BuilderComponentDetail["categorySlug"],
    };
    const consoleErrorSpy = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});

    const result = getBuilderComponentDetailSelectionStateSafely({
      detail: staleDetail,
      selection: createBuilderSelectionFixture(),
      catalogs,
      t: testFrenchCompatTranslator,
    });

    expect(result.hadError).toBe(true);
    expect(result.state).toBeNull();
    expect(consoleErrorSpy).toHaveBeenCalledOnce();

    consoleErrorSpy.mockRestore();
  });
});
