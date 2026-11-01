import { z } from "zod";

/**
 * How a board's battery plug is attached — decides whether a different
 * battery plug can be swapped (battery-connector-compatibility.ts):
 * - "pigtail": the plug ends a power lead soldered to the board's pads (or
 *   comes loose to solder) — the 5" ESC's XT60; another plug can be
 *   soldered in its place;
 * - "board": the plug is part of the board (BT2.0/A30 socket of a whoop
 *   AIO) — not replaceable.
 */
export const POWER_CONNECTOR_MOUNTINGS = ["pigtail", "board"] as const;

export type PowerConnectorMounting = (typeof POWER_CONNECTOR_MOUNTINGS)[number];

export const powerConnectorMounting = (fieldName: string) =>
  z.enum(POWER_CONNECTOR_MOUNTINGS, {
    error: `${fieldName} doit valoir « pigtail » ou « board ».`,
  });
