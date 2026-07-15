import "server-only";

import postgres, { type Sql, type TransactionSql } from "postgres";
import type { ProductIngestionDatabaseConfig } from "../product-ingestion/database-config";
import {
  AliExpressMarketOfferIngestionError,
  toSafeAliExpressMarketOfferIngestionRepositoryError,
} from "./aliexpress-market-offer-ingestion-errors";
import type {
  AliExpressMarketOfferIngestionRepository,
  ProviderMarketOfferRefreshCandidate,
} from "./aliexpress-market-offer-ingestion-types";

type QueryExecutor = Sql | TransactionSql;

type CandidateRow = {
  id: string;
  external_product_id: string;
};

function toCandidate(row: CandidateRow): ProviderMarketOfferRefreshCandidate {
  return {
    providerProductId: row.id,
    externalProductId: row.external_product_id,
  };
}

function assertValidCandidateLimit(limit: number) {
  if (!Number.isInteger(limit) || limit < 1 || limit > 50) {
    throw new AliExpressMarketOfferIngestionError(
      "invalid-input",
      "Limite de sélection d’offres marché invalide.",
    );
  }
}

function createPostgresAliExpressMarketOfferIngestionRepositoryForExecutor({
  executor,
}: {
  executor: QueryExecutor;
}): AliExpressMarketOfferIngestionRepository {
  return {
    async listProviderMarketOfferRefreshCandidates(input) {
      try {
        assertValidCandidateLimit(input.limit);

        const rows = (await executor`
          select
            id,
            external_product_id
          from private.provider_products
          where provider = 'aliexpress'
            and btrim(external_product_id) <> ''
            and (
              ${input.approvedOnly} = false
              or review_status = 'approved'
            )
          order by updated_at asc, id asc
          limit ${input.limit}
        `) as CandidateRow[];

        return rows.map(toCandidate);
      } catch (error) {
        throw toSafeAliExpressMarketOfferIngestionRepositoryError(
          error,
          "Sélection des produits fournisseur impossible.",
        );
      }
    },
  };
}

export function createPostgresAliExpressMarketOfferIngestionRepository({
  config,
  sql = postgres(config.databaseUrl, { max: 1 }),
}: {
  config: ProductIngestionDatabaseConfig;
  sql?: Sql;
}): AliExpressMarketOfferIngestionRepository {
  return createPostgresAliExpressMarketOfferIngestionRepositoryForExecutor({
    executor: sql,
  });
}

export function createPostgresAliExpressMarketOfferIngestionTransactionRepository({
  transaction,
}: {
  transaction: TransactionSql;
}): AliExpressMarketOfferIngestionRepository {
  return createPostgresAliExpressMarketOfferIngestionRepositoryForExecutor({
    executor: transaction,
  });
}
