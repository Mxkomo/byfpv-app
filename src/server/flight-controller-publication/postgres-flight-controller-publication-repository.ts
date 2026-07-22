import "server-only";

import postgres, { type Sql, type TransactionSql } from "postgres";
import type { FlightControllerSpecifications } from "../../features/catalog/flight-controller-specifications";
import {
  createPostgresComponentPublicationRepository,
  createPostgresComponentPublicationTransactionRepository,
} from "../component-publication/postgres-component-publication-repository";
import type { PostgresComponentPublicationRepositoryConfiguration } from "../component-publication/postgres-component-publication-types";
import type { ProductIngestionDatabaseConfig } from "../product-ingestion/database-config";
import { createFlightControllerPublicationSourceReader } from "./flight-controller-publication-source";
import type {
  FlightControllerPublicationRepository,
  FlightControllerPublicationTransaction,
} from "./flight-controller-publication-types";
import {
  FLIGHT_CONTROLLER_POSTGRES_PUBLICATION_ERRORS,
  FLIGHT_CONTROLLER_POSTGRES_PUBLICATION_MESSAGES,
  parseFlightControllerPublicationPublicSpecifications,
} from "./postgres-flight-controller-publication-mappers";

const configuration = {
  category: "flight-controller",
  parsePublicSpecifications:
    parseFlightControllerPublicationPublicSpecifications,
  messages: FLIGHT_CONTROLLER_POSTGRES_PUBLICATION_MESSAGES,
  errors: FLIGHT_CONTROLLER_POSTGRES_PUBLICATION_ERRORS,
  createCategoryTransaction({ commonTransaction }) {
    return {
      ...commonTransaction,
      ...createFlightControllerPublicationSourceReader({
        sourceReader: commonTransaction,
      }),
    };
  },
} satisfies PostgresComponentPublicationRepositoryConfiguration<
  "flight-controller",
  FlightControllerSpecifications,
  FlightControllerPublicationTransaction
>;

export function createPostgresFlightControllerPublicationRepository({
  config,
  sql = postgres(config.databaseUrl, { max: 1 }),
}: {
  config: ProductIngestionDatabaseConfig;
  sql?: Sql;
}): FlightControllerPublicationRepository {
  return createPostgresComponentPublicationRepository({
    config,
    sql,
    configuration,
  });
}

export function createPostgresFlightControllerPublicationTransactionRepository({
  transaction,
}: {
  transaction: TransactionSql;
}): FlightControllerPublicationRepository {
  return createPostgresComponentPublicationTransactionRepository({
    transaction,
    configuration,
  });
}
