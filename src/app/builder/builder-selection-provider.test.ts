import { describe, expect, it, vi } from "vitest";
import {
  BYFPV_BUILDER_SELECTION_STORAGE_KEY,
  type BuilderSelectionStorage,
} from "./builder-selection-persistence";
import { initializeBuilderSelectionFromStorage } from "./builder-selection-provider";
import { createBuilderCatalogsFixture } from "./builder-test-fixtures";
import { createEmptyBuilderSelectionIds } from "./builder-selection-state";

class InvalidPayloadStorage implements BuilderSelectionStorage {
  getItem(key: string) {
    return key === BYFPV_BUILDER_SELECTION_STORAGE_KEY ? "{invalid" : null;
  }

  setItem() {}

  removeItem() {}
}

const throwingStorage: BuilderSelectionStorage = {
  getItem() {
    throw new Error("Storage inaccessible");
  },
  setItem() {},
  removeItem() {},
};

describe("initialisation du BuilderSelectionProvider", () => {
  it.each([
    ["un payload invalide", new InvalidPayloadStorage()],
    ["une erreur de stockage", throwingStorage],
  ])(
    "utilise une sélection vide et termine l'initialisation avec %s",
    (_, storage) => {
      const onSelection = vi.fn();
      const onReady = vi.fn();

      initializeBuilderSelectionFromStorage({
        storage,
        catalogs: createBuilderCatalogsFixture(),
        onSelection,
        onReady,
      });

      expect(onSelection).toHaveBeenCalledWith(
        createEmptyBuilderSelectionIds(),
      );
      expect(onReady).toHaveBeenCalledOnce();
    },
  );

  it("termine l'initialisation même si la résolution du payload échoue", () => {
    const storage: BuilderSelectionStorage = {
      getItem() {
        return JSON.stringify({
          version: 1,
          selection: {
            frameId: "",
            propellerId: "",
            motorId: "",
            batteryId: "",
            escId: "bundle:10000000-0000-4000-8000-000000000001:esc",
            flightControllerId:
              "bundle:10000000-0000-4000-8000-000000000001:flight-controller",
            radioReceiverId: "",
            videoTransmitterId: "",
            gpsModuleId: "",
            buzzerId: "",
            fpvCameraId: "",
            videoAntennaId: "",
          },
        });
      },
      setItem() {},
      removeItem() {},
    };
    const catalogs = createBuilderCatalogsFixture();
    Object.defineProperty(catalogs, "fcEscStacks", {
      get() {
        throw new Error("Catalogue inaccessible");
      },
    });
    const onSelection = vi.fn();
    const onReady = vi.fn();
    const onError = vi.fn();

    initializeBuilderSelectionFromStorage({
      storage,
      catalogs,
      onSelection,
      onReady,
      onError,
    });

    expect(onError).toHaveBeenCalledOnce();
    expect(onSelection).toHaveBeenCalledWith(
      createEmptyBuilderSelectionIds(),
    );
    expect(onReady).toHaveBeenCalledOnce();
  });
});
