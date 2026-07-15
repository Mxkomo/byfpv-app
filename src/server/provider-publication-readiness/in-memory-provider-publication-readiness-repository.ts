import {
  ProviderPublicationReadinessError,
  toSafeProviderPublicationReadinessRepositoryError,
} from "./provider-publication-readiness-errors";
import type {
  ProviderPublicationReadinessExtractionSource,
  ProviderPublicationReadinessRepository,
  ProviderPublicationReadinessSource,
} from "./provider-publication-readiness-types";

export type InMemoryProviderPublicationReadinessSource = {
  providerProduct: ProviderPublicationReadinessSource["providerProduct"];
  extractions?: readonly ProviderPublicationReadinessExtractionSource[];
};

export function createInMemoryProviderPublicationReadinessRepository({
  sources = [],
  failReads = false,
}: {
  sources?: readonly InMemoryProviderPublicationReadinessSource[];
  failReads?: boolean;
} = {}) {
  const storedSources = sources.map((source) => ({
    providerProduct: { ...source.providerProduct },
    extractions: (source.extractions ?? []).map((extraction) =>
      extraction.category === "propeller"
        ? {
            ...extraction,
            specifications: { ...extraction.specifications },
          }
        : { ...extraction },
    ),
  }));
  const reads: Array<{ providerProductId: string; extractorVersion: string }> = [];

  const repository: ProviderPublicationReadinessRepository = {
    async getPropellerReadinessSource(input) {
      reads.push({ ...input });

      if (failReads) {
        throw toSafeProviderPublicationReadinessRepositoryError(
          new Error("database unavailable"),
          "Lecture des données de readiness de publication impossible.",
        );
      }

      const source = storedSources.find(
        (candidate) => candidate.providerProduct.id === input.providerProductId,
      );

      if (!source) {
        return null;
      }

      const extraction =
        source.extractions.find(
          (candidate) => candidate.extractorVersion === input.extractorVersion,
        ) ?? null;

      return {
        providerProduct: { ...source.providerProduct },
        extraction: extraction
          ? extraction.category === "propeller"
            ? {
                ...extraction,
                specifications: { ...extraction.specifications },
              }
            : { ...extraction }
          : null,
      };
    },
  };

  return {
    repository,
    sources: storedSources,
    reads,
    mutationCount: 0,
    fail(errorMessage: string): never {
      throw new ProviderPublicationReadinessError(
        "repository-error",
        errorMessage,
      );
    },
  };
}
