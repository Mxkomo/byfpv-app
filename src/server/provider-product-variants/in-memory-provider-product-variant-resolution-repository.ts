import type {
  ProviderProductVariantResolution,
  ProviderProductVariantResolutionRepository,
} from "./provider-product-variant-types";

export function createInMemoryProviderProductVariantResolutionRepository() {
  const resolutions = new Map<string, ProviderProductVariantResolution>();
  const resolutionEvents: ProviderProductVariantResolution[] = [];
  const repository: ProviderProductVariantResolutionRepository = {
    async saveResolution(input) {
      const resolution = {
        providerProductId: input.providerProductId,
        status: input.status,
        candidates: structuredClone(input.candidates),
        resolvedVariantId: input.resolvedVariantId,
        resolvedCandidate: structuredClone(input.resolvedCandidate),
        sourceSnapshotId: input.sourceSnapshotId,
        analyzerVersion: input.analyzerVersion,
        resolutionOrigin: input.resolutionOrigin ?? "analyzer",
        updatedAt: new Date(input.observedAt),
      } satisfies ProviderProductVariantResolution;
      resolutions.set(input.providerProductId, resolution);
      resolutionEvents.push(resolution);
      return resolution;
    },
    async getResolution(providerProductId) {
      return resolutions.get(providerProductId) ?? null;
    },
  };
  return { repository, resolutions, resolutionEvents };
}
