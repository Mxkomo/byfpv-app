import type { BuilderSelectionIds } from "./builder-battery-selection";
import type { BuilderCatalogs } from "./load-builder-catalogs";
import { createEmptyBuilderSelectionIds } from "./builder-selection-state";

export function createBuilderSelectionFixture(
  overrides: Partial<BuilderSelectionIds> = {},
): BuilderSelectionIds {
  return { ...createEmptyBuilderSelectionIds(), ...overrides };
}

export function createBuilderCatalogsFixture(
  overrides: Partial<BuilderCatalogs> = {},
): BuilderCatalogs {
  return {
    frames: [], motors: [], propellers: [], batteries: [], escs: [],
    flightControllers: [], fcEscStacks: [], historicalFcEscStacks: [],
    radioReceivers: [], videoTransmitters: [], gpsModules: [], buzzers: [],
    fpvCameras: [], videoAntennas: [], digitalVtxSystems: [],
    ...overrides,
  };
}
