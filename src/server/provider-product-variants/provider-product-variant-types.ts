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

export type ProviderProductVariantResolution = Readonly<{
  providerProductId: string;
  status: ProviderProductVariantResolutionStatus;
  candidates: readonly MotorVariantCandidate[];
  resolvedVariantId: string | null;
  sourceSnapshotId: string | null;
  analyzerVersion: string;
  updatedAt: Date;
}>;

export type SaveProviderProductVariantResolutionInput = Readonly<{
  providerProductId: string;
  status: ProviderProductVariantResolutionStatus;
  candidates: readonly MotorVariantCandidate[];
  resolvedVariantId: string | null;
  sourceSnapshotId: string;
  analyzerVersion: string;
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
