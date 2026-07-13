import type { BuilderSelectionIds } from "./builder-battery-selection";

export function createEmptyBuilderSelectionIds(): BuilderSelectionIds {
  return {
    frameId: "",
    propellerId: "",
    motorId: "",
    batteryId: "",
    escId: "",
    flightControllerId: "",
    radioReceiverId: "",
    videoTransmitterId: "",
    gpsModuleId: "",
    buzzerId: "",
    fpvCameraId: "",
    videoAntennaId: "",
  };
}
