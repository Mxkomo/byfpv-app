import { normalizeCompatibilityString } from "./normalize-compatibility-string";

/**
 * Battery plug names as written on listings ("BT2.0", "BT 2.0", "XT60H",
 * "XT-60"…), reduced to one spelling. Anything else ("Non communiqué par le
 * fabricant" on a stack ESC, a typo) is not a connector the engine can
 * judge: canonicalizeBatteryConnector returns null and the rule stays
 * silent rather than failing every battery.
 */
const BATTERY_CONNECTOR_ALIASES: Readonly<Record<string, string>> = {
  "bt2.0": "BT2.0",
  bt2: "BT2.0",
  a30: "A30",
  "ph2.0": "PH2.0",
  ph2: "PH2.0",
  nx69: "NX69",
  "em2.0": "EM2.0",
  gnb27: "GNB27",
  xt30: "XT30",
  xt30h: "XT30",
  xt60: "XT60",
  xt60h: "XT60",
};

export function canonicalizeBatteryConnector(value: string): string | null {
  const key = normalizeCompatibilityString(value).replace(/[-_]/g, "");
  return BATTERY_CONNECTOR_ALIASES[key] ?? null;
}

/**
 * Plugs that mate with each other although their names differ:
 * - BT2.0 / A30: "cross-compatible" — an A30 pack officially fits a BT2.0
 *   quad, the reverse works unofficially (QuadMath, 1S whoop battery
 *   connectors guide; ChinaHobbyLine, PH2.0 vs BT2.0 vs A30);
 * - PH2.0 / NX69: NewBeeDrone's NX69 socket takes PH2.0 plugs (same
 *   QuadMath guide). Decided as a two-way equivalence for the catalog.
 * EM2.0, GNB27, XT30 and XT60 only mate with themselves.
 */
const BATTERY_CONNECTOR_EQUIVALENCE_GROUPS: readonly (readonly string[])[] = [
  ["BT2.0", "A30"],
  ["PH2.0", "NX69"],
];

/** Null when either name isn't a known connector (no verdict possible). */
export function areBatteryConnectorsCompatible(
  batteryConnector: string,
  deviceConnector: string,
): boolean | null {
  const battery = canonicalizeBatteryConnector(batteryConnector);
  const device = canonicalizeBatteryConnector(deviceConnector);
  if (battery === null || device === null) return null;
  if (battery === device) return true;
  return BATTERY_CONNECTOR_EQUIVALENCE_GROUPS.some(
    (group) => group.includes(battery) && group.includes(device),
  );
}
