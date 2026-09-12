import { describe, expect, it } from "vitest";
import {
  BUILDER_COMPARISON_MAX_PRODUCTS,
  BUILDER_COMPARISON_SELECTION_VERSION,
  BYFPV_BUILDER_COMPARISON_STORAGE_KEY,
  addBuilderComparisonProduct,
  clearBuilderComparisonSelection,
  createBuilderComparisonSelectionPath,
  createEmptyBuilderComparisonSelection,
  parseBuilderComparisonSelection,
  readBuilderComparisonSelection,
  removeBuilderComparisonProduct,
  serializeBuilderComparisonSelection,
  toggleBuilderComparisonProduct,
  writeBuilderComparisonSelection,
  type BuilderComparisonProduct,
  type BuilderComparisonStorage,
} from "./builder-comparison-selection";
import { createEmptyBuilderSelectionIds } from "./builder-selection-state";

const frameA: BuilderComparisonProduct = {
  category: "frame",
  slug: "frame-a",
  brand: "ByFPV Test Lab",
  model: "Frame A",
};
const frameB: BuilderComparisonProduct = {
  ...frameA,
  slug: "frame-b",
  model: "Frame B",
};
const stack: BuilderComparisonProduct = {
  category: "fc-esc-stack",
  slug: "core-f7-55a-stack",
  brand: "ByFPV Test Lab",
  model: "Core F7 55A Stack",
};
const esc: BuilderComparisonProduct = {
  category: "esc",
  slug: "spark-55a-esc",
  brand: "ByFPV Test Lab",
  model: "Spark 55A ESC",
};

class MemoryStorage implements BuilderComparisonStorage {
  values = new Map<string, string>();

  getItem(key: string) {
    return this.values.get(key) ?? null;
  }

  setItem(key: string, value: string) {
    this.values.set(key, value);
  }

  removeItem(key: string) {
    this.values.delete(key);
  }
}

