import "server-only";

import { z } from "zod";
import postgres, { type Sql, type TransactionSql } from "postgres";
import {
  BUILDER_COMPONENT_ROUTE_SLUGS,
} from "../../features/builder/builder-component-routes";
import type { ProductIngestionDatabaseConfig } from "../product-ingestion/database-config";
import {
  PropellerExtractionSpecsSchema,
} from "../product-spec-extraction/product-spec-schemas";
import {
  PROVIDER_PRODUCT_REVIEW_STATUSES,
} from "../provider-product-review/provider-product-review-types";
import {
  ProviderPublicationReadinessError,
  toSafeProviderPublicationReadinessRepositoryError,
} from "./provider-publication-readiness-errors";
import type {
  ProviderPublicationReadinessRepository,
  ProviderPublicationReadinessSource,
} from "./provider-publication-readiness-types";

type ReadinessRow = {
  id: unknown;
  review_status: unknown;
  reviewed_category: unknown;
  title: unknown;
  image_url: unknown;
  extraction_extractor_version: unknown;
  extraction_category: unknown;
  extraction_specs: unknown;
};

type ReadinessQueryExecutor = Sql | TransactionSql;

const JsonObjectSchema = z.record(z.string(), z.unknown());
const BuilderCategorySchema = z.enum(BUILDER_COMPONENT_ROUTE_SLUGS);
const ReadinessRowSchema = z.object({
  id: z.string().trim().min(1),
  review_status: z.enum(PROVIDER_PRODUCT_REVIEW_STATUSES),
  reviewed_category: BuilderCategorySchema.nullable(),
  title: z.string().nullable(),
  image_url: z.string().nullable(),
  extraction_extractor_version: z.string().trim().min(1).nullable(),
  extraction_category: BuilderCategorySchema.nullable(),
  extraction_specs: JsonObjectSchema.nullable(),
});

function toReadinessSource(row: ReadinessRow): ProviderPublicationReadinessSource {
  const parsed = ReadinessRowSchema.safeParse(row);

  if (!parsed.success) {
    throw new ProviderPublicationReadinessError(
      "invalid-database-data",
      "Données PostgreSQL de readiness de publication incohérentes.",
    );
  }

  const data = parsed.data;

  const extractionFields = [
    data.extraction_extractor_version,
    data.extraction_category,
    data.extraction_specs,
  ];
  const hasExtraction = extractionFields.some((value) => value !== null);
  const hasCompleteExtraction = extractionFields.every((value) => value !== null);

  if (!hasExtraction) {
    return {
      providerProduct: {
        id: data.id,
        reviewStatus: data.review_status,
        reviewedCategory: data.reviewed_category,
        title: data.title,
        imageUrl: data.image_url,
      },
      extraction: null,
    };
  }

  if (!hasCompleteExtraction) {
    throw new ProviderPublicationReadinessError(
      "invalid-database-data",
      "Extraction PostgreSQL de readiness de publication incomplète.",
    );
  }

  const extractionVersion = data.extraction_extractor_version;
  const extractionCategory = data.extraction_category;
  const extractionSpecs = data.extraction_specs;

  if (
    extractionVersion === null ||
    extractionCategory === null ||
    extractionSpecs === null
  ) {
    throw new ProviderPublicationReadinessError(
      "invalid-database-data",
      "Extraction PostgreSQL de readiness de publication incomplète.",
    );
  }

  if (extractionCategory !== "propeller") {
    return {
      providerProduct: {
        id: data.id,
        reviewStatus: data.review_status,
        reviewedCategory: data.reviewed_category,
        title: data.title,
        imageUrl: data.image_url,
      },
      extraction: {
        extractorVersion: extractionVersion,
        category: extractionCategory,
      },
    };
  }

  const parsedSpecs =
    PropellerExtractionSpecsSchema.safeParse(extractionSpecs);

  if (!parsedSpecs.success) {
    throw new ProviderPublicationReadinessError(
      "invalid-database-data",
      "Specs propeller PostgreSQL de readiness de publication incohérentes.",
    );
  }

  return {
    providerProduct: {
      id: data.id,
      reviewStatus: data.review_status,
      reviewedCategory: data.reviewed_category,
      title: data.title,
      imageUrl: data.image_url,
    },
    extraction: {
      extractorVersion: extractionVersion,
      category: extractionCategory,
      specifications: parsedSpecs.data,
    },
  };
}

export function createPostgresProviderPublicationReadinessRepository({
  config,
  sql = postgres(config.databaseUrl, { max: 1 }),
}: {
  config: ProductIngestionDatabaseConfig;
  sql?: ReadinessQueryExecutor;
}): ProviderPublicationReadinessRepository {
  return {
    async getPropellerReadinessSource(input) {
      let rows: ReadinessRow[];

      try {
        rows = (await sql`
          select
            product.id,
            product.review_status,
            product.reviewed_category,
            product.title,
            product.image_url,
            extraction.extractor_version as extraction_extractor_version,
            extraction.category as extraction_category,
            extraction.specs as extraction_specs
          from private.provider_products product
          left join private.provider_product_structured_spec_sources source
            on source.provider_product_id = product.id
            and source.category = product.reviewed_category
          left join private.provider_product_spec_extractions extraction
            on extraction.id = source.current_extraction_id
            and extraction.provider_product_id = product.id
            and extraction.category = source.category
            and extraction.extraction_origin = 'structured-source'
            and extraction.extractor_version = ${input.extractorVersion}
          where product.id = ${input.providerProductId}
          limit 1
        `) as ReadinessRow[];
      } catch (error) {
        throw toSafeProviderPublicationReadinessRepositoryError(
          error,
          "Lecture des données de readiness de publication impossible.",
        );
      }

      const row = rows[0];

      if (!row) {
        return null;
      }

      try {
        return toReadinessSource(row);
      } catch (error) {
        throw toSafeProviderPublicationReadinessRepositoryError(
          error,
          "Lecture des données de readiness de publication impossible.",
        );
      }
    },
  };
}
