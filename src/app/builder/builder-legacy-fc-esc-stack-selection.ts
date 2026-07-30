import { createEmptyBuilderSelectionIds } from "./builder-selection-state";
import type { BuilderSelectionIds } from "./builder-battery-selection";

const LEGACY_MEMBER = /^bundle:([^:]+):(flight-controller|esc)$/;

export type LegacyBuilderSelectionIdsV1 = Readonly<{
  frameId: string;
  propellerId: string;
  motorId: string;
  batteryId: string;
  escId: string;
  flightControllerId: string;
  radioReceiverId: string;
  videoTransmitterId: string;
  gpsModuleId: string;
  buzzerId: string;
  fpvCameraId: string;
  videoAntennaId: string;
}>;

export function parseLegacyBuilderFcEscStackMemberId(id: string) {
  const match = LEGACY_MEMBER.exec(id);
  return match ? { bundleId: match[1], role: match[2] } : null;
}

export function createLegacyBuilderFcEscStackMemberId(
  bundleId: string,
  role: "flight-controller" | "esc",
) {
  return `bundle:${bundleId}:${role}`;
}

export function areLegacyBuilderFcEscStackMembersPaired(
  escId: string,
  flightControllerId: string,
) {
  const esc = parseLegacyBuilderFcEscStackMemberId(escId);
  const flightController = parseLegacyBuilderFcEscStackMemberId(
    flightControllerId,
  );
  return (
    esc?.role === "esc" &&
    flightController?.role === "flight-controller" &&
    esc.bundleId === flightController.bundleId
  );
}

/** @deprecated Boundary-only aliases retained for persisted v1 tests. */
export const parseBuilderFcEscStackMemberId = parseLegacyBuilderFcEscStackMemberId;
/** @deprecated Boundary-only aliases retained for persisted v1 tests. */
export const createBuilderFcEscStackMemberId = createLegacyBuilderFcEscStackMemberId;
/** @deprecated Boundary-only aliases retained for persisted v1 tests. */
export const areBuilderFcEscStackMembersPaired = areLegacyBuilderFcEscStackMembersPaired;

/** Boundary-only migration for persisted v1 selections. Modern builder code
 * receives a native bundle id and never recreates synthetic member ids. */
export function migrateLegacyFcEscStackSelection(
  selection: LegacyBuilderSelectionIdsV1,
  knownBundleIds: ReadonlySet<string>,
): BuilderSelectionIds {
  const migrated = { ...createEmptyBuilderSelectionIds(), ...selection };
  const esc = parseLegacyBuilderFcEscStackMemberId(selection.escId);
  const fc = parseLegacyBuilderFcEscStackMemberId(selection.flightControllerId);

  if (
    esc?.role === "esc" &&
    fc?.role === "flight-controller" &&
    esc.bundleId === fc.bundleId &&
    knownBundleIds.has(esc.bundleId)
  ) {
    return { ...migrated, fcEscStackId: esc.bundleId, escId: "", flightControllerId: "" };
  }

  if (esc || fc) return { ...migrated, escId: "", flightControllerId: "" };
  return migrated;
}
