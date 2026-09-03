import { describe, expect, it, vi } from "vitest";
import {
  BYFPV_BUILDER_COMPARISON_STORAGE_KEY,
  createEmptyBuilderComparisonSelection,
  type BuilderComparisonStorage,
} from "./builder-comparison-selection";
import { initializeBuilderComparisonSelection } from "./builder-comparison-selection-provider";

describe("hydratation de la comparaison Builder", () => {
  it("termine avec un état visible lorsque le stockage est absent", () => {
    const onSelection = vi.fn();
    const onReady = vi.fn();
    const onMessage = vi.fn();

    initializeBuilderComparisonSelection({
      storage: null,
      onSelection,
      onReady,
      onMessage,
    });

    expect(onSelection).toHaveBeenCalledWith(
      createEmptyBuilderComparisonSelection(),
    );
    expect(onMessage).toHaveBeenCalledWith(
      expect.stringContaining("stockage local est inaccessible"),
    );
    expect(onReady).toHaveBeenCalledOnce();
  });

  it("réinitialise un payload corrompu et termine toujours l’hydratation", () => {
    const storage: BuilderComparisonStorage = {
      getItem(key) {
        return key === BYFPV_BUILDER_COMPARISON_STORAGE_KEY ? "{" : null;
      },
      setItem() {},
      removeItem() {},
    };
    const onSelection = vi.fn();
    const onReady = vi.fn();
    const onMessage = vi.fn();

    initializeBuilderComparisonSelection({
      storage,
      onSelection,
      onReady,
      onMessage,
    });

    expect(onSelection).toHaveBeenCalledWith(
      createEmptyBuilderComparisonSelection(),
    );
    expect(onMessage).toHaveBeenCalledWith(
      expect.stringContaining("corrompue"),
    );
    expect(onReady).toHaveBeenCalledOnce();
  });

  it("intercepte une erreur de lecture sans écran bloqué", () => {
    const storage: BuilderComparisonStorage = {
      getItem() {
        throw new Error("Accès refusé");
      },
      setItem() {},
      removeItem() {},
    };
    const onSelection = vi.fn();
    const onReady = vi.fn();
    const onMessage = vi.fn();

    initializeBuilderComparisonSelection({
      storage,
      onSelection,
      onReady,
      onMessage,
    });

    expect(onSelection).toHaveBeenCalledWith(
      createEmptyBuilderComparisonSelection(),
    );
    expect(onReady).toHaveBeenCalledOnce();
    expect(onMessage).toHaveBeenCalledWith(
      expect.stringContaining("stockage local est inaccessible"),
    );
  });
});
