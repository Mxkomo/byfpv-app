import type { BuilderComponentRouteSlug } from "../../features/builder/builder-component-routes";
import type { ProviderProductReviewStatus } from "../product-ingestion/product-ingestion-types";

export const PROVIDER_PRODUCT_PUBLICATION_STATUSES = [
  "unpublished",
  "published",
  "withdrawn",
] as const;

export type ProviderProductPublicationStatus =
  (typeof PROVIDER_PRODUCT_PUBLICATION_STATUSES)[number];

export type ProviderProductPublication = {
  id: string;
  providerProductId: string;
  publicComponentId: string | null;
  publicationStatus: ProviderProductPublicationStatus;
  createdAt: Date;
  updatedAt: Date;
  publishedAt: Date | null;
  withdrawnAt: Date | null;
};

export type ProviderProductPublicationEvent = {
  id: string;
  publicationId: string;
  providerProductId: string;
  previousStatus: ProviderProductPublicationStatus | null;
  nextStatus: ProviderProductPublicationStatus;
  previousPublicComponentId: string | null;
  nextPublicComponentId: string | null;
  note: string | null;
  createdAt: Date;
};

export type PublicComponentLinkChange =
  | {
      mode: "replace";
      value: string;
    }
  | {
      mode: "clear";
    }
  | {
      mode: "preserve";
    };

export type ProviderProductPublicationResult = {
  providerProductId: string;
  publicationId: string;
  previousStatus: ProviderProductPublicationStatus | null;
  currentStatus: ProviderProductPublicationStatus;
  previousPublicComponentId: string | null;
  currentPublicComponentId: string | null;
  changed: boolean;
  eventId: string | null;
};

export type ProviderProductPublicationProviderProduct = {
  id: string;
  reviewStatus: ProviderProductReviewStatus;
  reviewedCategory: BuilderComponentRouteSlug | null;
};

export type ProviderProductPublicationPublicComponent = {
  id: string;
  categorySlug: BuilderComponentRouteSlug;
};

export type ChangeProviderProductPublicationRepositoryInput = {
  providerProductId: string;
  nextStatus: ProviderProductPublicationStatus;
  publicComponentLinkChange: PublicComponentLinkChange;
  note: string | null;
  changedAt: Date;
};

export type ProviderProductPublicationRepository = {
  getPublicationByProviderProductId(input: {
    providerProductId: string;
  }): Promise<ProviderProductPublication | null>;
  getPublicationById(input: {
    publicationId: string;
  }): Promise<ProviderProductPublication | null>;
  getPublicationHistory(input: {
    publicationId: string;
  }): Promise<ProviderProductPublicationEvent[]>;
  changePublicationStatus(
    input: ChangeProviderProductPublicationRepositoryInput,
  ): Promise<ProviderProductPublicationResult>;
};
