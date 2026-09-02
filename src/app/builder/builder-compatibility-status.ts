export type CompatibilityStatus =
  | "compatible"
  | "warning"
  | "missing-data"
  | "incompatible";

type CompatibilityResultLike = {
  compatible: boolean;
  verdict?: string;
};

/**
 * Classifies a single compatibility check result into the four-state
 * status the Builder selection UI renders. Functions migrated to
 * CompatibilityCheckOutcome (see compatibility-verdict.ts) carry a
 * `verdict` field distinguishing "missing-data" and "warning" from a real
 * "incompatible" — older, unmigrated check functions only expose
 * `compatible`, so a null-eligible field can never desync `verdict` and
 * `compatible` (they simply omit `verdict`) and this always falls back to
 * the boolean.
 */
export function classifyCompatibilityResult(
  result: CompatibilityResultLike,
): CompatibilityStatus {
  if (result.verdict === "missing-data") {
    return "missing-data";
  }

  if (result.verdict === "warning") {
    return "warning";
  }

  if (result.verdict !== undefined) {
    return result.verdict === "incompatible" ? "incompatible" : "compatible";
  }

  return result.compatible ? "compatible" : "incompatible";
}

/**
 * Aggregates the per-check statuses that determine whether a single
 * catalog option is selectable. A real incompatible always wins; missing
 * data outranks a warning (less is known), and either only downgrades the
 * option to a caveat badge, never to a hard block.
 */
export function aggregateCompatibilityStatuses(
  statuses: readonly CompatibilityStatus[],
): CompatibilityStatus {
  if (statuses.some((status) => status === "incompatible")) {
    return "incompatible";
  }

  if (statuses.some((status) => status === "missing-data")) {
    return "missing-data";
  }

  if (statuses.some((status) => status === "warning")) {
    return "warning";
  }

  return "compatible";
}

/**
 * Picks the human-readable explanation for a non-compatible result.
 * Migrated check functions leave `incompatibilityMessages` empty on the
 * missing-data branch (only `message` is populated there — see e.g.
 * flight-controller-radio-receiver-video-transmitter-gps-module-
 * compatibility.ts), so falling back to `message` is required, not
 * optional, to avoid silently dropping the explanation shown to the user.
 */
export function collectCompatibilityMessages(
  result: { message: string; incompatibilityMessages?: readonly string[] },
  status: CompatibilityStatus,
): string[] {
  if (status === "compatible") {
    return [];
  }

  if (result.incompatibilityMessages && result.incompatibilityMessages.length > 0) {
    return [...result.incompatibilityMessages];
  }

  return [result.message];
}
