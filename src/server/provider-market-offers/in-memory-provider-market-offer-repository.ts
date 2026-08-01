import { SUPPORTED_MARKETS } from "../../lib/market/market-context";
import { ProviderMarketOfferError } from "./provider-market-offer-errors";
import type {
  NormalizedProviderMarketOfferObservationInput,
  ProviderMarketOffer,
  ProviderMarketOfferObservation,
  ProviderMarketOfferRepository,
} from "./provider-market-offer-types";

function offerKey(
  providerProductId: string,
  countryCode: string,
  scope: ProviderMarketOffer["scope"],
  providerVariantId: string | null,
) {
  return `${providerProductId}:${countryCode}:${scope}:${providerVariantId ?? "listing"}`;
}

function cloneOffer(offer: ProviderMarketOffer): ProviderMarketOffer {
  return {
    ...offer,
    price: offer.price ? { ...offer.price } : null,
    currentObservedAt: new Date(offer.currentObservedAt),
    firstSeenAt: new Date(offer.firstSeenAt),
    lastSeenAt: new Date(offer.lastSeenAt),
    createdAt: new Date(offer.createdAt),
    updatedAt: new Date(offer.updatedAt),
  };
}

function cloneObservation(
  observation: ProviderMarketOfferObservation,
): ProviderMarketOfferObservation {
  return {
    ...observation,
    price: observation.price ? { ...observation.price } : null,
    observedAt: new Date(observation.observedAt),
    createdAt: new Date(observation.createdAt),
  };
}

function toObservation(
  id: string,
  marketOfferId: string,
  input: NormalizedProviderMarketOfferObservationInput,
): ProviderMarketOfferObservation {
  return {
    scope: input.scope,
    providerVariantId: input.providerVariantId,
    id,
    marketOfferId,
    availabilityStatus: input.availabilityStatus,
    price: input.price ? { ...input.price } : null,
    productUrl: input.productUrl,
    affiliateUrl: input.affiliateUrl,
    sourceSnapshotId: input.sourceSnapshotId,
    contentHash: input.contentHash,
    observedAt: input.observedAt,
    createdAt: input.observedAt,
  };
}

function assertObservationIsNotOlderThanCurrent({
  observedAt,
  currentObservedAt,
}: {
  observedAt: Date;
  currentObservedAt: Date;
}) {
  if (observedAt.getTime() < currentObservedAt.getTime()) {
    throw new ProviderMarketOfferError(
      "invalid-input",
      "Observation d’offre fournisseur plus ancienne que l’état courant.",
    );
  }
}

