import { describe, expect, it } from "vitest";
import type { CatalogFcEscStack } from "../../../features/catalog/get-fc-esc-stacks";
import {
  parseBuilderSelectionPayload,
  resolveParsedBuilderSelectionPayload,
  serializeBuilderSelectionPayload,
} from "./builder-selection-payload";
import { createEmptyBuilderSelectionIds } from "./builder-selection-state";
import type { LegacyBuilderSelectionIdsV1 } from "./builder-legacy-fc-esc-stack-selection";

const activeBundleId = "11111111-1111-4111-8111-111111111111";
const withdrawnBundleId = "22222222-2222-4222-8222-222222222222";

function stack(id: string, catalogStatus: "active" | "withdrawn") {
  return { id, catalogStatus } as CatalogFcEscStack;
}

function legacySelection(bundleId = activeBundleId): LegacyBuilderSelectionIdsV1 {
  return {
    frameId: "frame", propellerId: "prop", motorId: "motor", batteryId: "battery",
    escId: `bundle:${bundleId}:esc`,
    flightControllerId: `bundle:${bundleId}:flight-controller`,
    radioReceiverId: "", videoTransmitterId: "", gpsModuleId: "", buzzerId: "",
    fpvCameraId: "", videoAntennaId: "",
  };
}

function parseV1(selection: LegacyBuilderSelectionIdsV1) {
  const payload = parseBuilderSelectionPayload(JSON.stringify({ version: 1, selection }));
  if (!payload) throw new Error("Payload V1 attendu.");
  return payload;
}

describe("frontière des payloads builder V1/V2", () => {
  it("conserve la paire V1 jusqu'à sa résolution avec les catalogues actifs", () => {
    const payload = parseV1(legacySelection());
    expect(payload).toMatchObject({ version: 1, selection: legacySelection() });
    expect(resolveParsedBuilderSelectionPayload({ payload, catalogs: { fcEscStacks: [stack(activeBundleId, "active")], historicalFcEscStacks: [] } })).toMatchObject({
      fcEscStackId: activeBundleId, escId: "", flightControllerId: "",
    });
  });

  it("résout une paire V1 vers une stack retirée connue", () => {
    const payload = parseV1(legacySelection(withdrawnBundleId));
    expect(resolveParsedBuilderSelectionPayload({ payload, catalogs: { fcEscStacks: [], historicalFcEscStacks: [stack(withdrawnBundleId, "withdrawn")] } })).toMatchObject({
      fcEscStackId: withdrawnBundleId, escId: "", flightControllerId: "",
    });
  });

  it("n'assainit un bundle inconnu qu'au moment de la résolution", () => {
    const payload = parseV1(legacySelection("33333333-3333-4333-8333-333333333333"));
    expect(payload.selection.escId).toMatch(/^bundle:/);
    expect(resolveParsedBuilderSelectionPayload({ payload, catalogs: { fcEscStacks: [], historicalFcEscStacks: [] } })).toMatchObject({
      fcEscStackId: "", escId: "", flightControllerId: "",
    });
  });

  it("écrit toujours un payload V2 complet", () => {
    const selection = createEmptyBuilderSelectionIds();
    selection.frameId = "frame";
    expect(JSON.parse(serializeBuilderSelectionPayload(selection) ?? "")).toEqual({
      version: 2,
      selection,
    });
  });
});
