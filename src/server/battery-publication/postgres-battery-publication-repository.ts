import "server-only";

import postgres, { type Sql, type TransactionSql } from "postgres";
import type { BatterySpecifications } from "../../features/catalog/battery-specifications";
import {
  createPostgresComponentPublicationRepository,
  createPostgresComponentPublicationTransactionRepository,
} from "../component-publication/postgres-component-publication-repository";
import type {
  PostgresComponentPublicationRepositoryConfiguration,
} from "../component-publication/postgres-component-publication-types";
import type { ProductIngestionDatabaseConfig } from "../product-ingestion/database-config";
import { createBatteryPublicationSourceReader } from "./battery-publication-source";
import type {
  BatteryPublicationRepository,
  BatteryPublicationTransaction,
} from "./battery-publication-types";
import {
  BATTERY_POSTGRES_PUBLICATION_ERRORS,
  BATTERY_POSTGRES_PUBLICATION_MESSAGES,
  parseBatteryPublicationPublicSpecifications,
} from "./postgres-battery-publication-mappers";

const configuration = {
  category: "battery",
  parsePublicSpecifications: parseBatteryPublicationPublicSpecifications,
  messages: BATTERY_POSTGRES_PUBLICATION_MESSAGES,
  errors: BATTERY_POSTGRES_PUBLICATION_ERRORS,
  createCategoryTransaction({ commonTransaction }) {
    const sourceReader = createBatteryPublicationSourceReader({
      sourceReader: commonTransaction,
    });

    return {
      ...commonTransaction,
      ...sourceReader,
    };
  },
} satisfies PostgresComponentPublicationRepositoryConfiguration<
  "battery",
  BatterySpecifications,
  BatteryPublicationTransaction
>;

export function createPostgresBatteryPublicationRepository({
  config,
  sql = postgres(config.databaseUrl, { max: 1 }),
}: {
  config: ProductIngestionDatabaseConfig;
  sql?: Sql;
}): BatteryPublicationRepository {
  return createPostgresComponentPublicationRepository({
    config,
    sql,
    configuration,
  });
}

export function createPostgresBatteryPublicationTransactionRepository({
  transaction,
}: {
  transaction: TransactionSql;
}): BatteryPublicationRepository {
  return createPostgresComponentPublicationTransactionRepository({
    transaction,
    configuration,
  });
}