describe("sélection persistante du comparateur Builder", () => {
  it("crée un état vide versionné", () => {
    expect(createEmptyBuilderComparisonSelection()).toEqual({
      version: 1,
      category: null,
      componentSlugs: [],
    });
    expect(BUILDER_COMPARISON_MAX_PRODUCTS).toBe(4);
  });

  it("ajoute le premier produit puis conserve l’ordre d’une même catégorie", () => {
    const first = addBuilderComparisonProduct(
      createEmptyBuilderComparisonSelection(),
      frameA,
    );
    const second = addBuilderComparisonProduct(first.selection, frameB);

    expect(first.code).toBe("added");
    expect(second.selection).toEqual({
      version: 1,
      category: "frame",
      componentSlugs: ["frame-a", "frame-b"],
    });
  });

  it("refuse un doublon sans changer l’état", () => {
    const initial = addBuilderComparisonProduct(
      createEmptyBuilderComparisonSelection(),
      frameA,
    ).selection;
    const result = addBuilderComparisonProduct(initial, frameA);

    expect(result.code).toBe("duplicate");
    expect(result.changed).toBe(false);
    expect(result.selection).toBe(initial);
    expect(result.message).toContain("déjà");
  });

  it("accepte quatre produits et refuse le cinquième", () => {
    const products = ["a", "b", "c", "d", "e"].map((slug) => ({
      ...frameA,
      slug: `frame-${slug}`,
      model: `Frame ${slug}`,
    }));
    const four = products.slice(0, 4).reduce(
      (selection, product) =>
        addBuilderComparisonProduct(selection, product).selection,
      createEmptyBuilderComparisonSelection(),
    );
    const fifth = addBuilderComparisonProduct(four, products[4]!);

    expect(four.componentSlugs).toHaveLength(4);
    expect(fifth.code).toBe("limit-reached");
    expect(fifth.changed).toBe(false);
    expect(fifth.selection).toBe(four);
  });

  it("retire un produit puis remet la catégorie à null après le dernier", () => {
    const two = addBuilderComparisonProduct(
      addBuilderComparisonProduct(
        createEmptyBuilderComparisonSelection(),
        frameA,
      ).selection,
      frameB,
    ).selection;
    const one = removeBuilderComparisonProduct(two, frameA);
    const empty = removeBuilderComparisonProduct(one.selection, frameB);

    expect(one.selection.componentSlugs).toEqual(["frame-b"]);
    expect(one.selection.category).toBe("frame");
    expect(empty.selection).toEqual(createEmptyBuilderComparisonSelection());
  });

  it("vide explicitement la sélection", () => {
    const initial = addBuilderComparisonProduct(
      createEmptyBuilderComparisonSelection(),
      frameA,
    ).selection;

    expect(clearBuilderComparisonSelection(initial)).toMatchObject({
      code: "cleared",
      changed: true,
      selection: createEmptyBuilderComparisonSelection(),
    });
  });

  it("remplace la catégorie avec un message explicite et ne mélange jamais stack et ESC", () => {
    const stackSelection = addBuilderComparisonProduct(
      createEmptyBuilderComparisonSelection(),
      stack,
    ).selection;
    const result = addBuilderComparisonProduct(stackSelection, esc);

    expect(stackSelection.category).toBe("fc-esc-stack");
    expect(result.code).toBe("category-replaced");
    expect(result.selection).toEqual({
      version: 1,
      category: "esc",
      componentSlugs: [esc.slug],
    });
    expect(result.message).toBe(
      "La sélection de comparaison précédente a été remplacée car les composants appartiennent à une autre catégorie.",
    );
  });

  it("bascule un produit sans modifier la sélection du montage Builder", () => {
    const builderSelection = createEmptyBuilderSelectionIds();
    const snapshot = structuredClone(builderSelection);
    const added = toggleBuilderComparisonProduct(
      createEmptyBuilderComparisonSelection(),
      stack,
    );
    const removed = toggleBuilderComparisonProduct(added.selection, stack);

    expect(added.selection.category).toBe("fc-esc-stack");
    expect(added.selection.componentSlugs).toEqual([stack.slug]);
    expect(removed.selection).toEqual(createEmptyBuilderComparisonSelection());
    expect(builderSelection).toEqual(snapshot);
    expect(builderSelection.fcEscStackId).toBe("");
  });

  it.each([
    ["JSON corrompu", "{"],
    ["version inconnue", JSON.stringify({ version: 2, category: null, componentSlugs: [] })],
    ["catégorie invalide", JSON.stringify({ version: 1, category: "unknown", componentSlugs: ["frame-a"] })],
  ])("réinitialise %s", (_, value) => {
    const parsed = parseBuilderComparisonSelection(value);

    expect(parsed.selection).toEqual(createEmptyBuilderComparisonSelection());
    expect(parsed.wasReset).toBe(true);
    expect(parsed.message).toBeTruthy();
  });

  it("supprime les slugs vides, invalides, dupliqués et excédentaires", () => {
    const parsed = parseBuilderComparisonSelection(
      JSON.stringify({
        version: 1,
        category: "frame",
        componentSlugs: [
          "",
          "frame-a",
          "frame-a",
          "Frame Invalide",
          "frame-b",
          "frame-c",
          "frame-d",
          "frame-e",
        ],
      }),
    );

    expect(parsed.selection.componentSlugs).toEqual([
      "frame-a",
      "frame-b",
      "frame-c",
      "frame-d",
    ]);
    expect(parsed.wasReset).toBe(true);
  });

  it("refuse aussi un slug invalide à la frontière de mutation", () => {
    const result = addBuilderComparisonProduct(
      createEmptyBuilderComparisonSelection(),
      { ...frameA, slug: "Frame invalide" },
    );

    expect(result.code).toBe("invalid-product");
    expect(result.changed).toBe(false);
    expect(result.selection).toEqual(createEmptyBuilderComparisonSelection());
  });

  it("sérialise et relit exclusivement la V1 canonique", () => {
    const storage = new MemoryStorage();
    const selection = {
      version: BUILDER_COMPARISON_SELECTION_VERSION,
      category: "fc-esc-stack" as const,
      componentSlugs: ["core-f7-55a-stack", "mini-f7-45a-stack"],
    };

    writeBuilderComparisonSelection(storage, selection);

    expect(storage.values.get(BYFPV_BUILDER_COMPARISON_STORAGE_KEY)).toBe(
      serializeBuilderComparisonSelection(selection),
    );
    expect(readBuilderComparisonSelection(storage)).toEqual({
      selection,
      wasReset: false,
      message: null,
      code: null,
    });
  });

  it("crée l’URL canonique dans l’ordre d’ajout", () => {
    expect(
      createBuilderComparisonSelectionPath({
        version: 1,
        category: "fc-esc-stack",
        componentSlugs: ["core-f7-55a-stack", "mini-f7-45a-stack"],
      }),
    ).toBe(
      "/builder/compare?category=fc-esc-stack&component=core-f7-55a-stack&component=mini-f7-45a-stack",
    );
  });
});
