import "server-only";

import postgres, {
  type JSONValue,
  type Sql,
  type TransactionSql,
} from "postgres";
import type { ProductIngestionDatabaseConfig } from "../product-ingestion/database-config";
import { saveProviderProductStructuredSpecSourceInTransaction } from "../provider-product-structured-spec-source/postgres-provider-product-structured-spec-source-repository";
import type {
  ProviderProductVariantReviewResolutionContext,
  ProviderProductVariantReviewResolutionRepository,
  ProviderProductVariantReviewResolutionTransaction,
  SaveProviderProductVariantReviewDecisionInput,
} from "./provider-product-variant-review-resolution";
import {
  toProviderProductVariantResolution,
  type ProviderProductVariantResolutionRow,
} from "./postgres-provider-product-variant-resolution-repository";

type ProductRow = {
  id: string;
  classification_category: string | null;
  review_status: "pending" | "approved" | "rejected";
};

function createTransaction(
  transaction: TransactionSql,
): ProviderProductVariantReviewResolutionTransaction {
  return {
    async getContextForUpdate(providerProductId) {
      const productRows = (await transaction`
        select id, classification_category, review_status
        from private.provider_products
        where id = ${providerProductId}
        for update
      `) as ProductRow[];
      const product = productRows[0];

      if (!product) {
        return null;
      }

      const resolutionRows = (await transaction`
        select
          provider_product_id,
          status,
          detected_candidates,
          resolved_variant_id,
          resolved_candidate,
          source_snapshot_id,
          analyzer_version,
          resolution_origin,
          updated_at
        from private.provider_product_variant_resolutions
        where provider_product_id = ${providerProductId}
        for update
      `) as ProviderProductVariantResolutionRow[];
      const sourceRows = (await transaction`
        select revision, current_extraction_id, source_snapshot_id
        from private.provider_product_structured_spec_sources
        where provider_product_id = ${providerProductId}
          and category = 'motor'
        limit 1
      `) as Array<{
        revision: number;
        current_extraction_id: string | null;
        source_snapshot_id: string | null;
      }>;
      const source = sourceRows[0];

      return {
        providerProductId: product.id,
        classificationCategory: product.classification_category,
        reviewStatus: product.review_status,
        resolution: resolutionRows[0]
          ? toProviderProductVariantResolution(resolutionRows[0])
          : null,
        currentMotorStructuredSource:
          source?.current_extraction_id
            ? {
                revision: source.revision,
                extractionId: source.current_extraction_id,
                sourceSnapshotId: source.source_snapshot_id,
              }
            : null,
      } satisfies ProviderProductVariantReviewResolutionContext;
    },

    saveMotorStructuredSource(input) {
      return saveProviderProductStructuredSpecSourceInTransaction({
        transaction,
        input,
      });
    },

    async saveDecision(input: SaveProviderProductVariantReviewDecisionInput) {
      const resolvedCandidate =
        input.resolvedCandidate === null
          ? null
          : transaction.json(input.resolvedCandidate as JSONValue);
      const rows = (await transaction`
        update private.provider_product_variant_resolutions
        set
          status = ${input.status},
          resolved_variant_id = null,
          resolved_candidate = ${resolvedCandidate},
          resolution_origin = ${input.resolutionOrigin},
          updated_at = ${input.decidedAt}
        where provider_product_id = ${input.providerProductId}
        returning
          provider_product_id,
          status,
          detected_candidates,
          resolved_variant_id,
          resolved_candidate,
          source_snapshot_id,
          analyzer_version,
          resolution_origin,
          updated_at
      `) as ProviderProductVariantResolutionRow[];
      const row = rows[0];

      if (!row) {
        throw new Error("Mise à jour de la résolution de variante impossible.");
      }

      await transaction`
        insert into private.provider_product_variant_resolution_events (
          provider_product_id,
          status,
          detected_candidates,
          resolved_variant_id,
          resolved_candidate,
          previous_status,
          source_snapshot_id,
          analyzer_version,
          resolution_origin,
          created_at
        ) values (
          ${row.provider_product_id},
          ${row.status},
          ${transaction.json(row.detected_candidates as JSONValue)},
          ${row.resolved_variant_id},
          ${resolvedCandidate},
          ${input.previousStatus},
          ${row.source_snapshot_id},
          ${row.analyzer_version},
          ${row.resolution_origin},
          ${input.decidedAt}
        )
      `;

      return toProviderProductVariantResolution(row);
    },
  };
}

export function createPostgresProviderProductVariantReviewResolutionRepository({
  config,
  sql = postgres(config.databaseUrl, { max: 1 }),
}: {
  config: ProductIngestionDatabaseConfig;
  sql?: Sql;
}): ProviderProductVariantReviewResolutionRepository {
  return {
    withTransaction(operation) {
      return sql.begin(async (transaction) =>
        operation(createTransaction(transaction)),
      ) as Promise<ReturnType<typeof operation> extends Promise<infer T> ? T : never>;
    },
  };
}
