import type { BuilderSelectionIds } from "./builder-battery-selection";

export const BUILDER_SELECTION_ID_KEYS = [
  "frameId",
  "propellerId",
  "motorId",
  "batteryId",
  "fcEscStackId",
  "escId",
  "flightControllerId",
  "radioReceiverId",
  "videoTransmitterId",
  "gpsModuleId",
  "buzzerId",
  "fpvCameraId",
  "videoAntennaId",
  "digitalVtxSystemId",
] as const satisfies readonly (keyof BuilderSelectionIds)[];

export function createEmptyBuilderSelectionIds(): BuilderSelectionIds {
  return {
    frameId: "",
    propellerId: "",
    motorId: "",
    batteryId: "",
    fcEscStackId: "",
    escId: "",
    flightControllerId: "",
    radioReceiverId: "",
    videoTransmitterId: "",
    gpsModuleId: "",
    buzzerId: "",
    fpvCameraId: "",
    videoAntennaId: "",
    digitalVtxSystemId: "",
  };
}

export function areBuilderSelectionIdsEqual(
  first: BuilderSelectionIds,
  second: BuilderSelectionIds,
) {
  return BUILDER_SELECTION_ID_KEYS.every(
    (key) => first[key] === second[key],
  );
}

export function isBuilderSelectionEmpty(selection: BuilderSelectionIds) {
  return BUILDER_SELECTION_ID_KEYS.every((key) => selection[key] === "");
}
