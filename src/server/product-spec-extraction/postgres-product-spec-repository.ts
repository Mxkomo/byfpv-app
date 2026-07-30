import "server-only";

import postgres, { type JSONValue, type Sql } from "postgres";
import type { ProductIngestionDatabaseConfig } from "../product-ingestion/database-config";
import {
  ProductSpecExtractionError,
  toSafeSpecExtractionRepositoryError,
} from "./product-spec-extraction-errors";
import {
  SUPPORTED_PRODUCT_SPEC_CATEGORIES,
  type ProductSpecExtractionRepository,
  type ProviderProductForSpecExtraction,
  type SupportedProductSpecCategory,
} from "./product-spec-types";

type ProductRow = {
  id: string;
  provider: "aliexpress";
  external_product_id: string;
  title: string | null;
  raw_payload: Record<string, unknown>;
  classification_category: SupportedProductSpecCategory;
};

function toProduct(row: ProductRow): ProviderProductForSpecExtraction {
  return {
    id: row.id,
    provider: row.provider,
    externalProductId: row.external_product_id,
    title: row.title,
    rawPayload: row.raw_payload,
    classificationCategory: row.classification_category,
  };
}

export function createPostgresProductSpecExtractionRepository({
  config,
  sql = postgres(config.databaseUrl, { max: 1 }),
}: {
  config: ProductIngestionDatabaseConfig;
  sql?: Sql;
}): ProductSpecExtractionRepository {
  return {
    async getProductsToExtract(input) {
      try {
        const rows = (await sql`
          select
            product.id,
            product.provider,
            product.external_product_id,
            product.title,
            snapshot.raw_payload,
            product.classification_category
          from private.provider_products product
          join private.provider_product_snapshots snapshot
            on snapshot.id = product.last_snapshot_id
          where product.classification_category in ${sql(
            SUPPORTED_PRODUCT_SPEC_CATEGORIES,
          )}
            and not exists (
              select 1
              from private.provider_product_spec_extractions extraction
              where extraction.provider_product_id = product.id
                and extraction.extractor_version = ${input.extractorVersion}
            )
          order by product.classified_at asc nulls last, product.id asc
          limit ${input.limit}
        `) as ProductRow[];

        return rows.map(toProduct);
      } catch (error) {
        throw toSafeSpecExtractionRepositoryError(
          error,
          "Lecture des produits à extraire impossible.",
        );
      }
    },

    async saveExtraction(input) {
      try {
        const rows = (await sql`
          insert into private.provider_product_spec_extractions (
            provider_product_id,
            category,
            extractor_version,
            specs,
            extracted_at,
            created_at,
            updated_at
          )
          values (
            ${input.providerProductId},
            ${input.result.category},
            ${input.extractorVersion},
            ${sql.json(input.result.specs as JSONValue)},
            ${input.extractedAt},
            ${input.extractedAt},
            ${input.extractedAt}
          )
          on conflict (provider_product_id, extractor_version)
            where extraction_origin = 'automatic'
          do update set
            category = excluded.category,
            specs = excluded.specs,
            extracted_at = excluded.extracted_at,
            updated_at = excluded.updated_at
          returning id
        `) as Array<{ id: string }>;

        if (!rows[0]?.id) {
          throw new ProductSpecExtractionError(
            "repository-error",
            "Sauvegarde de l’extraction impossible.",
          );
        }
      } catch (error) {
        throw toSafeSpecExtractionRepositoryError(
          error,
          "Sauvegarde de l’extraction impossible.",
        );
      }
    },
  };
}
