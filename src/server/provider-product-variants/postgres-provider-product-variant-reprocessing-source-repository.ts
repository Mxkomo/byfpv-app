import "server-only";

import postgres, { type Sql } from "postgres";
import type { ProductIngestionDatabaseConfig } from "../product-ingestion/database-config";
import type {
  ProviderProductVariantReprocessingSource,
  ProviderProductVariantReprocessingSourceRepository,
} from "./provider-product-variant-reprocessing";

type SourceRow = {
  provider_product_id: string;
  provider: "aliexpress";
  external_product_id: string;
  title: string | null;
  snapshot_title: string | null;
  classification_category: string | null;
  source_snapshot_id: string;
};

function toSource(row: SourceRow): ProviderProductVariantReprocessingSource {
  return {
    providerProductId: row.provider_product_id,
    provider: row.provider,
    externalProductId: row.external_product_id,
    title: row.title,
    snapshotTitle: row.snapshot_title,
    classificationCategory: row.classification_category,
    sourceSnapshotId: row.source_snapshot_id,
  };
}

export function createPostgresProviderProductVariantReprocessingSourceRepository({
  config,
  sql = postgres(config.databaseUrl, { max: 1 }),
}: {
  config: ProductIngestionDatabaseConfig;
  sql?: Sql;
}): ProviderProductVariantReprocessingSourceRepository {
  return {
    async getSource(input) {
      const providerProductId = input.providerProductId ?? null;
      const externalProductId = input.externalProductId ?? null;
      const rows = (await sql`
        select
          product.id as provider_product_id,
          product.provider,
          product.external_product_id,
          product.title,
          snapshot.raw_payload ->> 'product_title' as snapshot_title,
          product.classification_category,
          snapshot.id as source_snapshot_id
        from private.provider_products product
        join private.provider_product_snapshots snapshot
          on snapshot.id = product.last_snapshot_id
          and snapshot.provider = product.provider
          and snapshot.external_product_id = product.external_product_id
        where product.provider = ${input.provider}
          and (${providerProductId}::uuid is null or product.id = ${providerProductId}::uuid)
          and (${externalProductId}::text is null or product.external_product_id = ${externalProductId})
        limit 1
      `) as SourceRow[];
      return rows[0] ? toSource(rows[0]) : null;
    },
  };
}
