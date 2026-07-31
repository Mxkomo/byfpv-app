export const PROVIDER_PRODUCT_VARIANT_RESOLUTION_STATUSES = [
  "not-required",
  "resolved",
  "ambiguous",
  "unavailable",
] as const;

export type ProviderProductVariantResolutionStatus =
  (typeof PROVIDER_PRODUCT_VARIANT_RESOLUTION_STATUSES)[number];

export type MotorVariantCandidate = Readonly<{
  kv: number | null;
  batteryCells: number | null;
  motorSize: string | null;
}>;

export function isMotorVariantCandidate(
  value: unknown,
): value is MotorVariantCandidate {
  return Boolean(
    value !== null &&
      typeof value === "object" &&
      "kv" in value &&
      (value.kv === null ||
        (typeof value.kv === "number" &&
          Number.isInteger(value.kv) &&
          value.kv > 0)) &&
      "batteryCells" in value &&
      (value.batteryCells === null ||
        (typeof value.batteryCells === "number" &&
          Number.isInteger(value.batteryCells) &&
          value.batteryCells > 0)) &&
      "motorSize" in value &&
      (value.motorSize === null || typeof value.motorSize === "string"),
  );
}

export type ProviderProductVariantResolutionOrigin =
  | "analyzer"
  | "review-manual-resolution"
  | "review-manual-cancellation";

export type ProviderProductVariantResolution = Readonly<{
  providerProductId: string;
  status: ProviderProductVariantResolutionStatus;
  candidates: readonly MotorVariantCandidate[];
  resolvedVariantId: string | null;
  resolvedCandidate: MotorVariantCandidate | null;
  sourceSnapshotId: string | null;
  analyzerVersion: string;
  resolutionOrigin: ProviderProductVariantResolutionOrigin;
  updatedAt: Date;
}>;

export type SaveProviderProductVariantResolutionInput = Readonly<{
  providerProductId: string;
  status: ProviderProductVariantResolutionStatus;
  candidates: readonly MotorVariantCandidate[];
  resolvedVariantId: string | null;
  resolvedCandidate: MotorVariantCandidate | null;
  sourceSnapshotId: string;
  analyzerVersion: string;
  resolutionOrigin?: ProviderProductVariantResolutionOrigin;
  observedAt: Date;
}>;

export type ProviderProductVariantResolutionRepository = Readonly<{
  saveResolution(
    input: SaveProviderProductVariantResolutionInput,
  ): Promise<ProviderProductVariantResolution>;
  getResolution(
    providerProductId: string,
  ): Promise<ProviderProductVariantResolution | null>;
}>;
