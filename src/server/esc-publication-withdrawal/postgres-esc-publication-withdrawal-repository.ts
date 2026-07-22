import "server-only";

import postgres, { type Sql, type TransactionSql } from "postgres";
import { ComponentPublicationWithdrawalError } from "../component-publication-withdrawal";
import {
  createPostgresComponentPublicationWithdrawalRepository,
  createPostgresComponentPublicationWithdrawalTransactionRepository,
} from "../component-publication-withdrawal/postgres-component-publication-withdrawal-repository";
import type { ProductIngestionDatabaseConfig } from "../product-ingestion/database-config";
import {
  EscPublicationWithdrawalError,
  toEscPublicationWithdrawalError,
} from "./esc-publication-withdrawal-errors";
import type { EscPublicationWithdrawalRepository } from "./esc-publication-withdrawal-types";

function asEscRepository(
  repository: EscPublicationWithdrawalRepository,
): EscPublicationWithdrawalRepository {
  return {
    async withTransaction(operation) {
      try {
        return await repository.withTransaction(operation);
      } catch (error) {
        if (
          error instanceof ComponentPublicationWithdrawalError &&
          error.code === "repository-error" &&
          error.message === "Transaction de retrait impossible."
        ) {
          throw new EscPublicationWithdrawalError(
            "repository-error",
            "Transaction de retrait ESC impossible.",
          );
        }

        throw toEscPublicationWithdrawalError(error);
      }
    },
  };
}

export function createPostgresEscPublicationWithdrawalRepository({
  config,
  sql = postgres(config.databaseUrl, { max: 1 }),
}: {
  config: ProductIngestionDatabaseConfig;
  sql?: Sql;
}): EscPublicationWithdrawalRepository {
  return asEscRepository(
    createPostgresComponentPublicationWithdrawalRepository({ config, sql }),
  );
}

export function createPostgresEscPublicationWithdrawalTransactionRepository({
  transaction,
}: {
  transaction: TransactionSql;
}): EscPublicationWithdrawalRepository {
  return asEscRepository(
    createPostgresComponentPublicationWithdrawalTransactionRepository({
      transaction,
    }),
  );
}
