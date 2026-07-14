import "server-only";

import postgres, { type JSONValue, type Sql } from "postgres";
import type { ProductIngestionDatabaseConfig } from "../product-ingestion/database-config";
import {
  ProductClassificationError,
  toSafeClassificationRepositoryError,
} from "./product-classification-errors";
import type {
  ProductClassificationRepository,
  ProviderProductForClassification,
} from "./product-classification-types";

type ProductRow = {
  id: string;
  provider: "aliexpress";
  external_product_id: string;
  title: string | null;
  raw_payload: Record<string, unknown>;
  review_status: "pending" | "approved" | "rejected";
  classification_version: string | null;
};

function toProductForClassification(row: ProductRow): ProviderProductForClassification {
  return {
    id: row.id,
    provider: row.provider,
    externalProductId: row.external_product_id,
    title: row.title,
    rawPayload: row.raw_payload,
    reviewStatus: row.review_status,
    classificationVersion: row.classification_version,
  };
}

export function createPostgresProductClassificationRepository({
  config,
  sql = postgres(config.databaseUrl, { max: 1 }),
}: {
  config: ProductIngestionDatabaseConfig;
  sql?: Sql;
}): ProductClassificationRepository {
  return {
    async getUnclassifiedProducts(input) {
      try {
        const rows = (await sql`
          select
            product.id,
            product.provider,
            product.external_product_id,
            product.title,
            snapshot.raw_payload,
            product.review_status,
            product.classification_version
          from private.provider_products product
          join private.provider_product_snapshots snapshot
            on snapshot.id = product.last_snapshot_id
          where product.classification_version is null
             or product.classification_version <> ${input.classifierVersion}
          order by product.updated_at asc, product.id asc
          limit ${input.limit}
        `) as ProductRow[];

        return rows.map(toProductForClassification);
      } catch (error) {
        throw toSafeClassificationRepositoryError(
          error,
          "Lecture des produits à classifier impossible.",
        );
      }
    },

    async saveClassification(input) {
      try {
        const rows = (await sql`
          update private.provider_products
          set
            classification_category = ${input.result.category},
            classification_confidence = ${input.result.confidence},
            classification_score = ${input.result.score},
            classification_reasons = ${sql.json(
              input.result.reasons as JSONValue,
            )},
            classified_at = ${input.classifiedAt},
            classification_version = ${input.classifierVersion},
            updated_at = ${input.classifiedAt}
          where id = ${input.productId}
          returning id
        `) as Array<{ id: string }>;

        if (!rows[0]?.id) {
          throw new ProductClassificationError(
            "repository-error",
            "Sauvegarde de la classification impossible.",
          );
        }
      } catch (error) {
        throw toSafeClassificationRepositoryError(
          error,
          "Sauvegarde de la classification impossible.",
        );
      }
    },
  };
}
