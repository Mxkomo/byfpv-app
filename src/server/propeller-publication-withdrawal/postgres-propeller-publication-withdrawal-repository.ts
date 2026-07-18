import "server-only";

import postgres, { type Sql, type TransactionSql } from "postgres";
import type { ProductIngestionDatabaseConfig } from "../product-ingestion/database-config";
import {
  createPostgresComponentPublicationWithdrawalRepository,
  createPostgresComponentPublicationWithdrawalTransactionRepository,
} from "../component-publication-withdrawal/postgres-component-publication-withdrawal-repository";
import { toPropellerPublicationWithdrawalError } from "./propeller-publication-withdrawal-errors";
import type {
  PropellerPublicationWithdrawalRepository,
} from "./propeller-publication-withdrawal-types";

function asPropellerRepository(
  repository: PropellerPublicationWithdrawalRepository,
): PropellerPublicationWithdrawalRepository {
  return {
    async withTransaction(operation) {
      try {
        return await repository.withTransaction(operation);
      } catch (error) {
        throw toPropellerPublicationWithdrawalError(error);
      }
    },
  };
}

export function createPostgresPropellerPublicationWithdrawalRepository({
  config,
  sql = postgres(config.databaseUrl, { max: 1 }),
}: {
  config: ProductIngestionDatabaseConfig;
  sql?: Sql;
}): PropellerPublicationWithdrawalRepository {
  return asPropellerRepository(
    createPostgresComponentPublicationWithdrawalRepository({ config, sql }),
  );
}

export function createPostgresPropellerPublicationWithdrawalTransactionRepository({
  transaction,
}: {
  transaction: TransactionSql;
}): PropellerPublicationWithdrawalRepository {
  return asPropellerRepository(
    createPostgresComponentPublicationWithdrawalTransactionRepository({
      transaction,
    }),
  );
}
