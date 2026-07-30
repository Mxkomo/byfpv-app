import type { BuilderComponentRouteSlug } from "../../features/builder/builder-component-routes";
import type { FlightControllerSpecifications } from "../../features/catalog/flight-controller-specifications";
import type {
  FlightControllerPublicationQualityAcknowledgement,
  FlightControllerPublicationQualityWarningCode,
} from "../flight-controller-publication-quality";
import type {
  FpvProductCategory,
  ProductClassificationConfidence,
} from "../product-classification/fpv-product-classifier";
import type { FlightControllerSpecs } from "../product-spec-extraction/product-spec-types";
import type { ProviderProductReviewStatus } from "../product-ingestion/product-ingestion-types";
import type { FlightControllerPublicationDraftOverrides } from "../provider-publication-readiness/flight-controller-publication-draft";
import type {
  ProviderProductPublication,
  ProviderProductPublicationRepository,
  ProviderProductPublicationResult,
} from "../provider-product-publication";

export type PublishFlightControllerProviderProductInput = {
  providerProductId: string;
  structuredSourceRevision?: number;
  overrides: FlightControllerPublicationDraftOverrides;
  acknowledgedQualityWarnings?: readonly FlightControllerPublicationQualityAcknowledgement[];
};

export type PublishFlightControllerProviderProductResult = {
  providerProductId: string;
  publicComponentId: string;
  publicationId: string;
  category: "flight-controller";
  slug: string;
  publicationStatus: "published";
  componentCatalogStatus: "active";
  acknowledgedWarningCodes: readonly FlightControllerPublicationQualityWarningCode[];
  changed: boolean;
};

export type FlightControllerPublicationProviderProductSource = {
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

export type FlightControllerPublicationExtractionSource =
  | {
      extractorVersion: string;
      category: "flight-controller";
      specifications: FlightControllerSpecs;
    }
  | {
      extractorVersion: string;
      category: Exclude<BuilderComponentRouteSlug, "flight-controller">;
    };

export type FlightControllerPublicationSource = {
  providerProduct: FlightControllerPublicationProviderProductSource;
  extraction: FlightControllerPublicationExtractionSource | null;
};

export type FlightControllerPublicationPublicCategory = {
  id: string;
  slug: "flight-controller";
};

export type FlightControllerPublicationPublicComponent = {
  id: string;
  categoryId: string;
  brand: string;
  model: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  specifications: FlightControllerSpecifications;
  priceCents: null;
  catalogStatus: "active";
  withdrawnAt: null;
};

export type FlightControllerPublicationSlugConflict = {
  id: string;
  slug: string;
};

export type CreateFlightControllerPublicationPublicComponentInput = {
  categoryId: string;
  brand: string;
  model: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  specifications: FlightControllerSpecifications;
  priceCents: null;
  catalogStatus: "active";
  withdrawnAt: null;
  createdAt: Date;
};

export type FlightControllerPublicationTransaction = {
  publicationRepository: ProviderProductPublicationRepository;
  lockProviderProductForPublication(input: {
    providerProductId: string;
  }): Promise<boolean>;
  getFlightControllerPublicationSource(input: {
    providerProductId: string;
    extractorVersion: string;
  }): Promise<FlightControllerPublicationSource | null>;
  getPublicationByProviderProductId(input: {
    providerProductId: string;
  }): Promise<ProviderProductPublication | null>;
  getPublicCategoryBySlug(input: {
    slug: "flight-controller";
  }): Promise<FlightControllerPublicationPublicCategory | null>;
  findPublicComponentSlugConflict(input: {
    slug: string;
  }): Promise<FlightControllerPublicationSlugConflict | null>;
  createPublicComponent(
    input: CreateFlightControllerPublicationPublicComponentInput,
  ): Promise<FlightControllerPublicationPublicComponent>;
  publishProviderProduct(input: {
    providerProductId: string;
    publicComponentId: string;
    publishedAt: Date;
    note: string | null;
  }): Promise<ProviderProductPublicationResult>;
};

export type FlightControllerPublicationRepository = {
  withTransaction<T>(
    operation: (transaction: FlightControllerPublicationTransaction) => Promise<T>,
  ): Promise<T>;
};
