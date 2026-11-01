import { canonicalizeVideoSystem } from "./video-transmitter-fpv-camera-compatibility";

/** Matches next-intl's translator signature (`useTranslations()` with no
 * namespace, or `createTranslator({ locale, messages })`) so callers can
 * pass either straight through — see builder-component-comparison.ts's
 * forced-French translator for the one deliberately non-localized page. */
export type CompatTranslator = (
  key: string,
  params?: Record<string, string | number | Date>,
) => string;

const SHORT_VARIANT_CODES = new Set<string>([
  "FLIGHT_CONTROLLER_HAS_TOO_FEW_UARTS_FOR_RADIO_RECEIVER_VIDEO_TRANSMITTER_AND_GPS_MODULE",
]);

const VIDEO_SYSTEM_MATCHES_CODE =
  "VIDEO_TRANSMITTER_VIDEO_SYSTEM_MATCHES_FPV_CAMERA_VIDEO_SYSTEM";
const FREQUENCY_MISMATCH_CODE = "VIDEO_FREQUENCY_MISMATCH";
const CONNECTOR_MISMATCH_CODE = "VIDEO_CONNECTOR_MISMATCH";

type CompatibilityResultLike = { code: string } & Record<string, unknown>;

const NON_PARAM_FIELDS = new Set([
  "code",
  "message",
  "compatible",
  "verdict",
  "incompatibilityMessages",
  "warningMessages",
  "missingFields",
]);

/** Derives the ICU params for a `Compat.<code>` message from a
 * compatibility check result's own raw context fields (already present on
 * every result alongside `code` — see e.g. frame-propeller-compatibility.ts).
 * Only string/number fields are kept — every `Compat` template interpolates
 * plain values, never the engine's own arrays/booleans — plus a few
 * display-ready strings the templates need but the engine only exposes as
 * raw arrays/numbers (e.g. a mount-pattern list joined for display). */
function buildParams(
  result: CompatibilityResultLike,
): Record<string, string | number> {
  const params: Record<string, string | number> = {};

  for (const [key, value] of Object.entries(result)) {
    if (
      !NON_PARAM_FIELDS.has(key) &&
      (typeof value === "string" || typeof value === "number")
    ) {
      params[key] = value;
    }
  }

  if (Array.isArray(result.frameMotorMountPatternsMm)) {
    params.frameMotorMountPatternsDisplay = (
      result.frameMotorMountPatternsMm as string[]
    )
      .map((pattern) => `${pattern} mm`)
      .join(", ");
  }

  if (Array.isArray(result.frameStackMountPatternsMm)) {
    params.frameStackMountPatternsDisplay = (
      result.frameStackMountPatternsMm as string[]
    )
      .map((pattern) => `${pattern} mm`)
      .join(", ");
  }

  if (Array.isArray(result.frameCameraWidthsMm)) {
    params.frameCameraWidthsDisplay = (result.frameCameraWidthsMm as number[])
      .map((width) => `${width} mm`)
      .join(", ");
  }

  if (Array.isArray(result.frameDigitalVtxMountPatternsMm)) {
    params.frameDigitalVtxMountPatternsDisplay = (
      result.frameDigitalVtxMountPatternsMm as string[]
    )
      .map((pattern) => `${pattern} mm`)
      .join(", ");
  }

  if (Array.isArray(result.systemMountPatternsMm)) {
    params.systemMountPatternsDisplay = (result.systemMountPatternsMm as string[])
      .map((pattern) => `${pattern} mm`)
      .join(", ");
  }

  if (typeof result.remainingUartCount === "number") {
    params.remainingUartAbs = Math.abs(result.remainingUartCount);
  }

  return params;
}

/** Resolves a compatibility check result's `code` (plus its own raw
 * context fields) against the `Compat` namespace, instead of relying on
 * the engine's pre-formatted French `.message`. `t` must be a translator
 * with access to the root message tree (keys are passed fully qualified,
 * e.g. "Compat.PROP_DIAMETER_FITS_FRAME"). */
export function resolveCompatibilityMessage(
  t: CompatTranslator,
  result: CompatibilityResultLike,
): string {
  const { code } = result;
  const params = buildParams(result);

  if (code === VIDEO_SYSTEM_MATCHES_CODE) {
    const vtx = result.videoTransmitterVideoSystem as string;
    const camera = result.fpvCameraVideoSystem as string;

    if (vtx !== camera) {
      params.family = canonicalizeVideoSystem(vtx);
      return t(`Compat.${code}_FAMILY`, params);
    }
  }

  return t(`Compat.${code}`, params);
}

/** Same as resolveCompatibilityMessage, but resolves the shorter variant
 * used for `incompatibilityMessages` on the two GPS UART-budget codes
 * whose full `.message` appends a redundant "insufficient budget" clause
 * (see flight-controller-gps-module-compatibility.ts and
 * flight-controller-radio-receiver-video-transmitter-gps-module-
 * compatibility.ts). */
function resolveCompatibilityShortMessage(
  t: CompatTranslator,
  result: CompatibilityResultLike,
): string {
  const { code } = result;
  const params = buildParams(result);

  if (SHORT_VARIANT_CODES.has(code)) {
    return t(`Compat.${code}_SHORT`, params);
  }

  return t(`Compat.${code}`, params);
}

/** Resolves the message(s) to display for a non-compatible result,
 * mirroring collectCompatibilityMessages' choice between the engine's
 * `message` and `incompatibilityMessages` fields — without depending on
 * the actual (French) string content of either, only on `code` and
 * whether `incompatibilityMessages` is populated. The two-message case is
 * specific to video-transmitter-video-antenna-compatibility.ts's combined
 * frequency+connector mismatch. */
export function resolveCompatibilityDisplayMessages(
  t: CompatTranslator,
  result: CompatibilityResultLike & {
    incompatibilityMessages?: readonly unknown[];
  },
  status: "compatible" | "warning" | "missing-data" | "incompatible",
): string[] {
  if (status === "compatible") {
    return [];
  }

  const params = buildParams(result);

  switch (result.code) {
    case "VIDEO_TRANSMITTER_FREQUENCY_DIFFERS_FROM_VIDEO_ANTENNA":
      return [t(`Compat.${FREQUENCY_MISMATCH_CODE}`, params)];
    case "VIDEO_TRANSMITTER_CONNECTOR_DIFFERS_FROM_VIDEO_ANTENNA":
      return [t(`Compat.${CONNECTOR_MISMATCH_CODE}`, params)];
    case "VIDEO_TRANSMITTER_FREQUENCY_AND_CONNECTOR_DIFFER_FROM_VIDEO_ANTENNA":
      return [
        t(`Compat.${FREQUENCY_MISMATCH_CODE}`, params),
        t(`Compat.${CONNECTOR_MISMATCH_CODE}`, params),
      ];
    default:
      break;
  }

  const hasIncompatibilityMessages =
    Array.isArray(result.incompatibilityMessages) &&
    result.incompatibilityMessages.length > 0;

  if (!hasIncompatibilityMessages) {
    return [resolveCompatibilityMessage(t, result)];
  }

  return [resolveCompatibilityShortMessage(t, result)];
}
