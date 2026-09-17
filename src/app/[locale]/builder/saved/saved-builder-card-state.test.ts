import { describe, expect, it, vi } from "vitest";
import { resolveSavedBuildCardStateSafely } from "./saved-builder-card-state";
import {
  createBuilderCatalogsFixture,
  createBuilderSelectionFixture,
} from "../builder-test-fixtures";
import type { SavedBuilderConfiguration } from "../saved-builder-configurations";

function build(
  overrides: Partial<SavedBuilderConfiguration> = {},
): SavedBuilderConfiguration {
  return {
    id: "build-1",
    name: "Build",
    createdAt: "2026-08-18T10:00:00.000Z",
    updatedAt: "2026-08-18T10:00:00.000Z",
    selection: createBuilderSelectionFixture(),
    ...overrides,
  };
}

describe("resolveSavedBuildCardStateSafely", () => {
  it("renvoie l'état de la carte sans erreur pour un catalogue sain", () => {
    const result = resolveSavedBuildCardStateSafely({
      build: build(),
      catalogs: createBuilderCatalogsFixture(),
      marketOffers: {},
      t: (key: string) => key,
    });

    expect(result.hadError).toBe(false);
  });

  it("isole une carte corrompue : renvoie l'erreur pour ce build sans affecter le calcul d'un autre build sain", () => {
    const catalogs = createBuilderCatalogsFixture();
    // Simule un catalogue périmé/corrompu dont l'accès à une propriété lève
    // une exception — même technique que sanitizeBuilderSelectionIdsSafely,
    // getBuilderDashboardStateSafely et resolveBuilderResultPageStateSafely.
    // La carte "corrupt-catalogs" partage la MÊME référence catalogs que
    // "healthy" ci-dessous : la propriété n'est cassée que pour un seul
    // appel, exactement comme React ne devrait démonter que la carte en
    // échec — pas ses voisines — dans un .map() de plusieurs builds.
    const brokenCatalogs = createBuilderCatalogsFixture();
    Object.defineProperty(brokenCatalogs, "frames", {
      get() {
        throw new Error("Catalogue inaccessible");
      },
    });
    const consoleErrorSpy = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});

    const corruptResult = resolveSavedBuildCardStateSafely({
      build: build({ id: "build-corrupt", name: "Corrupted build" }),
      catalogs: brokenCatalogs,
      marketOffers: {},
      t: (key: string) => key,
    });
    const healthyResult = resolveSavedBuildCardStateSafely({
      build: build({ id: "build-healthy", name: "Healthy build" }),
      catalogs,
      marketOffers: {},
      t: (key: string) => key,
    });

    expect(corruptResult.hadError).toBe(true);
    expect(corruptResult.state).toBeNull();
    expect(healthyResult.hadError).toBe(false);
    expect(healthyResult.state).not.toBeNull();
    expect(consoleErrorSpy).toHaveBeenCalledWith(
      expect.stringContaining("build-corrupt"),
      expect.any(Error),
    );

    consoleErrorSpy.mockRestore();
  });
});
