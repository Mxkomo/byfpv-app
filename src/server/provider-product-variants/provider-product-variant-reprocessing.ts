import {
  analyzeMotorProviderVariants,
  MOTOR_VARIANT_ANALYZER_VERSION,
  shouldPreserveManualMotorVariantResolution,
  type MotorVariantAnalysis,
} from "./motor-variant-resolution";
import type {
  ProviderProductVariantResolution,
  ProviderProductVariantResolutionRepository,
} from "./provider-product-variant-types";

export type ProviderProductVariantReprocessingSource = Readonly<{
  providerProductId: string;
  provider: "aliexpress";
  externalProductId: string;
  title: string | null;
  snapshotTitle: string | null;
  classificationCategory: string | null;
  sourceSnapshotId: string;
}>;

export type ProviderProductVariantReprocessingSourceRepository = Readonly<{
  getSource(input: Readonly<{
    provider: "aliexpress";
    providerProductId?: string;
    externalProductId?: string;
  }>): Promise<ProviderProductVariantReprocessingSource | null>;
}>;

export type ReprocessProviderProductVariantsInput = Readonly<{
  provider: "aliexpress";
  providerProductId?: string;
  externalProductId?: string;
}>;

export type ReprocessProviderProductVariantsResult = Readonly<{
  providerProductId: string;
  externalProductId: string;
  sourceSnapshotId: string;
  status: MotorVariantAnalysis["status"];
  candidates: MotorVariantAnalysis["candidates"];
  changed: boolean;
}>;

function normalizeOptionalIdentifier(value: string | undefined) {
  const normalized = value?.trim();
  return normalized ? normalized : undefined;
}

export function normalizeProviderProductVariantReprocessingInput(
  input: ReprocessProviderProductVariantsInput,
) {
  const providerProductId = normalizeOptionalIdentifier(input.providerProductId);
  const externalProductId = normalizeOptionalIdentifier(input.externalProductId);

  if (
    input.provider !== "aliexpress" ||
    Number(Boolean(providerProductId)) + Number(Boolean(externalProductId)) !== 1
  ) {
    throw new Error(
      "Indiquez exactement un providerProductId ou un externalProductId AliExpress.",
    );
  }

  return { provider: input.provider, providerProductId, externalProductId } as const;
}

function sameCandidateLists(
  left: ProviderProductVariantResolution["candidates"],
  right: MotorVariantAnalysis["candidates"],
) {
  return JSON.stringify(left) === JSON.stringify(right);
}

function isCurrentResolution(
  current: ProviderProductVariantResolution | null,
  analysis: MotorVariantAnalysis,
  sourceSnapshotId: string,
) {
  return Boolean(
    current &&
      current.status === analysis.status &&
      current.resolvedVariantId === null &&
      current.resolvedCandidate === null &&
      current.sourceSnapshotId === sourceSnapshotId &&
      current.analyzerVersion === MOTOR_VARIANT_ANALYZER_VERSION &&
      sameCandidateLists(current.candidates, analysis.candidates),
  );
}

export async function reprocessProviderProductVariants({
  sourceRepository,
  resolutionRepository,
  input,
  clock = { now: () => new Date() },
}: Readonly<{
  sourceRepository: ProviderProductVariantReprocessingSourceRepository;
  resolutionRepository: ProviderProductVariantResolutionRepository;
  input: ReprocessProviderProductVariantsInput;
  clock?: { now(): Date };
}>): Promise<ReprocessProviderProductVariantsResult> {
  const normalized = normalizeProviderProductVariantReprocessingInput(input);
  const source = await sourceRepository.getSource(normalized);

  if (!source) {
    throw new Error("Produit fournisseur local introuvable.");
  }

  const analysis = analyzeMotorProviderVariants({
    category: source.classificationCategory === "motor" ? "motor" : "unknown",
    title: source.title ?? source.snapshotTitle,
  });

  if (source.classificationCategory !== "motor") {
    return {
      providerProductId: source.providerProductId,
      externalProductId: source.externalProductId,
      sourceSnapshotId: source.sourceSnapshotId,
      status: analysis.status,
      candidates: analysis.candidates,
      changed: false,
    };
  }

  const current = await resolutionRepository.getResolution(
    source.providerProductId,
  );

  if (current && shouldPreserveManualMotorVariantResolution(current)) {
    return {
      providerProductId: source.providerProductId,
      externalProductId: source.externalProductId,
      sourceSnapshotId: source.sourceSnapshotId,
      status: current.status,
      candidates: current.candidates,
      changed: false,
    };
  }

  if (isCurrentResolution(current, analysis, source.sourceSnapshotId)) {
    return {
      providerProductId: source.providerProductId,
      externalProductId: source.externalProductId,
      sourceSnapshotId: source.sourceSnapshotId,
      status: analysis.status,
      candidates: analysis.candidates,
      changed: false,
    };
  }

  await resolutionRepository.saveResolution({
    providerProductId: source.providerProductId,
    status: analysis.status,
    candidates: analysis.candidates,
    resolvedVariantId: null,
    resolvedCandidate: null,
    sourceSnapshotId: source.sourceSnapshotId,
    analyzerVersion: MOTOR_VARIANT_ANALYZER_VERSION,
    observedAt: clock.now(),
  });

  return {
    providerProductId: source.providerProductId,
    externalProductId: source.externalProductId,
    sourceSnapshotId: source.sourceSnapshotId,
    status: analysis.status,
    candidates: analysis.candidates,
    changed: true,
  };
}
