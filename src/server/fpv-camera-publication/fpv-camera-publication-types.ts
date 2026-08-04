import type { BuilderComponentRouteSlug } from "../../features/builder/builder-component-routes";
import type { FpvCameraSpecifications } from "../../features/catalog/fpv-camera-specifications";
import type {
  FpvCameraPublicationQualityAcknowledgement,
  FpvCameraPublicationQualityWarningCode,
} from "../fpv-camera-publication-quality";
import type {
  FpvProductCategory,
  ProductClassificationConfidence,
} from "../product-classification/fpv-product-classifier";
import type { FpvCameraSpecs } from "../product-spec-extraction/product-spec-types";
import type { ProviderProductReviewStatus } from "../product-ingestion/product-ingestion-types";
import type {
  FpvCameraPublicationDraftOverrides,
} from "../provider-publication-readiness/fpv-camera-publication-draft";
import type {
  ProviderProductPublication,
  ProviderProductPublicationRepository,
  ProviderProductPublicationResult,
} from "../provider-product-publication";

export type PublishFpvCameraProviderProductInput = {
  providerProductId: string;
  structuredSourceRevision?: number;
  overrides: FpvCameraPublicationDraftOverrides;
  acknowledgedQualityWarnings?: readonly FpvCameraPublicationQualityAcknowledgement[];
};

export type PublishFpvCameraProviderProductResult = {
  providerProductId: string;
  publicComponentId: string;
  publicationId: string;
  category: "fpv-camera";
  slug: string;
  publicationStatus: "published";
  componentCatalogStatus: "active";
  acknowledgedWarningCodes: readonly FpvCameraPublicationQualityWarningCode[];
  changed: boolean;
};

export type FpvCameraPublicationProviderProductSource = {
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

export type FpvCameraPublicationExtractionSource =
  | {
      extractorVersion: string;
      category: "fpv-camera";
      specifications: FpvCameraSpecs;
    }
  | {
      extractorVersion: string;
      category: Exclude<BuilderComponentRouteSlug, "fpv-camera">;
    };

export type FpvCameraPublicationSource = {
  providerProduct: FpvCameraPublicationProviderProductSource;
  extraction: FpvCameraPublicationExtractionSource | null;
};

export type FpvCameraPublicationPublicCategory = {
  id: string;
  slug: "fpv-camera";
};

export type FpvCameraPublicationPublicComponent = {
  id: string;
  categoryId: string;
  brand: string;
  model: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  specifications: FpvCameraSpecifications;
  priceCents: null;
  catalogStatus: "active";
  withdrawnAt: null;
};

export type FpvCameraPublicationSlugConflict = {
  id: string;
  slug: string;
};

export type CreateFpvCameraPublicationPublicComponentInput = {
  categoryId: string;
  brand: string;
  model: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  specifications: FpvCameraSpecifications;
  priceCents: null;
  catalogStatus: "active";
  withdrawnAt: null;
  createdAt: Date;
};

export type FpvCameraPublicationTransaction = {
  publicationRepository: ProviderProductPublicationRepository;
  lockProviderProductForPublication(input: {
    providerProductId: string;
  }): Promise<boolean>;
  getFpvCameraPublicationSource(input: {
    providerProductId: string;
    extractorVersion: string;
  }): Promise<FpvCameraPublicationSource | null>;
  getPublicationByProviderProductId(input: {
    providerProductId: string;
  }): Promise<ProviderProductPublication | null>;
  getPublicCategoryBySlug(input: {
    slug: "fpv-camera";
  }): Promise<FpvCameraPublicationPublicCategory | null>;
  findPublicComponentSlugConflict(input: {
    slug: string;
  }): Promise<FpvCameraPublicationSlugConflict | null>;
  createPublicComponent(
    input: CreateFpvCameraPublicationPublicComponentInput,
  ): Promise<FpvCameraPublicationPublicComponent>;
  publishProviderProduct(input: {
    providerProductId: string;
    publicComponentId: string;
    publishedAt: Date;
    note: string | null;
  }): Promise<ProviderProductPublicationResult>;
};

export type FpvCameraPublicationRepository = {
  withTransaction<T>(
    operation: (transaction: FpvCameraPublicationTransaction) => Promise<T>,
  ): Promise<T>;
};
