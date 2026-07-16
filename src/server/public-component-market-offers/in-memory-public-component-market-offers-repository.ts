import type { MarketCountryCode } from "../../lib/market/market-context";
import {
  PublicComponentMarketOffersError,
  toSafePublicComponentMarketOffersRepositoryError,
} from "./public-component-market-offers-errors";
import type {
  PublicComponentMarketOfferCurrentOfferSource,
  PublicComponentMarketOfferPublishedProviderProductSource,
  PublicComponentMarketOffersRepository,
} from "./public-component-market-offers-types";

export type InMemoryPublicComponentMarketOffersComponent = {
  id: string;
  slug?: string;
  priceCents?: number | null;
};

export type InMemoryPublicComponentMarketOffersPublication = {
  publicComponentId: string;
  providerProduct: PublicComponentMarketOfferPublishedProviderProductSource;
  publicationStatus: "unpublished" | "published" | "withdrawn";
};

export type InMemoryPublicComponentMarketOffersCurrentOffer =
  PublicComponentMarketOfferCurrentOfferSource;

export function createInMemoryPublicComponentMarketOffersRepository({
  components = [],
  publications = [],
  currentOffers = [],
  failReads = false,
}: {
  components?: readonly InMemoryPublicComponentMarketOffersComponent[];
  publications?: readonly InMemoryPublicComponentMarketOffersPublication[];
  currentOffers?: readonly InMemoryPublicComponentMarketOffersCurrentOffer[];
  failReads?: boolean;
} = {}) {
  const storedComponents = components.map((component) => ({ ...component }));
  const storedPublications = publications.map((publication) => ({
    ...publication,
    providerProduct: { ...publication.providerProduct },
  }));
  const storedCurrentOffers = currentOffers.map((offer) => ({ ...offer }));
  const reads: Array<{ publicComponentId: string; market: MarketCountryCode }> = [];

  const repository: PublicComponentMarketOffersRepository = {
    async loadPublicComponentMarketOffersSource(input) {
      reads.push({ ...input });

      if (failReads) {
        throw toSafePublicComponentMarketOffersRepositoryError(
          new Error("database unavailable"),
          "Lecture des offres de marché du composant impossible.",
        );
      }

      const publicComponentExists = storedComponents.some(
        (component) => component.id === input.publicComponentId,
      );
      const publishedProviderProducts = storedPublications
        .filter(
          (publication) =>
            publication.publicComponentId === input.publicComponentId &&
            publication.publicationStatus === "published",
        )
        .map((publication) => ({ ...publication.providerProduct }));
      const providerProductIds = new Set(
        publishedProviderProducts.map(
          (providerProduct) => providerProduct.providerProductId,
        ),
      );

      return {
        publicComponentExists,
        publishedProviderProducts,
        currentOffers: storedCurrentOffers
          .filter(
            (offer) =>
              providerProductIds.has(offer.providerProductId) &&
              offer.countryCode === input.market,
          )
          .map((offer) => ({ ...offer })),
      };
    },
  };

  return {
    repository,
    components: storedComponents,
    publications: storedPublications,
    currentOffers: storedCurrentOffers,
    reads,
    mutationCount: 0,
    fail(errorMessage: string): never {
      throw new PublicComponentMarketOffersError(
        "repository-error",
        errorMessage,
      );
    },
  };
}
