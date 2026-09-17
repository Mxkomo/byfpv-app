import { describe, expect, it, vi } from "vitest";
import { resolveBuilderResultPageStateSafely } from "./result-page-state";
import {
  createBuilderCatalogsFixture,
  createBuilderSelectionFixture,
} from "../builder-test-fixtures";

describe("resolveBuilderResultPageStateSafely", () => {
  it("renvoie le résultat du builder sans erreur pour un catalogue sain", () => {
    const result = resolveBuilderResultPageStateSafely({
      localSelection: createBuilderSelectionFixture(),
      searchParams: new URLSearchParams(),
      catalogs: createBuilderCatalogsFixture(),
      t: (key: string) => key,
    });

    expect(result.hadError).toBe(false);
  });

  it("récupère un état vide et signale l'erreur si le calcul échoue", () => {
    const catalogs = createBuilderCatalogsFixture();
    // Simule un catalogue périmé/corrompu dont l'accès à une propriété lève
    // une exception — même technique que sanitizeBuilderSelectionIdsSafely
    // et getBuilderDashboardStateSafely, reproduisant fidèlement ce qui se
    // produirait avec une sélection locale (ou un lien partagé ?build=)
    // rencontrant des données de catalogue que le calcul du résultat ne
    // peut plus résoudre.
    Object.defineProperty(catalogs, "frames", {
      get() {
        throw new Error("Catalogue inaccessible");
      },
    });
    const consoleErrorSpy = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});

    const result = resolveBuilderResultPageStateSafely({
      localSelection: createBuilderSelectionFixture(),
      searchParams: new URLSearchParams(),
      catalogs,
      t: (key: string) => key,
    });

    expect(result.hadError).toBe(true);
    expect(result.sharedResolution).toBeNull();
    expect(result.baseResult).toBeNull();
    expect(consoleErrorSpy).toHaveBeenCalledOnce();

    consoleErrorSpy.mockRestore();
  });

  it("récupère aussi une erreur déclenchée par un lien partagé ?build= invalide/périmé", () => {
    const catalogs = createBuilderCatalogsFixture();
    Object.defineProperty(catalogs, "fcEscStacks", {
      get() {
        throw new Error("Catalogue inaccessible");
      },
    });
    const consoleErrorSpy = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});

    const result = resolveBuilderResultPageStateSafely({
      localSelection: createBuilderSelectionFixture(),
      searchParams: new URLSearchParams("build=anything"),
      catalogs,
      t: (key: string) => key,
    });

    expect(result.hadError).toBe(true);

    consoleErrorSpy.mockRestore();
  });
});
