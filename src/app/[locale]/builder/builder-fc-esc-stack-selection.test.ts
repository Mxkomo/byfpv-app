import { describe, expect, it } from "vitest";
import {
  removeFcEscStack,
  selectFcEscStack,
  selectStandaloneEsc,
  selectStandaloneFlightController,
} from "./builder-fc-esc-stack-selection";
import { updateSelectionAfterEscChange } from "./builder-flight-controller-selection";
import { updateSelectionAfterFlightControllerChange } from "./builder-radio-receiver-selection";
import { createEmptyBuilderSelectionIds } from "./builder-selection-state";
import { isBuilderElectronicsGroupComplete } from "./builder-battery-selection";

const bundleId = "11111111-1111-4111-8111-111111111111";

describe("atomic FC + ESC stack selection", () => {
  it("sélectionne un ESC autonome sans créer de membre synthétique", () => {
    const empty = createEmptyBuilderSelectionIds();
    const selection = updateSelectionAfterEscChange(empty, "standalone-esc");

    expect(selection).toMatchObject({
      fcEscStackId: "",
      escId: "standalone-esc",
      flightControllerId: "",
    });
    expect(Object.values(selection).some((id) => id.startsWith("bundle:"))).toBe(false);
  });

  it("conserve l'ESC autonome quand le FC autonome est remplacé", () => {
    const selected = {
      ...createEmptyBuilderSelectionIds(),
      escId: "standalone-esc",
    };

    const nextSelection = updateSelectionAfterFlightControllerChange(
      selected,
      "standalone-fc",
    );
    expect(nextSelection).toMatchObject({
      fcEscStackId: "",
      escId: "standalone-esc",
      flightControllerId: "standalone-fc",
    });
    expect(Object.values(nextSelection).some((id) => id.startsWith("bundle:"))).toBe(false);
  });

  it("uses one native id and clears both standalone slots", () => {
    const selected = selectFcEscStack(createEmptyBuilderSelectionIds(), bundleId);
    expect(selected).toMatchObject({
      fcEscStackId: bundleId,
      escId: "",
      flightControllerId: "",
    });
  });

  it("switches explicitly back to standalone electronics", () => {
    const stack = selectFcEscStack(createEmptyBuilderSelectionIds(), bundleId);
    expect(selectStandaloneEsc(stack, "esc-alone")).toMatchObject({
      fcEscStackId: "",
      escId: "esc-alone",
      flightControllerId: "",
    });
    expect(selectStandaloneFlightController(stack, "fc-alone")).toMatchObject({
      fcEscStackId: "",
      flightControllerId: "fc-alone",
    });
    expect(removeFcEscStack(stack).fcEscStackId).toBe("");
  });

  it("conserve le FC autonome quand l'ESC est remplacé", () => {
    const selected = {
      ...createEmptyBuilderSelectionIds(),
      escId: "esc-a",
      flightControllerId: "fc-a",
    };

    const next = selectStandaloneEsc(selected, "esc-b");

    expect(next).toMatchObject({
      fcEscStackId: "",
      escId: "esc-b",
      flightControllerId: "fc-a",
    });
    expect(Object.values(next).some((id) => id.startsWith("bundle:"))).toBe(false);
  });

  it("conserve l'ESC autonome quand le FC est remplacé", () => {
    const selected = {
      ...createEmptyBuilderSelectionIds(),
      escId: "esc-a",
      flightControllerId: "fc-a",
    };

    const next = selectStandaloneFlightController(selected, "fc-b");

    expect(next).toMatchObject({
      fcEscStackId: "",
      escId: "esc-a",
      flightControllerId: "fc-b",
    });
    expect(Object.values(next).some((id) => id.startsWith("bundle:"))).toBe(false);
  });

  it("calcule la complétude du groupe électronique", () => {
    expect(isBuilderElectronicsGroupComplete(createEmptyBuilderSelectionIds())).toBe(false);
    expect(isBuilderElectronicsGroupComplete({ ...createEmptyBuilderSelectionIds(), fcEscStackId: bundleId })).toBe(true);
    expect(isBuilderElectronicsGroupComplete({ ...createEmptyBuilderSelectionIds(), escId: "esc" })).toBe(false);
    expect(isBuilderElectronicsGroupComplete({ ...createEmptyBuilderSelectionIds(), flightControllerId: "fc" })).toBe(false);
    expect(isBuilderElectronicsGroupComplete({ ...createEmptyBuilderSelectionIds(), escId: "esc", flightControllerId: "fc" })).toBe(true);
  });
});
