import type { PropellerSpecifications } from "../../features/catalog/propeller-specifications";
import type { PropellerPublicationDraftOverrides } from "../provider-publication-readiness";
import type { PropellerPublicationQualityIssueCode } from "../propeller-publication-quality";
import type {
  ProviderProductPublication,
  ProviderProductPublicationRepository,
  ProviderProductPublicationResult,
} from "../provider-product-publication";
import type { ProviderPublicationReadinessRepository } from "../provider-publication-readiness";

export type PublishPropellerProviderProductInput = {
  providerProductId: string;
  structuredSourceRevision?: number;
  overrides: PropellerPublicationDraftOverrides;
  acknowledgedQualityWarningCodes?: readonly PropellerPublicationQualityIssueCode[];
};

export type PublishPropellerProviderProductResult = {
  providerProductId: string;
  publicComponentId: string;
  publicComponentSlug: string;
  publicationId: string;
  publicationStatus: "published";
};

export type PropellerPublicationPublicCategory = {
  id: string;
  slug: "propeller";
};

export type PropellerPublicationPublicComponent = {
  id: string;
  categoryId: string;
  brand: string;
  model: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  specifications: PropellerSpecifications;
  priceCents: null;
  catalogStatus: "active";
  withdrawnAt: null;
};

export type PropellerPublicationSlugConflict = {
  id: string;
  slug: string;
};

export type CreatePropellerPublicationPublicComponentInput = {
  categoryId: string;
  brand: string;
  model: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  specifications: PropellerSpecifications;
  priceCents: null;
  catalogStatus: "active";
  withdrawnAt: null;
  createdAt: Date;
};

export type PropellerPublicationTransaction = {
  readinessRepository: ProviderPublicationReadinessRepository;
  publicationRepository: ProviderProductPublicationRepository;
  lockProviderProductForPublication(input: {
    providerProductId: string;
  }): Promise<boolean>;
  getPublicationByProviderProductId(input: {
    providerProductId: string;
  }): Promise<ProviderProductPublication | null>;
  getPublicCategoryBySlug(input: {
    slug: "propeller";
  }): Promise<PropellerPublicationPublicCategory | null>;
  findPublicComponentSlugConflict(input: {
    slug: string;
  }): Promise<PropellerPublicationSlugConflict | null>;
  createPublicComponent(
    input: CreatePropellerPublicationPublicComponentInput,
  ): Promise<PropellerPublicationPublicComponent>;
  publishProviderProduct(input: {
    providerProductId: string;
    publicComponentId: string;
    publishedAt: Date;
    note: string | null;
  }): Promise<ProviderProductPublicationResult>;
};

export type PropellerPublicationRepository = {
  withTransaction<T>(
    operation: (transaction: PropellerPublicationTransaction) => Promise<T>,
  ): Promise<T>;
};
