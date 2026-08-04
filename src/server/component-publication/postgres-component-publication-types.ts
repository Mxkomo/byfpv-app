import type {
  BuilderComponentRouteSlug,
} from "../../features/builder/builder-component-routes";
import type {
  FpvProductCategory,
  ProductClassificationConfidence,
} from "../product-classification/fpv-product-classifier";
import type {
  ProviderProductReviewStatus,
} from "../product-ingestion/product-ingestion-types";
import type {
  ComponentPublicationDomainError,
} from "./component-publication-errors";
import type {
  ComponentPublicationPublicCategory,
  ComponentPublicationPublicComponent,
  ComponentPublicationPublicComponentInsert,
  ComponentPublicationTransaction,
} from "./component-publication-types";
import type { JSONValue, TransactionSql } from "postgres";
import type {
  MotorVariantCandidate,
  ProviderProductVariantResolutionStatus,
} from "../provider-product-variants/provider-product-variant-types";

export type ComponentPublicationProviderSource = {
  providerProduct: {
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
  extraction: {
    extractorVersion: string;
    category: BuilderComponentRouteSlug;
    specifications: unknown;
  } | null;
  structuredSource?: {
    revision: number;
    currentExtractionId: string;
    sourceSnapshotId: string | null;
  } | null;
};

export type ComponentPublicationProviderSourceRow = {
  id: unknown;
  review_status: unknown;
  reviewed_category: unknown;
  title: unknown;
  image_url: unknown;
  classification_category: unknown;
  classification_confidence: unknown;
  extraction_extractor_version: unknown;
  extraction_category: unknown;
  extraction_specs: unknown;
  source_revision?: unknown;
  source_current_extraction_id?: unknown;
  source_snapshot_id?: unknown;
  variant_resolution_status?: unknown;
  variant_detected_candidates?: unknown;
  resolved_variant_id?: unknown;
  resolved_candidate?: unknown;
};

export type ComponentPublicationCategoryRow = {
  id: unknown;
  slug: unknown;
};

export type ComponentPublicationSlugConflictRow = {
  id: unknown;
  slug: unknown;
};

export type ComponentPublicationComponentRow = {
  id: unknown;
  category_id: unknown;
  brand: unknown;
  model: unknown;
  slug: unknown;
  description: unknown;
  image_url: unknown;
  specifications: unknown;
  price_cents: unknown;
  catalog_status: unknown;
  withdrawn_at: unknown;
};

export type PostgresComponentPublicationMessages = {
  transaction: string;
  lockProviderProduct: string;
  readSource: string;
  readCategory: string;
  readSlugConflict: string;
  createComponent: string;
  invalidSource: string;
  incompleteClassification: string;
  incompleteExtraction: string;
  sourceIdentityMismatch: string;
  invalidCategory: string;
  invalidSlugConflict: string;
  invalidComponent: string;
};

export type PostgresComponentPublicationErrorAdapter = {
  invalidDatabaseData(message: string): ComponentPublicationDomainError;
  slugConflict(): ComponentPublicationDomainError;
  componentInsertFailed(): ComponentPublicationDomainError;
  toSafeError(error: unknown, message: string): Error;
};

export type PostgresComponentPublicationTransaction<
  TCategory extends BuilderComponentRouteSlug,
  TSpecifications extends JSONValue,
> = ComponentPublicationTransaction & {
  getProviderProductPublicationSource(input: {
    providerProductId: string;
    extractorVersion: string;
  }): Promise<ComponentPublicationProviderSource | null>;
  getPublicCategoryBySlug(input: {
    slug: TCategory;
  }): Promise<ComponentPublicationPublicCategory<TCategory> | null>;
  createPublicComponent(
    input: ComponentPublicationPublicComponentInsert<TSpecifications>,
  ): Promise<ComponentPublicationPublicComponent<TSpecifications>>;
};

export type PostgresComponentPublicationRepositoryConfiguration<
  TCategory extends BuilderComponentRouteSlug,
  TSpecifications extends JSONValue,
  TTransaction extends ComponentPublicationTransaction,
> = {
  category: TCategory;
  parsePublicSpecifications(value: unknown): TSpecifications;
  messages: PostgresComponentPublicationMessages;
  errors: PostgresComponentPublicationErrorAdapter;
  createCategoryTransaction(input: {
    transaction: TransactionSql;
    commonTransaction: PostgresComponentPublicationTransaction<
      TCategory,
      TSpecifications
    >;
  }): TTransaction;
};
