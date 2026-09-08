import type { BuilderSelectionIds } from "./builder-battery-selection";
import {
  applyBuilderSelectionChange,
  getSelectionPageState,
  type SelectableComponentRouteSlug,
} from "./builder-selection-adapters";
import { createEmptyBuilderSelectionIds } from "./builder-selection-state";
import type { BuilderCatalogs } from "./load-builder-catalogs";
import { normalizeBuilderElectronicsSelection } from "./builder-fc-esc-stack-selection";
import { evaluateFcEscStackCompatibility } from "./fc-esc-stack-compatibility";

/** Sanitizing only reads `.isDisabled`/`.status` from the resolved page
 * state — never the display text — so a real translator isn't needed
 * here; this stands in for it structurally. */
const IDENTITY_TRANSLATOR = (key: string) => key;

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
  "digital-vtx-system": "digitalVtxSystemId",
} as const satisfies Record<SelectableComponentRouteSlug, keyof BuilderSelectionIds>;

const SELECTABLE_COMPONENT_ROUTE_SLUGS = Object.keys(
  SELECTION_ID_BY_ROUTE,
) as SelectableComponentRouteSlug[];

export function sanitizeBuilderSelectionIds(
  selection: BuilderSelectionIds,
  catalogs: BuilderCatalogs,
): BuilderSelectionIds {
  const selectedStack = catalogs.fcEscStacks.find(
    (item) => item.id === selection.fcEscStackId,
  );

  let sanitized = createEmptyBuilderSelectionIds();

  for (const slug of SELECTABLE_COMPONENT_ROUTE_SLUGS) {
    const componentId = selection[SELECTION_ID_BY_ROUTE[slug]];

    if (componentId === "") {
      continue;
    }

    const pageState = getSelectionPageState({
      slug,
      selection: {
        ...sanitized,
        fcEscStackId: selectedStack?.id ?? "",
      },
      catalogs,
      t: IDENTITY_TRANSLATOR,
    });
    const option = pageState.options.find(
      (candidate) => candidate.component.id === componentId,
    );

    if (!option || option.isDisabled) {
      continue;
    }

    sanitized = applyBuilderSelectionChange(sanitized, slug, componentId);
  }

  if (selectedStack && evaluateFcEscStackCompatibility({
    stack: selectedStack,
    selection: { ...sanitized, fcEscStackId: selectedStack.id },
    catalogs,
    t: IDENTITY_TRANSLATOR,
  }).status === "incompatible") {
    return sanitized;
  }

  return normalizeBuilderElectronicsSelection({
    ...sanitized,
    fcEscStackId: selectedStack?.id ?? "",
  });
}

export type WithdrawnBuilderStackResolution = Readonly<{
  bundleId: string;
  bundleSlug: string;
  bundleModel: string;
}>;

export function getWithdrawnBuilderStackResolution(
  selection: BuilderSelectionIds,
  catalogs: BuilderCatalogs,
): WithdrawnBuilderStackResolution | null {
  const stack = catalogs.historicalFcEscStacks.find(
    (item) => item.id === selection.fcEscStackId,
  );

  if (!stack) return null;

  return {
    bundleId: stack.id,
    bundleSlug: stack.slug,
    bundleModel: stack.model,
  };
}

export function sanitizeHistoricalBuilderSelectionIds(
  selection: BuilderSelectionIds,
  catalogs: BuilderCatalogs,
) {
  const withdrawnStack = getWithdrawnBuilderStackResolution(
    selection,
    catalogs,
  );

  if (!withdrawnStack) {
    return {
      selection: sanitizeBuilderSelectionIds(selection, catalogs),
      withdrawnStack: null,
    };
  }

  const historicalCatalogs: BuilderCatalogs = {
    ...catalogs,
    fcEscStacks: [...catalogs.fcEscStacks, ...catalogs.historicalFcEscStacks],
  };

  return {
    selection: normalizeBuilderElectronicsSelection({
      ...sanitizeBuilderSelectionIds(selection, historicalCatalogs),
      fcEscStackId: withdrawnStack.bundleId,
    }),
    withdrawnStack,
  };
}