export function createInMemoryProviderMarketOfferRepository({
  offers = [],
  observations = [],
  failBeforeMutation = false,
  failWithUnknownRepositoryError = false,
}: {
  offers?: ProviderMarketOffer[];
  observations?: ProviderMarketOfferObservation[];
  failBeforeMutation?: boolean;
  failWithUnknownRepositoryError?: boolean;
} = {}) {
  let nextOfferId = 1;
  let nextObservationId = 1;
  let shouldFailBeforeMutation = failBeforeMutation;
  let shouldFailWithUnknownRepositoryError = failWithUnknownRepositoryError;
  const offerStore = new Map<string, ProviderMarketOffer>();
  const observationStore = observations.map(cloneObservation);

  for (const offer of offers) {
    offerStore.set(
      offerKey(
        offer.providerProductId,
        offer.countryCode,
        offer.scope,
        offer.providerVariantId,
      ),
      cloneOffer(offer),
    );
  }

  function createOfferId() {
    const id = `market-offer-${nextOfferId}`;
    nextOfferId += 1;
    return id;
  }

  function createObservationId() {
    const id = `market-offer-observation-${nextObservationId}`;
    nextObservationId += 1;
    return id;
  }

  function assertRepositoryAvailable() {
    if (shouldFailWithUnknownRepositoryError) {
      throw new Error("raw repository failure");
    }
  }

  const repository: ProviderMarketOfferRepository = {
    async getCurrentProviderMarketOffer(input) {
      assertRepositoryAvailable();

      const offer = offerStore.get(
        offerKey(
          input.providerProductId,
          input.countryCode,
          input.scope,
          input.providerVariantId,
        ),
      );

      return offer ? cloneOffer(offer) : null;
    },

    async listCurrentProviderMarketOffersForProduct(input) {
      assertRepositoryAvailable();

      const order = new Map(
        SUPPORTED_MARKETS.map((market, index) => [market.countryCode, index]),
      );

      return Array.from(offerStore.values())
        .filter((offer) => offer.providerProductId === input.providerProductId)
        .sort((left, right) => {
          const countryComparison =
            (order.get(left.countryCode) ?? Number.MAX_SAFE_INTEGER) -
            (order.get(right.countryCode) ?? Number.MAX_SAFE_INTEGER);

          if (countryComparison !== 0) {
            return countryComparison;
          }

          return left.id.localeCompare(right.id);
        })
        .map(cloneOffer);
    },

    async getProviderMarketOfferHistory(input) {
      assertRepositoryAvailable();

      return observationStore
        .filter((observation) => observation.marketOfferId === input.marketOfferId)
        .sort((left, right) => {
          const observedComparison =
            left.observedAt.getTime() - right.observedAt.getTime();

          if (observedComparison !== 0) {
            return observedComparison;
          }

          return left.id.localeCompare(right.id);
        })
        .map(cloneObservation);
    },

    async recordProviderMarketOfferObservation(input) {
      try {
        assertRepositoryAvailable();

        if (shouldFailBeforeMutation) {
          shouldFailBeforeMutation = false;
          throw new Error("raw mutation failure");
        }

        const key = offerKey(
          input.providerProductId,
          input.countryCode,
          input.scope,
          input.providerVariantId,
        );
        const existing = offerStore.get(key);

        if (!existing) {
          const offer: ProviderMarketOffer = {
            scope: input.scope,
            providerVariantId: input.providerVariantId,
            id: createOfferId(),
            providerProductId: input.providerProductId,
            countryCode: input.countryCode,
            availabilityStatus: input.availabilityStatus,
            price: input.price ? { ...input.price } : null,
            productUrl: input.productUrl,
            affiliateUrl: input.affiliateUrl,
            sourceSnapshotId: input.sourceSnapshotId,
            contentHash: input.contentHash,
            currentObservedAt: input.observedAt,
            firstSeenAt: input.observedAt,
            lastSeenAt: input.observedAt,
            createdAt: input.observedAt,
            updatedAt: input.observedAt,
          };
          const observation = toObservation(
            createObservationId(),
            offer.id,
            input,
          );

          offerStore.set(key, cloneOffer(offer));
          observationStore.push(cloneObservation(observation));

          return {
            offer: cloneOffer(offer),
            created: true,
            changed: true,
            observationId: observation.id,
          };
        }

        assertObservationIsNotOlderThanCurrent({
          observedAt: input.observedAt,
          currentObservedAt: existing.currentObservedAt,
        });

        if (existing.contentHash === input.contentHash) {
          const updated: ProviderMarketOffer = {
            ...existing,
            currentObservedAt: input.observedAt,
            lastSeenAt: input.observedAt,
            updatedAt: input.observedAt,
          };

          offerStore.set(key, cloneOffer(updated));

          return {
            offer: cloneOffer(updated),
            created: false,
            changed: false,
            observationId: null,
          };
        }

        const observation = toObservation(createObservationId(), existing.id, input);
        const updated: ProviderMarketOffer = {
          ...existing,
          availabilityStatus: input.availabilityStatus,
          price: input.price ? { ...input.price } : null,
          productUrl: input.productUrl,
          affiliateUrl: input.affiliateUrl,
          sourceSnapshotId: input.sourceSnapshotId,
          contentHash: input.contentHash,
          currentObservedAt: input.observedAt,
          lastSeenAt: input.observedAt,
          updatedAt: input.observedAt,
        };

        observationStore.push(cloneObservation(observation));
        offerStore.set(key, cloneOffer(updated));

        return {
          offer: cloneOffer(updated),
          created: false,
          changed: true,
          observationId: observation.id,
        };
      } catch (error) {
        if (error instanceof ProviderMarketOfferError) {
          throw error;
        }

        throw new ProviderMarketOfferError(
          "repository-error",
          "Persistance de l’offre fournisseur impossible.",
        );
      }
    },
  };

  return {
    repository,
    failNextMutation() {
      shouldFailBeforeMutation = true;
    },
    failWithUnknownRepositoryError() {
      shouldFailWithUnknownRepositoryError = true;
    },
    get offers() {
      return Array.from(offerStore.values()).map(cloneOffer);
    },
    get observations() {
      return observationStore.map(cloneObservation);
    },
  };
}
