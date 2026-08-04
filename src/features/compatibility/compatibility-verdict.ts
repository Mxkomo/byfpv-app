export type CompatibilityVerdict =
  | "compatible"
  | "warning"
  | "incompatible"
  | "missing-data"
  | "unknown";

export type CompatibilityMissingField = Readonly<{
  component: string;
  field: string;
}>;

export type CompatibilityCheckOutcome<
  TContext extends Record<string, unknown> = Record<string, never>,
> = TContext &
  (
    | {
        verdict: "compatible";
        compatible: true;
        message: string;
      }
    | {
        verdict: "warning";
        compatible: true;
        message: string;
        warningMessages: string[];
      }
    | {
        verdict: "incompatible";
        compatible: false;
        message: string;
        incompatibilityMessages: string[];
      }
    | {
        verdict: "missing-data";
        compatible: false;
        message: string;
        missingFields: CompatibilityMissingField[];
      }
    | {
        verdict: "unknown";
        compatible: false;
        message: string;
      }
  );
