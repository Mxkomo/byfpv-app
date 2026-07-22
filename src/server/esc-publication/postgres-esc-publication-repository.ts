import "server-only";

import postgres, { type Sql, type TransactionSql } from "postgres";
import type { EscSpecifications } from "../../features/catalog/esc-specifications";
import {
  createPostgresComponentPublicationRepository,
  createPostgresComponentPublicationTransactionRepository,
} from "../component-publication/postgres-component-publication-repository";
import type { PostgresComponentPublicationRepositoryConfiguration } from "../component-publication/postgres-component-publication-types";
import type { ProductIngestionDatabaseConfig } from "../product-ingestion/database-config";
import { createEscPublicationSourceReader } from "./esc-publication-source";
import type {
  EscPublicationRepository,
  EscPublicationTransaction,
} from "./esc-publication-types";
import {
  ESC_POSTGRES_PUBLICATION_ERRORS,
  ESC_POSTGRES_PUBLICATION_MESSAGES,
  parseEscPublicationPublicSpecifications,
} from "./postgres-esc-publication-mappers";

const configuration = {
  category: "esc",
  parsePublicSpecifications: parseEscPublicationPublicSpecifications,
  messages: ESC_POSTGRES_PUBLICATION_MESSAGES,
  errors: ESC_POSTGRES_PUBLICATION_ERRORS,
  createCategoryTransaction({ commonTransaction }) {
    return {
      ...commonTransaction,
      ...createEscPublicationSourceReader({ sourceReader: commonTransaction }),
    };
  },
} satisfies PostgresComponentPublicationRepositoryConfiguration<
  "esc",
  EscSpecifications,
  EscPublicationTransaction
>;

export function createPostgresEscPublicationRepository({
  config,
  sql = postgres(config.databaseUrl, { max: 1 }),
}: {
  config: ProductIngestionDatabaseConfig;
  sql?: Sql;
}): EscPublicationRepository {
  return createPostgresComponentPublicationRepository({ config, sql, configuration });
}

export function createPostgresEscPublicationTransactionRepository({
  transaction,
}: {
  transaction: TransactionSql;
}): EscPublicationRepository {
  return createPostgresComponentPublicationTransactionRepository({
    transaction,
    configuration,
  });
}
