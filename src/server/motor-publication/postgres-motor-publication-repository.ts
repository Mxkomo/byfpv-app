import "server-only";

import postgres, { type Sql, type TransactionSql } from "postgres";
import type { MotorSpecifications } from "../../features/catalog/motor-specifications";
import type {
  PostgresComponentPublicationRepositoryConfiguration,
} from "../component-publication/postgres-component-publication-types";
import {
  createPostgresComponentPublicationRepository,
  createPostgresComponentPublicationTransactionRepository,
} from "../component-publication/postgres-component-publication-repository";
import type { ProductIngestionDatabaseConfig } from "../product-ingestion/database-config";
import {
  MOTOR_POSTGRES_PUBLICATION_ERRORS,
  MOTOR_POSTGRES_PUBLICATION_MESSAGES,
  parseMotorPublicationPublicSpecifications,
  toMotorPublicationSourceFromProviderSource,
} from "./postgres-motor-publication-mappers";
import type {
  MotorPublicationRepository,
  MotorPublicationTransaction,
} from "./motor-publication-types";

const configuration = {
  category: "motor",
  parsePublicSpecifications: parseMotorPublicationPublicSpecifications,
  messages: MOTOR_POSTGRES_PUBLICATION_MESSAGES,
  errors: MOTOR_POSTGRES_PUBLICATION_ERRORS,
  createCategoryTransaction({ commonTransaction }) {
    return {
      ...commonTransaction,
      async getMotorPublicationSource(input) {
        const source =
          await commonTransaction.getProviderProductPublicationSource(input);

        return source
          ? toMotorPublicationSourceFromProviderSource(source)
          : null;
      },
    };
  },
} satisfies PostgresComponentPublicationRepositoryConfiguration<
  "motor",
  MotorSpecifications,
  MotorPublicationTransaction
>;

export function createPostgresMotorPublicationRepository({
  config,
  sql = postgres(config.databaseUrl, { max: 1 }),
}: {
  config: ProductIngestionDatabaseConfig;
  sql?: Sql;
}): MotorPublicationRepository {
  return createPostgresComponentPublicationRepository({
    config,
    sql,
    configuration,
  });
}

export function createPostgresMotorPublicationTransactionRepository({
  transaction,
}: {
  transaction: TransactionSql;
}): MotorPublicationRepository {
  return createPostgresComponentPublicationTransactionRepository({
    transaction,
    configuration,
  });
}
