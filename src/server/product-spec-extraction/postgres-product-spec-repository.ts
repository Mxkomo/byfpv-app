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
  raw_product_title: string | null;
  raw_first_level_category_name: string | null;
  raw_second_level_category_name: string | null;
  classification_category: SupportedProductSpecCategory;
};

function toProduct(row: ProductRow): ProviderProductForSpecExtraction {
  const rawPayload: Record<string, unknown> = {};

  if (row.raw_product_title) {
    rawPayload.product_title = row.raw_product_title;
  }

  if (row.raw_first_level_category_name) {
    rawPayload.first_level_category_name = row.raw_first_level_category_name;
  }

  if (row.raw_second_level_category_name) {
    rawPayload.second_level_category_name = row.raw_second_level_category_name;
  }

  return {
    id: row.id,
    provider: row.provider,
    externalProductId: row.external_product_id,
    title: row.title,
    rawPayload,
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
            case
              when jsonb_typeof(snapshot.raw_payload -> 'product_title') = 'string'
              then snapshot.raw_payload ->> 'product_title'
              else null
            end as raw_product_title,
            case
              when jsonb_typeof(snapshot.raw_payload -> 'first_level_category_name') = 'string'
              then snapshot.raw_payload ->> 'first_level_category_name'
              else null
            end as raw_first_level_category_name,
            case
              when jsonb_typeof(snapshot.raw_payload -> 'second_level_category_name') = 'string'
              then snapshot.raw_payload ->> 'second_level_category_name'
              else null
            end as raw_second_level_category_name,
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
