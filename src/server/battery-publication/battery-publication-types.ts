import type { BuilderComponentRouteSlug } from "../../features/builder/builder-component-routes";
import type { BatterySpecifications } from "../../features/catalog/battery-specifications";
import type {
  BatteryPublicationQualityAcknowledgement,
  BatteryPublicationQualityWarningCode,
} from "../battery-publication-quality";
import type {
  FpvProductCategory,
  ProductClassificationConfidence,
} from "../product-classification/fpv-product-classifier";
import type { BatterySpecs } from "../product-spec-extraction/product-spec-types";
import type { ProviderProductReviewStatus } from "../product-ingestion/product-ingestion-types";
import type {
  BatteryPublicationDraftOverrides,
} from "../provider-publication-readiness/battery-publication-draft";
import type {
  ProviderProductPublication,
  ProviderProductPublicationRepository,
  ProviderProductPublicationResult,
} from "../provider-product-publication";

export type PublishBatteryProviderProductInput = {
  providerProductId: string;
  structuredSourceRevision?: number;
  overrides: BatteryPublicationDraftOverrides;
  acknowledgedQualityWarnings?: readonly BatteryPublicationQualityAcknowledgement[];
};

export type PublishBatteryProviderProductResult = {
  providerProductId: string;
  publicComponentId: string;
  publicationId: string;
  category: "battery";
  slug: string;
  publicationStatus: "published";
  componentCatalogStatus: "active";
  acknowledgedWarningCodes: readonly BatteryPublicationQualityWarningCode[];
  changed: boolean;
};

export type BatteryPublicationProviderProductSource = {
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

export type BatteryPublicationExtractionSource =
  | {
      extractorVersion: string;
      category: "battery";
      specifications: BatterySpecs;
    }
  | {
      extractorVersion: string;
      category: Exclude<BuilderComponentRouteSlug, "battery">;
    };

export type BatteryPublicationSource = {
  providerProduct: BatteryPublicationProviderProductSource;
  extraction: BatteryPublicationExtractionSource | null;
};

export type BatteryPublicationPublicCategory = {
  id: string;
  slug: "battery";
};

export type BatteryPublicationPublicComponent = {
  id: string;
  categoryId: string;
  brand: string;
  model: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  specifications: BatterySpecifications;
  priceCents: null;
  catalogStatus: "active";
  withdrawnAt: null;
};

export type BatteryPublicationSlugConflict = {
  id: string;
  slug: string;
};

export type CreateBatteryPublicationPublicComponentInput = {
  categoryId: string;
  brand: string;
  model: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  specifications: BatterySpecifications;
  priceCents: null;
  catalogStatus: "active";
  withdrawnAt: null;
  createdAt: Date;
};

export type BatteryPublicationTransaction = {
  publicationRepository: ProviderProductPublicationRepository;
  lockProviderProductForPublication(input: {
    providerProductId: string;
  }): Promise<boolean>;
  getBatteryPublicationSource(input: {
    providerProductId: string;
    extractorVersion: string;
  }): Promise<BatteryPublicationSource | null>;
  getPublicationByProviderProductId(input: {
    providerProductId: string;
  }): Promise<ProviderProductPublication | null>;
  getPublicCategoryBySlug(input: {
    slug: "battery";
  }): Promise<BatteryPublicationPublicCategory | null>;
  findPublicComponentSlugConflict(input: {
    slug: string;
  }): Promise<BatteryPublicationSlugConflict | null>;
  createPublicComponent(
    input: CreateBatteryPublicationPublicComponentInput,
  ): Promise<BatteryPublicationPublicComponent>;
  publishProviderProduct(input: {
    providerProductId: string;
    publicComponentId: string;
    publishedAt: Date;
    note: string | null;
  }): Promise<ProviderProductPublicationResult>;
};

export type BatteryPublicationRepository = {
  withTransaction<T>(
    operation: (transaction: BatteryPublicationTransaction) => Promise<T>,
  ): Promise<T>;
};
