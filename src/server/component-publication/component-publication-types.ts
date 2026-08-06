import type { BuilderComponentRouteSlug } from "../../features/builder/builder-component-routes";
import type {
  ProviderProductPublication,
  ProviderProductPublicationRepository,
  ProviderProductPublicationResult,
} from "../provider-product-publication/provider-product-publication-types";

export type ComponentPublicationClock = {
  now(): Date;
};

export type ComponentPublicationPublicCategory<
  TCategory extends BuilderComponentRouteSlug = BuilderComponentRouteSlug,
> = {
  id: string;
  slug: TCategory;
};

export type ComponentPublicationSlugConflict = {
  id: string;
  slug: string;
};

export type ComponentPublicationPublicComponentInsert<TSpecifications> = {
  categoryId: string;
  brand: string;
  model: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  specifications: TSpecifications;
  priceCents: null;
  catalogStatus: "active";
  withdrawnAt: null;
  createdAt: Date;
};

export type ComponentPublicationPublicComponent<TSpecifications> = {
  id: string;
  categoryId: string;
  brand: string;
  model: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  specifications: TSpecifications;
  priceCents: null;
  catalogStatus: "active";
  withdrawnAt: null;
};

export type ComponentPublicationTransaction = {
  publicationRepository: ProviderProductPublicationRepository;
  lockProviderProductForPublication(input: {
    providerProductId: string;
  }): Promise<boolean>;
  getStructuredSpecSourceEvent?(input: {
    providerProductId: string;
    category: BuilderComponentRouteSlug;
  }): Promise<{ id: string; revision: number } | null>;
  attachStructuredSpecSourceEvent?(input: {
    publicationId: string;
    providerProductId: string;
    structuredSpecSourceEventId: string;
  }): Promise<boolean>;
  getPublicationByProviderProductId(input: {
    providerProductId: string;
  }): Promise<ProviderProductPublication | null>;
  findPublicComponentSlugConflict(input: {
    slug: string;
  }): Promise<ComponentPublicationSlugConflict | null>;
  publishProviderProduct(input: {
    providerProductId: string;
    publicComponentId: string;
    publishedAt: Date;
    note: string | null;
  }): Promise<ProviderProductPublicationResult>;
  publishComponentMarketOffers?(input: {
    providerProductId: string;
    publicComponentId: string;
    publishedAt: Date;
  }): Promise<void>;
};

export type ComponentPublicationRepository<
  TTransaction extends ComponentPublicationTransaction,
> = {
  withTransaction<T>(
    operation: (transaction: TTransaction) => Promise<T>,
  ): Promise<T>;
};

export type PublishProviderProductComponentInput = {
  providerProductId: string;
  structuredSourceRevision?: number;
};
