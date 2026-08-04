import type { BuilderComponentRouteSlug } from "../../features/builder/builder-component-routes";
import type {
  FpvProductCategory,
  ProductClassificationConfidence,
} from "../product-classification/fpv-product-classifier";
import type { ProviderProductReviewStatus } from "../product-ingestion/product-ingestion-types";
import type {
  ProviderProductPublicationRepository,
} from "../provider-product-publication";
import type {
  GenericPublicationDraftOverrides,
} from "./generic-component-publication-draft";
import type {
  GenericPublicationQualityAcknowledgement,
  GenericPublicationQualityWarningCode,
} from "./generic-component-publication-quality";

export type GenericPublicationProviderProductSource = {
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

export type GenericPublicationExtractionSource<
  TCategory extends BuilderComponentRouteSlug,
> =
  | {
      extractorVersion: string;
      category: TCategory;
      specifications: Record<string, unknown>;
    }
  | {
      extractorVersion: string;
      category: Exclude<BuilderComponentRouteSlug, TCategory>;
    };

export type GenericPublicationSource<
  TCategory extends BuilderComponentRouteSlug,
  // Kept for symmetry with `GenericPublicationTransaction<TCategory, TSpecs>`
  // and to keep call sites uniform even though the source itself only
  // carries loosely-typed extraction specs (never the catalog-typed specs).
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  TSpecs extends Record<string, unknown>,
> = {
  providerProduct: GenericPublicationProviderProductSource;
  extraction: GenericPublicationExtractionSource<TCategory> | null;
};

export type GenericPublicationPublicCategory<
  TCategory extends BuilderComponentRouteSlug,
> = {
  id: string;
  slug: TCategory;
};

export type GenericPublicationPublicComponent<TSpecs> = {
  id: string;
  categoryId: string;
  brand: string;
  model: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  specifications: TSpecs;
  priceCents: null;
  catalogStatus: "active";
  withdrawnAt: null;
};

export type PublishGenericProviderProductInput<
  TSpecs extends Record<string, unknown>,
> = {
  providerProductId: string;
  structuredSourceRevision?: number;
  overrides: GenericPublicationDraftOverrides<TSpecs>;
  acknowledgedQualityWarnings?: readonly GenericPublicationQualityAcknowledgement[];
};

export type PublishGenericProviderProductResult<
  TCategory extends BuilderComponentRouteSlug,
> = {
  providerProductId: string;
  publicComponentId: string;
  publicationId: string;
  category: TCategory;
  slug: string;
  publicationStatus: "published";
  componentCatalogStatus: "active";
  acknowledgedWarningCodes: readonly GenericPublicationQualityWarningCode[];
  changed: boolean;
};

export type GenericPublicationTransaction<
  TCategory extends BuilderComponentRouteSlug,
  TSpecs extends Record<string, unknown>,
> = {
  publicationRepository: ProviderProductPublicationRepository;
  lockProviderProductForPublication(input: {
    providerProductId: string;
  }): Promise<boolean>;
  getPublicationSource(input: {
    providerProductId: string;
    extractorVersion: string;
  }): Promise<GenericPublicationSource<TCategory, TSpecs> | null>;
  getPublicCategoryBySlug(input: {
    slug: TCategory;
  }): Promise<GenericPublicationPublicCategory<TCategory> | null>;
  createPublicComponent(input: {
    categoryId: string;
    brand: string;
    model: string;
    slug: string;
    description: string | null;
    imageUrl: string | null;
    specifications: TSpecs;
    priceCents: null;
    catalogStatus: "active";
    withdrawnAt: null;
    createdAt: Date;
  }): Promise<GenericPublicationPublicComponent<TSpecs>>;
  getPublicationByProviderProductId(input: {
    providerProductId: string;
  }): Promise<import("../provider-product-publication").ProviderProductPublication | null>;
  findPublicComponentSlugConflict(input: {
    slug: string;
  }): Promise<{ id: string; slug: string } | null>;
  publishProviderProduct(input: {
    providerProductId: string;
    publicComponentId: string;
    publishedAt: Date;
    note: string | null;
  }): Promise<import("../provider-product-publication").ProviderProductPublicationResult>;
  getStructuredSpecSourceEvent?(input: {
    providerProductId: string;
    category: BuilderComponentRouteSlug;
  }): Promise<{ id: string; revision: number } | null>;
  attachStructuredSpecSourceEvent?(input: {
    publicationId: string;
    providerProductId: string;
    structuredSpecSourceEventId: string;
  }): Promise<boolean>;
};

export type GenericPublicationRepository<
  TCategory extends BuilderComponentRouteSlug,
  TSpecs extends Record<string, unknown>,
> = {
  withTransaction<T>(
    operation: (transaction: GenericPublicationTransaction<TCategory, TSpecs>) => Promise<T>,
  ): Promise<T>;
};
