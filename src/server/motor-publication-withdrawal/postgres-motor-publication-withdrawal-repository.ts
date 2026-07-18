import "server-only";

import postgres, { type Sql, type TransactionSql } from "postgres";
import type { ProductIngestionDatabaseConfig } from "../product-ingestion/database-config";
import {
  createPostgresComponentPublicationWithdrawalRepository,
  createPostgresComponentPublicationWithdrawalTransactionRepository,
} from "../component-publication-withdrawal/postgres-component-publication-withdrawal-repository";
import { ComponentPublicationWithdrawalError } from "../component-publication-withdrawal";
import {
  MotorPublicationWithdrawalError,
  toMotorPublicationWithdrawalError,
} from "./motor-publication-withdrawal-errors";
import type {
  MotorPublicationWithdrawalRepository,
} from "./motor-publication-withdrawal-types";

function asMotorRepository(
  repository: MotorPublicationWithdrawalRepository,
): MotorPublicationWithdrawalRepository {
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
          throw new MotorPublicationWithdrawalError(
            "repository-error",
            "Transaction de retrait moteur impossible.",
          );
        }

        throw toMotorPublicationWithdrawalError(error);
      }
    },
  };
}

export function createPostgresMotorPublicationWithdrawalRepository({
  config,
  sql = postgres(config.databaseUrl, { max: 1 }),
}: {
  config: ProductIngestionDatabaseConfig;
  sql?: Sql;
}): MotorPublicationWithdrawalRepository {
  return asMotorRepository(
    createPostgresComponentPublicationWithdrawalRepository({ config, sql }),
  );
}

export function createPostgresMotorPublicationWithdrawalTransactionRepository({
  transaction,
}: {
  transaction: TransactionSql;
}): MotorPublicationWithdrawalRepository {
  return asMotorRepository(
    createPostgresComponentPublicationWithdrawalTransactionRepository({
      transaction,
    }),
  );
}
