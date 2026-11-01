import { areBatteryConnectorsCompatible, canonicalizeBatteryConnector } from "./battery-connector";
import type { CompatibilityCheckOutcome } from "./compatibility-verdict";
import type { PowerConnectorMounting } from "@/features/catalog/power-connector-mounting";

export const BATTERY_CONNECTOR_COMPATIBILITY_CODES = {
  fits: "BATTERY_CONNECTOR_FITS",
  replaceable: "BATTERY_CONNECTOR_PIGTAIL_TO_REPLACE",
  mismatch: "BATTERY_CONNECTOR_DIFFERS",
} as const;

type BatteryConnectorCompatibilityContext = {
  code: (typeof BATTERY_CONNECTOR_COMPATIBILITY_CODES)[keyof typeof BATTERY_CONNECTOR_COMPATIBILITY_CODES];
  batteryConnector: string;
  deviceConnector: string;
};

export type BatteryConnectorCompatibilityResult =
  CompatibilityCheckOutcome<BatteryConnectorCompatibilityContext>;

/** One socket the battery has to plug into: the plug name and how it is
 * attached (esc.power_connector_mounting / flight_controller.
 * battery_connector_mounting). A missing or null mounting is unknown. */
export type BatteryConnectorDevice = Readonly<{
  connector: string | null | undefined;
  mounting?: PowerConnectorMounting | null;
}>;

/**
 * Does the battery plug into the board it powers? The board's socket is the
 * ESC's power lead (esc.power_connector_type, 5") or the plug soldered on a
 * whoop AIO (flight_controller.battery_connector). When both are known, both
 * must take the battery; the first one that doesn't is reported. Returns
 * null when the battery's or every board's connector is unknown.
 *
 * A different plug on a solderable pigtail (mounting "pigtail": the 5" ESC's
 * XT60 lead) is a "warning": the pilot swaps the plug, the parts still fit.
 * On a plug integrated into the board (mounting "board": BT2.0/A30 on a
 * whoop AIO) or of unknown mounting, it stays incompatible — never assumed
 * replaceable. Reference builds accept only "compatible"
 * (reference-build-health.ts), so they still require a direct plug.
 */
export function checkBatteryConnectorCompatibility(
  batteryConnector: string | null | undefined,
  devices: readonly BatteryConnectorDevice[],
): BatteryConnectorCompatibilityResult | null {
  // Only connectors the engine recognizes count as known.
  const known = devices.filter(
    (device): device is BatteryConnectorDevice & { connector: string } =>
      typeof device.connector === "string" &&
      canonicalizeBatteryConnector(device.connector) !== null,
  );
  if (
    !batteryConnector ||
    canonicalizeBatteryConnector(batteryConnector) === null ||
    known.length === 0
  ) {
    return null;
  }

  const mismatches = known.filter(
    (device) => areBatteryConnectorsCompatible(batteryConnector, device.connector) === false,
  );

  if (mismatches.length === 0) {
    return {
      batteryConnector,
      deviceConnector: known[0]!.connector,
      verdict: "compatible",
      compatible: true,
      code: BATTERY_CONNECTOR_COMPATIBILITY_CODES.fits,
      message: `La prise ${batteryConnector} de la batterie se branche sur la prise ${known[0]!.connector}.`,
    };
  }

  const fixed = mismatches.find((device) => device.mounting !== "pigtail");
  if (fixed === undefined) {
    const deviceConnector = mismatches[0]!.connector;
    const message =
      `Prise à remplacer : la batterie a une prise ${batteryConnector} et le câble ` +
      `d'alimentation se termine par une prise ${deviceConnector}. Il faut souder une ` +
      `prise ${batteryConnector} à la place.`;
    return {
      batteryConnector,
      deviceConnector,
      verdict: "warning",
      compatible: true,
      code: BATTERY_CONNECTOR_COMPATIBILITY_CODES.replaceable,
      message,
      warningMessages: [message],
    };
  }

  const message = `La prise ${batteryConnector} de la batterie ne se branche pas sur la prise ${fixed.connector}.`;
  return {
    batteryConnector,
    deviceConnector: fixed.connector,
    verdict: "incompatible",
    compatible: false,
    code: BATTERY_CONNECTOR_COMPATIBILITY_CODES.mismatch,
    message,
    incompatibilityMessages: [message],
  };
}
