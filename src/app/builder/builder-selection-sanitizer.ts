import { BUILDER_COMPONENT_ROUTE_SLUGS } from "../../features/builder/builder-component-routes";
import type { BuilderSelectionIds } from "./builder-battery-selection";
import {
  applyBuilderSelectionChange,
  getSelectionPageState,
} from "./builder-selection-adapters";
import { createEmptyBuilderSelectionIds } from "./builder-selection-state";
import type { BuilderCatalogs } from "./load-builder-catalogs";

const SELECTION_ID_BY_ROUTE = {
  frame: "frameId",
  propeller: "propellerId",
  motor: "motorId",
  battery: "batteryId",
  esc: "escId",
  "flight-controller": "flightControllerId",
  "radio-receiver": "radioReceiverId",
  "video-transmitter": "videoTransmitterId",
  "gps-module": "gpsModuleId",
  buzzer: "buzzerId",
  "fpv-camera": "fpvCameraId",
  "video-antenna": "videoAntennaId",
} as const satisfies Record<
  (typeof BUILDER_COMPONENT_ROUTE_SLUGS)[number],
  keyof BuilderSelectionIds
>;

export function sanitizeBuilderSelectionIds(
  selection: BuilderSelectionIds,
  catalogs: BuilderCatalogs,
): BuilderSelectionIds {
  let sanitized = createEmptyBuilderSelectionIds();

  for (const slug of BUILDER_COMPONENT_ROUTE_SLUGS) {
    const componentId = selection[SELECTION_ID_BY_ROUTE[slug]];

    if (componentId === "") {
      continue;
    }

    const pageState = getSelectionPageState({
      slug,
      selection: sanitized,
      catalogs,
    });
    const option = pageState.options.find(
      (candidate) => candidate.component.id === componentId,
    );

    if (!option || option.isDisabled) {
      continue;
    }

    sanitized = applyBuilderSelectionChange(sanitized, slug, componentId);
  }

  return sanitized;
}
