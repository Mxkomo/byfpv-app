import { ProviderProductReviewError } from "./provider-product-review-errors";
import type { MarketCountryCode } from "../../lib/market/market-context";
import type {
  ProviderProductReviewClassification,
  ProviderProductReviewEvent,
  ProviderProductReviewQueueItem,
  ProviderProductReviewRepository,
  ProviderProductReviewSpecExtraction,
  ProviderReviewMarketOfferView,
  ReviewStatus,
} from "./provider-product-review-types";
import type { ProviderProductReviewPrice } from "./provider-product-review-price";

export type InMemoryReviewProduct = Omit<
  ProviderProductReviewQueueItem,
  "specExtraction" | "marketOffer"
> & {
  specExtractions?: NonNullable<ProviderProductReviewSpecExtraction>[];
  marketOffers?: NonNullable<ProviderReviewMarketOfferView>[];
};

function cloneClassification(
  classification: ProviderProductReviewClassification,
): ProviderProductReviewClassification {
  return { ...classification };
}

function clonePrice(
  price: ProviderProductReviewPrice | null,
): ProviderProductReviewPrice | null {
  return price ? { ...price } : null;
}

function cloneSpecExtraction(
  extraction: ProviderProductReviewSpecExtraction,
): ProviderProductReviewSpecExtraction {
  return extraction
    ? {
        ...extraction,
        specs: structuredClone(extraction.specs),
      }
    : null;
}

function cloneMarketOffer(
  marketOffer: ProviderReviewMarketOfferView,
): ProviderReviewMarketOfferView {
  return marketOffer
    ? {
        ...marketOffer,
        price: marketOffer.price ? { ...marketOffer.price } : null,
        observedAt: new Date(marketOffer.observedAt),
      }
    : null;
}

function cloneEvent(event: ProviderProductReviewEvent): ProviderProductReviewEvent {
  return { ...event };
}

function cloneImageUrls(urls: string[]) {
  return [...urls];
}

function toQueueItem(
  product: InMemoryReviewProduct,
  specExtractorVersion: string,
  marketCountryCode: MarketCountryCode,
): ProviderProductReviewQueueItem {
  const specExtraction =
    product.specExtractions?.find(
      (extraction) => extraction.extractorVersion === specExtractorVersion,
    ) ?? null;

  return {
    id: product.id,
    provider: product.provider,
    externalProductId: product.externalProductId,
    title: product.title,
    reviewStatus: product.reviewStatus,
    reviewedCategory: product.reviewedCategory,
    price: clonePrice(product.price),
    marketOffer: cloneMarketOffer(
      product.marketOffers?.find(
        (offer) => offer.countryCode === marketCountryCode,
      ) ?? null,
    ),
    supplierUrl: product.supplierUrl,
    imageUrls: cloneImageUrls(product.imageUrls),
    classification: cloneClassification(product.classification),
    specExtraction: cloneSpecExtraction(specExtraction),
    structuredSpecSource: product.structuredSpecSource
      ? {
          ...product.structuredSpecSource,
          updatedAt: new Date(product.structuredSpecSource.updatedAt),
        }
      : null,
    variantResolution:
      product.variantResolution ??
      (product.classification.category === "motor"
        ? {
            status: "unavailable" as const,
            candidates: [],
            resolvedVariantId: null,
            resolvedCandidate: null,
          }
        : null),
    publication: product.publication ? { ...product.publication } : null,
    createdAt: product.createdAt,
    updatedAt: product.updatedAt,
  };
}

function statusPriority(status: ReviewStatus) {
  return status === "pending" ? 0 : 1;
}

