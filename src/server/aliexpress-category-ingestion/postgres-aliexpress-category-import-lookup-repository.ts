import "server-only";

import postgres, { type Sql } from "postgres";
import type { ProductIngestionDatabaseConfig } from "../product-ingestion/database-config";
import type { AliExpressCategoryImportLookupRepository } from "./aliexpress-category-ingestion";

export function createPostgresAliExpressCategoryImportLookupRepository({
  config,
  sql = postgres(config.databaseUrl, { max: 1 }),
}: Readonly<{
  config: ProductIngestionDatabaseConfig;
  sql?: Sql;
}>): AliExpressCategoryImportLookupRepository {
  return {
    async findExistingExternalProductIds(input) {
      if (input.externalProductIds.length === 0) return new Set();

      const rows = await sql<{ external_product_id: string }[]>`
        select external_product_id
        from private.provider_products
        where provider = ${input.provider}
          and external_product_id in ${sql(input.externalProductIds)}
      `;

      return new Set(rows.map((row) => row.external_product_id));
    },
  };
}
