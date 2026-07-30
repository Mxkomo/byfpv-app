/** Atomic mutations for the native stack strategy. No UI component is allowed
 * to manufacture the legacy pseudo-component ids. */
export function selectFcEscStack(
  selection: import("./builder-battery-selection").BuilderSelectionIds,
  fcEscStackId: string,
) {
  return { ...selection, fcEscStackId, escId: "", flightControllerId: "" };
}

export function selectStandaloneEsc(
  selection: import("./builder-battery-selection").BuilderSelectionIds,
  escId: string,
) {
  return {
    ...selection,
    fcEscStackId: "",
    escId,
    flightControllerId: selection.flightControllerId,
  };
}

export function selectStandaloneFlightController(
  selection: import("./builder-battery-selection").BuilderSelectionIds,
  flightControllerId: string,
) {
  return {
    ...selection,
    fcEscStackId: "",
    escId: selection.escId,
    flightControllerId,
  };
}

export function removeFcEscStack(
  selection: import("./builder-battery-selection").BuilderSelectionIds,
) {
  return { ...selection, fcEscStackId: "" };
}

export function normalizeBuilderElectronicsSelection(
  selection: import("./builder-battery-selection").BuilderSelectionIds,
) {
  if (selection.fcEscStackId !== "") {
    return { ...selection, escId: "", flightControllerId: "" };
  }

  return selection;
}