export function createInMemoryProviderProductReviewRepository({
  products,
  events = [],
  failNextEventInsert = false,
  failWithUnknownRepositoryError = false,
}: {
  products: InMemoryReviewProduct[];
  events?: ProviderProductReviewEvent[];
  failNextEventInsert?: boolean;
  failWithUnknownRepositoryError?: boolean;
}) {
  let nextEventId = 1;
  let shouldFailNextEventInsert = failNextEventInsert;
  let shouldFailWithUnknownRepositoryError = failWithUnknownRepositoryError;
  const productStore = new Map(
    products.map((product) => [
      product.id,
      {
        ...product,
        classification: cloneClassification(product.classification),
        price: clonePrice(product.price),
        imageUrls: cloneImageUrls(product.imageUrls),
        specExtractions: product.specExtractions?.map(
          (extraction) =>
            cloneSpecExtraction(extraction) as NonNullable<ProviderProductReviewSpecExtraction>,
        ),
        marketOffers: product.marketOffers?.map(
          (offer) =>
            cloneMarketOffer(offer) as NonNullable<ProviderReviewMarketOfferView>,
        ),
      },
    ]),
  );
  const eventStore = events.map(cloneEvent);

  function createEventId() {
    const id = `review-event-${nextEventId}`;
    nextEventId += 1;
    return id;
  }

  function getRequiredProduct(id: string) {
    const product = productStore.get(id);

    if (!product) {
      throw new ProviderProductReviewError(
        "not-found",
        "Produit fournisseur introuvable.",
      );
    }

    return product;
  }

  const repository: ProviderProductReviewRepository = {
    async getReviewQueue(input) {
      if (shouldFailWithUnknownRepositoryError) {
        throw new ProviderProductReviewError(
          "repository-error",
          "Lecture de la file de revue impossible.",
        );
      }

      return Array.from(productStore.values())
        .filter(
          (product) => input.status === null || product.reviewStatus === input.status,
        )
        .sort((left, right) => {
          const statusComparison =
            statusPriority(left.reviewStatus) - statusPriority(right.reviewStatus);

          if (statusComparison !== 0 && input.status === null) {
            return statusComparison;
          }

          const updatedComparison =
            left.updatedAt.getTime() - right.updatedAt.getTime();

          if (updatedComparison !== 0) {
            return updatedComparison;
          }

          return left.id.localeCompare(right.id);
        })
        .slice(0, input.limit)
        .map((product) =>
          toQueueItem(
            product,
            input.specExtractorVersion,
            input.marketCountryCode,
          ),
        );
    },

    async getReviewProduct(input) {
      const product = productStore.get(input.providerProductId);

      if (!product) {
        return null;
      }

      return {
        ...toQueueItem(
          product,
          input.specExtractorVersion,
          input.marketCountryCode,
        ),
        history: eventStore
          .filter((event) => event.providerProductId === input.providerProductId)
          .sort((left, right) => {
            const createdComparison =
              left.createdAt.getTime() - right.createdAt.getTime();

            if (createdComparison !== 0) {
              return createdComparison;
            }

            return left.id.localeCompare(right.id);
          })
          .map(cloneEvent),
      };
    },

    async changeReviewStatus(input) {
      if (shouldFailWithUnknownRepositoryError) {
        throw new ProviderProductReviewError(
          "repository-error",
          "Changement du statut de revue impossible.",
        );
      }

      const product = getRequiredProduct(input.providerProductId);
      const previousStatus = product.reviewStatus;
      const previousReviewedCategory = product.reviewedCategory;
      const nextReviewedCategory =
        input.reviewedCategoryChange.mode === "replace"
          ? input.reviewedCategoryChange.value
          : previousReviewedCategory;

      if (
        previousStatus === input.nextStatus &&
        previousReviewedCategory === nextReviewedCategory
      ) {
        return {
          providerProductId: product.id,
          previousStatus,
          currentStatus: previousStatus,
          changed: false,
          eventId: null,
        };
      }

      if (shouldFailNextEventInsert) {
        shouldFailNextEventInsert = false;
        throw new ProviderProductReviewError(
          "repository-error",
          "Changement du statut de revue impossible.",
        );
      }

      const specExtraction =
        product.specExtractions?.find(
          (extraction) =>
            extraction.extractorVersion === input.specExtractorVersion,
        ) ?? null;
      const event: ProviderProductReviewEvent = {
        id: createEventId(),
        providerProductId: product.id,
        previousStatus,
        nextStatus: input.nextStatus,
        previousReviewedCategory,
        nextReviewedCategory,
        note: input.note,
        classificationCategory: product.classification.category,
        classificationVersion: product.classification.version,
        specExtractionId: specExtraction?.id ?? null,
        specExtractorVersion: specExtraction?.extractorVersion ?? null,
        createdAt: input.changedAt,
      };

      productStore.set(product.id, {
        ...product,
        reviewStatus: input.nextStatus,
        reviewedCategory: nextReviewedCategory,
        updatedAt: input.changedAt,
      });
      eventStore.push(event);

      return {
        providerProductId: product.id,
        previousStatus,
        currentStatus: input.nextStatus,
        changed: true,
        eventId: event.id,
      };
    },

    async getReviewHistory(input) {
      return eventStore
        .filter((event) => event.providerProductId === input.providerProductId)
        .sort((left, right) => {
          const createdComparison =
            left.createdAt.getTime() - right.createdAt.getTime();

          if (createdComparison !== 0) {
            return createdComparison;
          }

          return left.id.localeCompare(right.id);
        })
        .map(cloneEvent);
    },
  };

  return {
    repository,
    failNextEventInsert() {
      shouldFailNextEventInsert = true;
    },
    failWithUnknownRepositoryError() {
      shouldFailWithUnknownRepositoryError = true;
    },
    get products() {
      return Array.from(productStore.values()).map((product) => ({
        ...product,
        classification: cloneClassification(product.classification),
        price: clonePrice(product.price),
        imageUrls: cloneImageUrls(product.imageUrls),
        specExtractions: product.specExtractions?.map(
          (extraction) =>
            cloneSpecExtraction(extraction) as NonNullable<ProviderProductReviewSpecExtraction>,
        ),
        marketOffers: product.marketOffers?.map(
          (offer) =>
            cloneMarketOffer(offer) as NonNullable<ProviderReviewMarketOfferView>,
        ),
      }));
    },
    get events() {
      return eventStore.map(cloneEvent);
    },
  };
}
