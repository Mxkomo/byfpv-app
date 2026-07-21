import "server-only";

import postgres, { type Sql, type TransactionSql } from "postgres";
import { ComponentPublicationWithdrawalError } from "../component-publication-withdrawal";
import {
  createPostgresComponentPublicationWithdrawalRepository,
  createPostgresComponentPublicationWithdrawalTransactionRepository,
} from "../component-publication-withdrawal/postgres-component-publication-withdrawal-repository";
import type { ProductIngestionDatabaseConfig } from "../product-ingestion/database-config";
import {
  BatteryPublicationWithdrawalError,
  toBatteryPublicationWithdrawalError,
} from "./battery-publication-withdrawal-errors";
import type { BatteryPublicationWithdrawalRepository } from "./battery-publication-withdrawal-types";

function asBatteryRepository(
  repository: BatteryPublicationWithdrawalRepository,
): BatteryPublicationWithdrawalRepository {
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
          throw new BatteryPublicationWithdrawalError(
            "repository-error",
            "Transaction de retrait batterie impossible.",
          );
        }

        throw toBatteryPublicationWithdrawalError(error);
      }
    },
  };
}

export function createPostgresBatteryPublicationWithdrawalRepository({
  config,
  sql = postgres(config.databaseUrl, { max: 1 }),
}: {
  config: ProductIngestionDatabaseConfig;
  sql?: Sql;
}): BatteryPublicationWithdrawalRepository {
  return asBatteryRepository(
    createPostgresComponentPublicationWithdrawalRepository({ config, sql }),
  );
}

export function createPostgresBatteryPublicationWithdrawalTransactionRepository({
  transaction,
}: {
  transaction: TransactionSql;
}): BatteryPublicationWithdrawalRepository {
  return asBatteryRepository(
    createPostgresComponentPublicationWithdrawalTransactionRepository({
      transaction,
    }),
  );
}
