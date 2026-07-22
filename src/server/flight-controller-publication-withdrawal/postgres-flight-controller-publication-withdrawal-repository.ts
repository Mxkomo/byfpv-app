import "server-only";

import postgres, { type Sql, type TransactionSql } from "postgres";
import { ComponentPublicationWithdrawalError } from "../component-publication-withdrawal";
import {
  createPostgresComponentPublicationWithdrawalRepository,
  createPostgresComponentPublicationWithdrawalTransactionRepository,
} from "../component-publication-withdrawal/postgres-component-publication-withdrawal-repository";
import type { ProductIngestionDatabaseConfig } from "../product-ingestion/database-config";
import {
  FlightControllerPublicationWithdrawalError,
  toFlightControllerPublicationWithdrawalError,
} from "./flight-controller-publication-withdrawal-errors";
import type { FlightControllerPublicationWithdrawalRepository } from "./flight-controller-publication-withdrawal-types";

function asFlightControllerRepository(
  repository: FlightControllerPublicationWithdrawalRepository,
): FlightControllerPublicationWithdrawalRepository {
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
          throw new FlightControllerPublicationWithdrawalError(
            "repository-error",
            "Transaction de retrait du contrôleur de vol impossible.",
          );
        }

        throw toFlightControllerPublicationWithdrawalError(error);
      }
    },
  };
}

export function createPostgresFlightControllerPublicationWithdrawalRepository({
  config,
  sql = postgres(config.databaseUrl, { max: 1 }),
}: {
  config: ProductIngestionDatabaseConfig;
  sql?: Sql;
}): FlightControllerPublicationWithdrawalRepository {
  return asFlightControllerRepository(
    createPostgresComponentPublicationWithdrawalRepository({ config, sql }),
  );
}

export function createPostgresFlightControllerPublicationWithdrawalTransactionRepository({
  transaction,
}: {
  transaction: TransactionSql;
}): FlightControllerPublicationWithdrawalRepository {
  return asFlightControllerRepository(
    createPostgresComponentPublicationWithdrawalTransactionRepository({
      transaction,
    }),
  );
}
