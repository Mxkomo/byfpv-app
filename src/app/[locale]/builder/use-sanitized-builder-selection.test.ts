import { describe, expect, it, vi } from "vitest";
import { sanitizeBuilderSelectionIdsSafely } from "./use-sanitized-builder-selection";
import { createBuilderCatalogsFixture, createBuilderSelectionFixture } from "./builder-test-fixtures";
import { createEmptyBuilderSelectionIds } from "./builder-selection-state";

describe("sanitizeBuilderSelectionIdsSafely", () => {
  it("renvoie la sélection assainie sans erreur pour un catalogue sain", () => {
    const selection = createBuilderSelectionFixture();
    const catalogs = createBuilderCatalogsFixture();

    const result = sanitizeBuilderSelectionIdsSafely(selection, catalogs);

    expect(result.hadError).toBe(false);
  });

  it("récupère une sélection vide et signale l'erreur si l'assainissement échoue", () => {
    const selection = createBuilderSelectionFixture();
    const catalogs = createBuilderCatalogsFixture();
    // Simule un catalogue périmé/corrompu dont l'accès à une propriété lève
    // une exception — reproduit fidèlement ce qui se produirait avec une
    // sélection persistée pointant vers des données que le catalogue
    // courant ne peut plus résoudre de la même façon.
    Object.defineProperty(catalogs, "fcEscStacks", {
      get() {
        throw new Error("Catalogue inaccessible");
      },
    });
    const consoleErrorSpy = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});

    const result = sanitizeBuilderSelectionIdsSafely(selection, catalogs);

    expect(result.hadError).toBe(true);
    expect(result.selection).toEqual(createEmptyBuilderSelectionIds());
    expect(consoleErrorSpy).toHaveBeenCalledOnce();

    consoleErrorSpy.mockRestore();
  });
});
