import { areBatteryConnectorsCompatible, canonicalizeBatteryConnector } from "./battery-connector";
import type { CompatibilityCheckOutcome } from "./compatibility-verdict";

export const BATTERY_CONNECTOR_COMPATIBILITY_CODES = {
  fits: "BATTERY_CONNECTOR_FITS",
  mismatch: "BATTERY_CONNECTOR_DIFFERS",
} as const;

type BatteryConnectorCompatibilityContext = {
  code: (typeof BATTERY_CONNECTOR_COMPATIBILITY_CODES)[keyof typeof BATTERY_CONNECTOR_COMPATIBILITY_CODES];
  batteryConnector: string;
  deviceConnector: string;
};

export type BatteryConnectorCompatibilityResult =
  CompatibilityCheckOutcome<BatteryConnectorCompatibilityContext>;

/**
 * Does the battery plug into the board it powers? The board's socket is the
 * ESC's power lead (esc.power_connector_type, 5") or the plug soldered on a
 * whoop AIO (flight_controller.battery_connector). When both are known, both
 * must take the battery; the first one that doesn't is reported. Returns
 * null when the battery's or every board's connector is unknown.
 */
export function checkBatteryConnectorCompatibility(
  batteryConnector: string | null | undefined,
  deviceConnectors: readonly (string | null | undefined)[],
): BatteryConnectorCompatibilityResult | null {
  // Only connectors the engine recognizes count as known.
  const known = deviceConnectors.filter(
    (connector): connector is string =>
      typeof connector === "string" && canonicalizeBatteryConnector(connector) !== null,
  );
  if (
    !batteryConnector ||
    canonicalizeBatteryConnector(batteryConnector) === null ||
    known.length === 0
  ) {
    return null;
  }

  const mismatch = known.find(
    (deviceConnector) => areBatteryConnectorsCompatible(batteryConnector, deviceConnector) === false,
  );

  if (mismatch === undefined) {
    return {
      batteryConnector,
      deviceConnector: known[0]!,
      verdict: "compatible",
      compatible: true,
      code: BATTERY_CONNECTOR_COMPATIBILITY_CODES.fits,
      message: `La prise ${batteryConnector} de la batterie se branche sur la prise ${known[0]}.`,
    };
  }

  const message = `La prise ${batteryConnector} de la batterie ne se branche pas sur la prise ${mismatch}.`;
  return {
    batteryConnector,
    deviceConnector: mismatch,
    verdict: "incompatible",
    compatible: false,
    code: BATTERY_CONNECTOR_COMPATIBILITY_CODES.mismatch,
    message,
    incompatibilityMessages: [message],
  };
}
