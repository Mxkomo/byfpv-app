import { AliExpressMarketOfferIngestionError } from "./aliexpress-market-offer-ingestion-errors";
import type {
  AliExpressMarketOfferIngestionRepository,
  ListProviderMarketOfferRefreshCandidatesInput,
  ProviderMarketOfferRefreshCandidate,
} from "./aliexpress-market-offer-ingestion-types";

type SeedCandidate = ProviderMarketOfferRefreshCandidate & {
  reviewStatus?: "pending" | "approved" | "rejected";
};

function cloneCandidate(
  candidate: ProviderMarketOfferRefreshCandidate,
): ProviderMarketOfferRefreshCandidate {
  return {
    providerProductId: candidate.providerProductId,
    externalProductId: candidate.externalProductId,
  };
}

function normalizeLimit(input: ListProviderMarketOfferRefreshCandidatesInput) {
  if (!Number.isInteger(input.limit) || input.limit < 1 || input.limit > 50) {
    throw new AliExpressMarketOfferIngestionError(
      "invalid-input",
      "Limite de sélection d’offres marché invalide.",
    );
  }
}

export function createInMemoryAliExpressMarketOfferIngestionRepository({
  candidates = [],
  failWithUnknownRepositoryError = false,
}: {
  candidates?: SeedCandidate[];
  failWithUnknownRepositoryError?: boolean;
} = {}): AliExpressMarketOfferIngestionRepository {
  const store = candidates.map((candidate) => ({
    ...candidate,
    reviewStatus: candidate.reviewStatus ?? "approved",
  }));

  return {
    async listProviderMarketOfferRefreshCandidates(input) {
      try {
        if (failWithUnknownRepositoryError) {
          throw new Error("raw repository failure");
        }

        normalizeLimit(input);

        return store
          .filter((candidate) => candidate.externalProductId.trim() !== "")
          .filter(
            (candidate) =>
              !input.approvedOnly || candidate.reviewStatus === "approved",
          )
          .sort((left, right) => {
            const productComparison = left.providerProductId.localeCompare(
              right.providerProductId,
            );

            if (productComparison !== 0) {
              return productComparison;
            }

            return left.externalProductId.localeCompare(right.externalProductId);
          })
          .slice(0, input.limit)
          .map(cloneCandidate);
      } catch (error) {
        if (error instanceof AliExpressMarketOfferIngestionError) {
          throw error;
        }

        throw new AliExpressMarketOfferIngestionError(
          "repository-error",
          "Sélection des produits fournisseur impossible.",
        );
      }
    },
  };
}
