import type { MotorSpecifications } from "../../features/catalog/motor-specifications";
import type { BuilderComponentRouteSlug } from "../../features/builder/builder-component-routes";
import type {
  MotorPublicationDraftOverrides,
} from "../provider-publication-readiness/motor-publication-draft";
import type { MotorSpecs } from "../product-spec-extraction/product-spec-types";
import type {
  FpvProductCategory,
  ProductClassificationConfidence,
} from "../product-classification/fpv-product-classifier";
import type { ProviderProductReviewStatus } from "../product-ingestion/product-ingestion-types";
import type {
  ProviderProductPublication,
  ProviderProductPublicationRepository,
  ProviderProductPublicationResult,
} from "../provider-product-publication";
import type {
  MotorPublicationQualityAcknowledgement,
  MotorPublicationQualityWarningCode,
} from "../motor-publication-quality/motor-publication-quality-types";
import type {
  MotorVariantCandidate,
  ProviderProductVariantResolutionStatus,
} from "../provider-product-variants/provider-product-variant-types";

export type MotorPublicationTechnicalReference = Readonly<{
  structuredSourceRevision: number;
  variantResolutionKey: string;
}>;

export type PublishMotorProviderProductInput = {
  providerProductId: string;
  structuredSourceRevision?: number;
  overrides: MotorPublicationDraftOverrides;
  acknowledgedQualityWarnings?: readonly MotorPublicationQualityAcknowledgement[];
  humanConfirmations?: {
    identity: boolean;
    specifications: boolean;
    technicalReference: MotorPublicationTechnicalReference;
  };
  note?: string | null;
};

export type PublishMotorProviderProductResult = {
  providerProductId: string;
  publicComponentId: string;
  publicationId: string;
  category: "motor";
  slug: string;
  publicationStatus: "published";
  componentCatalogStatus: "active";
  acknowledgedWarningCodes: readonly MotorPublicationQualityWarningCode[];
  changed: boolean;
};

export type MotorPublicationProviderProductSource = {
  id: string;
  reviewStatus: ProviderProductReviewStatus;
  reviewedCategory: BuilderComponentRouteSlug | null;
  title: string | null;
  imageUrl: string | null;
  classification: {
    category: FpvProductCategory;
    confidence: ProductClassificationConfidence;
  } | null;
  variantResolution?: {
    status: ProviderProductVariantResolutionStatus;
    candidates: readonly MotorVariantCandidate[];
    resolvedVariantId: string | null;
    resolvedCandidate: MotorVariantCandidate | null;
  } | null;
};

export type MotorPublicationExtractionSource =
  | {
      extractorVersion: string;
      category: "motor";
      specifications: MotorSpecs;
    }
  | {
      extractorVersion: string;
      category: Exclude<BuilderComponentRouteSlug, "motor">;
    };

export type MotorPublicationSource = {
  providerProduct: MotorPublicationProviderProductSource;
  extraction: MotorPublicationExtractionSource | null;
  structuredSource?: {
    revision: number;
    currentExtractionId: string;
    sourceSnapshotId: string | null;
  } | null;
};

export type MotorPublicationPublicCategory = {
  id: string;
  slug: "motor";
};

export type MotorPublicationPublicComponent = {
  id: string;
  categoryId: string;
  brand: string;
  model: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  specifications: MotorSpecifications;
  priceCents: null;
  catalogStatus: "active";
  withdrawnAt: null;
};

export type MotorPublicationSlugConflict = {
  id: string;
  slug: string;
};

export type CreateMotorPublicationPublicComponentInput = {
  categoryId: string;
  brand: string;
  model: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  specifications: MotorSpecifications;
  priceCents: null;
  catalogStatus: "active";
  withdrawnAt: null;
  createdAt: Date;
};

export type MotorPublicationTransaction = {
  publicationRepository: ProviderProductPublicationRepository;
  lockProviderProductForPublication(input: {
    providerProductId: string;
  }): Promise<boolean>;
  getMotorPublicationSource(input: {
    providerProductId: string;
    extractorVersion: string;
  }): Promise<MotorPublicationSource | null>;
  getPublicationByProviderProductId(input: {
    providerProductId: string;
  }): Promise<ProviderProductPublication | null>;
  getPublicCategoryBySlug(input: {
    slug: "motor";
  }): Promise<MotorPublicationPublicCategory | null>;
  findPublicComponentSlugConflict(input: {
    slug: string;
  }): Promise<MotorPublicationSlugConflict | null>;
  createPublicComponent(
    input: CreateMotorPublicationPublicComponentInput,
  ): Promise<MotorPublicationPublicComponent>;
  publishProviderProduct(input: {
    providerProductId: string;
    publicComponentId: string;
    publishedAt: Date;
    note: string | null;
  }): Promise<ProviderProductPublicationResult>;
};

export type MotorPublicationRepository = {
  withTransaction<T>(
    operation: (transaction: MotorPublicationTransaction) => Promise<T>,
  ): Promise<T>;
};
