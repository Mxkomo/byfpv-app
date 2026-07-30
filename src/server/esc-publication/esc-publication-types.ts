import type { BuilderComponentRouteSlug } from "../../features/builder/builder-component-routes";
import type { EscSpecifications } from "../../features/catalog/esc-specifications";
import type {
  EscPublicationQualityAcknowledgement,
  EscPublicationQualityWarningCode,
} from "../esc-publication-quality";
import type {
  FpvProductCategory,
  ProductClassificationConfidence,
} from "../product-classification/fpv-product-classifier";
import type { EscSpecs } from "../product-spec-extraction/product-spec-types";
import type { ProviderProductReviewStatus } from "../product-ingestion/product-ingestion-types";
import type { EscPublicationDraftOverrides } from "../provider-publication-readiness/esc-publication-draft";
import type {
  ProviderProductPublication,
  ProviderProductPublicationRepository,
  ProviderProductPublicationResult,
} from "../provider-product-publication";

export type PublishEscProviderProductInput = {
  providerProductId: string;
  structuredSourceRevision?: number;
  overrides: EscPublicationDraftOverrides;
  acknowledgedQualityWarnings?: readonly EscPublicationQualityAcknowledgement[];
};

export type PublishEscProviderProductResult = {
  providerProductId: string;
  publicComponentId: string;
  publicationId: string;
  category: "esc";
  slug: string;
  publicationStatus: "published";
  componentCatalogStatus: "active";
  acknowledgedWarningCodes: readonly EscPublicationQualityWarningCode[];
  changed: boolean;
};

export type EscPublicationProviderProductSource = {
  id: string;
  reviewStatus: ProviderProductReviewStatus;
  reviewedCategory: BuilderComponentRouteSlug | null;
  title: string | null;
  imageUrl: string | null;
  classification: {
    category: FpvProductCategory;
    confidence: ProductClassificationConfidence;
  } | null;
};

export type EscPublicationExtractionSource =
  | {
      extractorVersion: string;
      category: "esc";
      specifications: EscSpecs;
    }
  | {
      extractorVersion: string;
      category: Exclude<BuilderComponentRouteSlug, "esc">;
    };

export type EscPublicationSource = {
  providerProduct: EscPublicationProviderProductSource;
  extraction: EscPublicationExtractionSource | null;
};

export type EscPublicationPublicCategory = { id: string; slug: "esc" };

export type EscPublicationPublicComponent = {
  id: string;
  categoryId: string;
  brand: string;
  model: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  specifications: EscSpecifications;
  priceCents: null;
  catalogStatus: "active";
  withdrawnAt: null;
};

export type EscPublicationSlugConflict = { id: string; slug: string };

export type CreateEscPublicationPublicComponentInput = {
  categoryId: string;
  brand: string;
  model: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  specifications: EscSpecifications;
  priceCents: null;
  catalogStatus: "active";
  withdrawnAt: null;
  createdAt: Date;
};

export type EscPublicationTransaction = {
  publicationRepository: ProviderProductPublicationRepository;
  lockProviderProductForPublication(input: {
    providerProductId: string;
  }): Promise<boolean>;
  getEscPublicationSource(input: {
    providerProductId: string;
    extractorVersion: string;
  }): Promise<EscPublicationSource | null>;
  getPublicationByProviderProductId(input: {
    providerProductId: string;
  }): Promise<ProviderProductPublication | null>;
  getPublicCategoryBySlug(input: {
    slug: "esc";
  }): Promise<EscPublicationPublicCategory | null>;
  findPublicComponentSlugConflict(input: {
    slug: string;
  }): Promise<EscPublicationSlugConflict | null>;
  createPublicComponent(
    input: CreateEscPublicationPublicComponentInput,
  ): Promise<EscPublicationPublicComponent>;
  publishProviderProduct(input: {
    providerProductId: string;
    publicComponentId: string;
    publishedAt: Date;
    note: string | null;
  }): Promise<ProviderProductPublicationResult>;
};

export type EscPublicationRepository = {
  withTransaction<T>(
    operation: (transaction: EscPublicationTransaction) => Promise<T>,
  ): Promise<T>;
};
