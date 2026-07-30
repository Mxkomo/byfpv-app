import type { BuilderComponentRouteSlug } from "../../features/builder/builder-component-routes";
import type { FrameSpecifications } from "../../features/catalog/frame-specifications";
import type { FramePublicationQualityAcknowledgement } from "../frame-publication-quality";
import type {
  FpvProductCategory,
  ProductClassificationConfidence,
} from "../product-classification/fpv-product-classifier";
import type { FrameSpecs } from "../product-spec-extraction/product-spec-types";
import type { ProviderProductReviewStatus } from "../product-ingestion/product-ingestion-types";
import type {
  FramePublicationDraftOverrides,
} from "../provider-publication-readiness/frame-publication-draft";
import type {
  ProviderProductPublication,
  ProviderProductPublicationRepository,
  ProviderProductPublicationResult,
} from "../provider-product-publication";

export type PublishFrameProviderProductInput = {
  providerProductId: string;
  structuredSourceRevision?: number;
  overrides: FramePublicationDraftOverrides;
  acknowledgedQualityWarnings?: readonly FramePublicationQualityAcknowledgement[];
};

export type PublishFrameProviderProductResult = {
  providerProductId: string;
  publicComponentId: string;
  publicationId: string;
  category: "frame";
  slug: string;
  publicationStatus: "published";
  componentCatalogStatus: "active";
  acknowledgedWarningCodes: readonly FramePublicationQualityAcknowledgement["code"][];
  changed: boolean;
};

export type FramePublicationProviderProductSource = {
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

export type FramePublicationExtractionSource =
  | {
      extractorVersion: string;
      category: "frame";
      specifications: FrameSpecs;
    }
  | {
      extractorVersion: string;
      category: Exclude<BuilderComponentRouteSlug, "frame">;
    };

export type FramePublicationSource = {
  providerProduct: FramePublicationProviderProductSource;
  extraction: FramePublicationExtractionSource | null;
};

export type FramePublicationPublicCategory = {
  id: string;
  slug: "frame";
};

export type FramePublicationPublicComponent = {
  id: string;
  categoryId: string;
  brand: string;
  model: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  specifications: FrameSpecifications;
  priceCents: null;
  catalogStatus: "active";
  withdrawnAt: null;
};

export type FramePublicationSlugConflict = {
  id: string;
  slug: string;
};

export type CreateFramePublicationPublicComponentInput = {
  categoryId: string;
  brand: string;
  model: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  specifications: FrameSpecifications;
  priceCents: null;
  catalogStatus: "active";
  withdrawnAt: null;
  createdAt: Date;
};

export type FramePublicationTransaction = {
  publicationRepository: ProviderProductPublicationRepository;
  lockProviderProductForPublication(input: {
    providerProductId: string;
  }): Promise<boolean>;
  getFramePublicationSource(input: {
    providerProductId: string;
    extractorVersion: string;
  }): Promise<FramePublicationSource | null>;
  getPublicationByProviderProductId(input: {
    providerProductId: string;
  }): Promise<ProviderProductPublication | null>;
  getPublicCategoryBySlug(input: {
    slug: "frame";
  }): Promise<FramePublicationPublicCategory | null>;
  findPublicComponentSlugConflict(input: {
    slug: string;
  }): Promise<FramePublicationSlugConflict | null>;
  createPublicComponent(
    input: CreateFramePublicationPublicComponentInput,
  ): Promise<FramePublicationPublicComponent>;
  publishProviderProduct(input: {
    providerProductId: string;
    publicComponentId: string;
    publishedAt: Date;
    note: string | null;
  }): Promise<ProviderProductPublicationResult>;
};

export type FramePublicationRepository = {
  withTransaction<T>(
    operation: (transaction: FramePublicationTransaction) => Promise<T>,
  ): Promise<T>;
};
